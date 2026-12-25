import {
  randomId,
  normalizeKeyword,
  SOCKET_EVENTS,
  formatNumber,
} from "@vlg/shared";
import type {
  BattleConfig,
  BattleFeedEvent,
  BattleSnapshot,
  BattleStatus,
  BattleTeamState,
  GiftMapping,
  LeaderState,
  LikeTeamPolicy,
  LivestreamEvent,
  SpotlightPayload,
  TeamSide,
} from "@vlg/shared";
import { all, one, run, toJson } from "../db/index.js";
import { getSetting, SETTING_KEYS } from "./settings.js";

// ---------------------------------------------------------------------------
// Hàm thuần - dễ kiểm thử
// ---------------------------------------------------------------------------

export interface KeywordMatch {
  side: TeamSide;
  keyword: string;
}

/** Khớp bình luận với từ khoá ủng hộ đội. Từ khoá <= 2 ký tự phải khớp nguyên token. */
export const matchKeywordSide = (comment: string, config: BattleConfig): KeywordMatch | null => {
  const c = normalizeKeyword(comment);
  if (!c) return null;
  let best: KeywordMatch | null = null;
  for (const side of ["A", "B"] as const) {
    const keywords = side === "A" ? config.teamA.keywords : config.teamB.keywords;
    for (const raw of keywords) {
      const k = normalizeKeyword(raw);
      if (!k) continue;
      const matched =
        k.length <= 2
          ? c.split(/[^a-z0-9]+/).filter(Boolean).includes(k)
          : c === k || c.includes(k);
      if (matched && (!best || k.length > best.keyword.length)) {
        best = { side, keyword: raw };
      }
    }
  }
  return best;
};

export const computeLeader = (scoreA: number, scoreB: number): LeaderState =>
  scoreA === scoreB ? "tie" : scoreA > scoreB ? "A" : "B";

/**
 * Áp dụng chính sách chọn đội cho sự kiện không chỉ rõ tỉnh:
 * - last-team: đội ủng hộ gần nhất (không có thì bỏ qua)
 * - auto: đội gần nhất, nếu chưa có thì chia đôi
 * - split: luôn chia đôi
 * - none: không cộng điểm
 */
export const resolveTeamPolicy = (
  policy: LikeTeamPolicy,
  lastTeam: TeamSide | null,
): { side: TeamSide | null; split: boolean } => {
  if (policy === "none") return { side: null, split: false };
  if (policy === "split") return { side: null, split: true };
  if (lastTeam) return { side: lastTeam, split: false };
  return { side: null, split: policy === "auto" };
};

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

interface ViewerRuntime {
  lastTeam: TeamSide | null;
  eventTimes: number[];
  likeTimes: number[];
  lastComment: string;
  lastCommentAt: number;
  lastSeen: number;
}

interface SupporterRuntime {
  name: string;
  points: number;
  side: TeamSide | null;
}

interface ActiveBattle {
  matchId: string;
  config: BattleConfig;
  status: BattleStatus;
  teamA: BattleTeamState;
  teamB: BattleTeamState;
  leader: LeaderState;
  previousLeader: LeaderState;
  spotlight: SpotlightPayload | null;
  startedAt: number;
  endsAt: number;
  remainingMs: number;
  overtimeUsed: boolean;
  winner: LeaderState | null;
  recentEvents: BattleFeedEvent[];
  viewers: Set<string>;
  supporters: Map<string, SupporterRuntime>;
  guards: Map<string, ViewerRuntime>;
  seenEventIds: Set<string>;
  seenOrder: string[];
  dirty: boolean;
}

export interface IngestResult {
  accepted: boolean;
  reason?: "not-running" | "duplicate" | "rate-limited" | "spam" | "no-team" | "unmapped";
  side?: TeamSide | null;
  points?: number;
  leaderChanged?: boolean;
}

export interface BattleEngineOptions {
  persist?: boolean;
  emit?: (name: string, payload: unknown) => void;
  now?: () => number;
  giftTeamPolicy?: () => LikeTeamPolicy;
  /** Cho phép tắt đồng hồ thật trong unit test. */
  enableTimer?: boolean;
}

const MAX_SEEN = 5000;
const MAX_FEED = 40;

const emptyTeam = (side: TeamSide, provinceId: string): BattleTeamState => ({
  side,
  provinceId,
  score: 0,
  likes: 0,
  comments: 0,
  gifts: 0,
  follows: 0,
  shares: 0,
  giftValue: 0,
  supporters: 0,
  topSupporters: [],
});

export class BattleEngine {
  private active: ActiveBattle | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly persist: boolean;
  private readonly emit: (name: string, payload: unknown) => void;
  private readonly now: () => number;
  private readonly giftTeamPolicy: () => LikeTeamPolicy;
  private readonly enableTimer: boolean;
  private lastPersistAt = 0;

  constructor(options: BattleEngineOptions = {}) {
    this.persist = options.persist ?? false;
    this.emit = options.emit ?? (() => undefined);
    this.now = options.now ?? (() => Date.now());
    this.enableTimer = options.enableTimer ?? true;
    this.giftTeamPolicy =
      options.giftTeamPolicy ??
      (() => getSetting<LikeTeamPolicy>(SETTING_KEYS.giftTeamPolicy, "split"));
  }

  // ---- truy vấn ----

  getState(): BattleSnapshot {
    return this.snapshot();
  }

  isRunning(): boolean {
    return this.active?.status === "running";
  }

  currentMatchId(): string | null {
    return this.active?.matchId ?? null;
  }

  // ---- vòng đời ----

  start(config: BattleConfig): BattleSnapshot {
    if (this.active && this.active.status === "running") {
      throw new Error("Đang có trận đấu chạy. Hãy kết thúc hoặc đặt lại trước khi bắt đầu trận mới.");
    }
    const now = this.now();
    const matchId = randomId("mat");
    const teamA = emptyTeam("A", config.teamA.provinceId);
    const teamB = emptyTeam("B", config.teamB.provinceId);
    this.active = {
      matchId,
      config,
      status: "running",
      teamA,
      teamB,
      leader: "tie",
      previousLeader: "tie",
      spotlight: null,
      startedAt: now,
      endsAt: now + config.durationSec * 1000,
      remainingMs: config.durationSec * 1000,
      overtimeUsed: false,
      winner: null,
      recentEvents: [],
      viewers: new Set(),
      supporters: new Map(),
      guards: new Map(),
      seenEventIds: new Set(),
      seenOrder: [],
      dirty: true,
    };

    if (this.persist) {
      run(
        `INSERT INTO matches (id, province_a, province_b, status, config, score_a, score_b, winner, started_at, ended_at, created_at)
         VALUES (?, ?, ?, 'running', ?, 0, 0, NULL, ?, NULL, ?)`,
        matchId,
        config.teamA.provinceId,
        config.teamB.provinceId,
        toJson(config),
        now,
        now,
      );
      this.persistScores();
    }

    this.setSpotlight(config.teamA.provinceId, "start");
    this.emit(SOCKET_EVENTS.battleStarted, this.snapshot());
    this.emitState();
    this.startTimer();
    return this.snapshot();
  }

  pause(): BattleSnapshot {
    const a = this.requireActive();
    if (a.status !== "running") throw new Error("Trận đấu không ở trạng thái đang chạy.");
    a.remainingMs = Math.max(0, a.endsAt - this.now());
    a.status = "paused";
    a.dirty = true;
    this.flushIfDirty(true);
    this.emit(SOCKET_EVENTS.battlePaused, this.snapshot());
    return this.snapshot();
  }

  resume(): BattleSnapshot {
    const a = this.requireActive();
    if (a.status !== "paused") throw new Error("Trận đấu không ở trạng thái tạm dừng.");
    a.endsAt = this.now() + a.remainingMs;
    a.status = "running";
    a.dirty = true;
    this.emit(SOCKET_EVENTS.battleResumed, this.snapshot());
    return this.snapshot();
  }

  end(reason: "manual" | "time" | "target" = "manual"): BattleSnapshot {
    const a = this.requireActive();
    if (a.status === "finished") return this.snapshot();
    a.status = "finished";
    a.winner = a.leader;
    const now = this.now();
    if (this.persist) {
      run(
        "UPDATE matches SET status = 'finished', score_a = ?, score_b = ?, winner = ?, ended_at = ? WHERE id = ?",
        a.teamA.score,
        a.teamB.score,
        a.winner,
        now,
        a.matchId,
      );
      this.persistScores();
      run(
        "INSERT INTO event_logs (id, category, level, message, payload, created_at) VALUES (?, 'battle', 'info', ?, ?, ?)",
        randomId("log"),
        `Trận đấu kết thúc (${reason})`,
        toJson({ matchId: a.matchId, winner: a.winner, a: a.teamA.score, b: a.teamB.score }),
        now,
      );
    }
    this.stopTimer();
    this.emit(SOCKET_EVENTS.battleEnded, this.snapshot());
    this.emitState();
    return this.snapshot();
  }

  /**
   * Khôi phục trận đang dở sau khi máy chủ khởi động lại.
   * Trận được đưa về trạng thái TẠM DỪNG để quản trị viên quyết định tiếp tục.
   * Điểm số và thống kê đội được phục hồi từ bảng matches / match_scores.
   */
  restoreFromDb(): boolean {
    if (!this.persist || this.active) return false;
    const row = one<{
      id: string;
      province_a: string;
      province_b: string;
      status: string;
      config: string;
      score_a: number;
      score_b: number;
      started_at: number | null;
    }>("SELECT * FROM matches WHERE status IN ('running','paused') ORDER BY created_at DESC LIMIT 1");
    if (!row) return false;
    let config: BattleConfig;
    try {
      config = JSON.parse(row.config) as BattleConfig;
    } catch {
      return false;
    }
    if (!config?.teamA || !config?.teamB) return false;
    const now = this.now();
    const teamA = emptyTeam("A", config.teamA.provinceId);
    const teamB = emptyTeam("B", config.teamB.provinceId);
    const scores = all<{
      side: string; score: number; likes: number; comments: number; gifts: number;
      follows: number; shares: number; gift_value: number; supporters: number;
    }>("SELECT * FROM match_scores WHERE match_id = ?", row.id);
    for (const s of scores) {
      const team = s.side === "A" ? teamA : s.side === "B" ? teamB : null;
      if (!team) continue;
      team.score = s.score;
      team.likes = s.likes;
      team.comments = s.comments;
      team.gifts = s.gifts;
      team.follows = s.follows;
      team.shares = s.shares;
      team.giftValue = s.gift_value;
      team.supporters = s.supporters;
    }
    const startedAt = row.started_at ?? now;
    const remainingMs = Math.max(0, config.durationSec * 1000 - (now - startedAt));
    const leader = computeLeader(teamA.score, teamB.score);
    this.active = {
      matchId: row.id,
      config,
      status: "paused",
      teamA,
      teamB,
      leader,
      previousLeader: "tie",
      spotlight: {
        nonce: randomId("sp"),
        provinceId: leader === "B" ? teamB.provinceId : teamA.provinceId,
        reason: "admin",
        since: now,
      },
      startedAt,
      endsAt: now + remainingMs,
      remainingMs,
      overtimeUsed: false,
      winner: null,
      recentEvents: [],
      viewers: new Set(),
      supporters: new Map(),
      guards: new Map(),
      seenEventIds: new Set(),
      seenOrder: [],
      dirty: false,
    };
    run("UPDATE matches SET status = 'paused' WHERE id = ?", row.id);
    this.emitState();
    return true;
  }

  reset(): BattleSnapshot {
    if (this.active && this.active.status !== "finished") {
      const a = this.active;
      if (this.persist) {
        run("UPDATE matches SET status = 'finished', ended_at = ? WHERE id = ?", this.now(), a.matchId);
      }
    }
    this.active = null;
    this.stopTimer();
    this.emitState();
    return this.snapshot();
  }

  adjustScore(side: TeamSide, delta: number): BattleSnapshot {
    const a = this.requireActive();
    const team = side === "A" ? a.teamA : a.teamB;
    team.score = Math.max(0, team.score + Math.round(delta));
    this.afterScoreChange(a);
    this.pushFeed(a, {
      id: randomId("adm"),
      ts: this.now(),
      type: "follow",
      viewerName: "Quản trị viên",
      side,
      points: Math.round(delta),
      text: delta >= 0 ? `+${formatNumber(delta)} điểm` : `${formatNumber(delta)} điểm`,
    });
    this.flushIfDirty(true);
    this.emitState();
    return this.snapshot();
  }

  setScore(side: TeamSide, value: number): BattleSnapshot {
    const a = this.requireActive();
    const team = side === "A" ? a.teamA : a.teamB;
    const delta = Math.max(0, Math.round(value)) - team.score;
    return this.adjustScore(side, delta);
  }

  triggerSpotlight(provinceId: string): SpotlightPayload {
    this.requireActive();
    return this.setSpotlight(provinceId, "admin");
  }

  // ---- xử lý sự kiện livestream ----

  ingest(event: LivestreamEvent, giftMapping?: GiftMapping): IngestResult {
    const a = this.active;
    if (!a || a.status !== "running") return { accepted: false, reason: "not-running" };
    const now = this.now();

    if (a.seenEventIds.has(event.id)) return { accepted: false, reason: "duplicate" };
    a.seenEventIds.add(event.id);
    a.seenOrder.push(event.id);
    if (a.seenOrder.length > MAX_SEEN) {
      const old = a.seenOrder.shift();
      if (old) a.seenEventIds.delete(old);
    }

    const guard = this.guardFor(a, event.viewerId, now);
    guard.eventTimes = guard.eventTimes.filter((t) => now - t < 60_000);
    guard.likeTimes = guard.likeTimes.filter((t) => now - t < 1000);
    guard.lastSeen = now;

    const scoring = a.config.scoring;
    if (guard.eventTimes.length >= scoring.maxEventsPerUserPerMinute) {
      return { accepted: false, reason: "rate-limited" };
    }

    const viewerName = event.viewerName?.trim() || "Khán giả";
    a.viewers.add(event.viewerId);

    let side: TeamSide | null = null;
    let split = false;
    let points = 0;

    if (event.type === "comment") {
      const text = event.comment ?? "";
      const norm = normalizeKeyword(text);
      if (
        norm &&
        norm === guard.lastComment &&
        now - guard.lastCommentAt < scoring.duplicateCommentWindowMs
      ) {
        return { accepted: false, reason: "spam" };
      }
      guard.lastComment = norm;
      guard.lastCommentAt = now;
      const match = matchKeywordSide(text, a.config);
      if (!match) return { accepted: false, reason: "unmapped" };
      side = match.side;
      guard.lastTeam = side;
      points = scoring.pointsPerComment;
      if (side === "A") a.teamA.comments++;
      else a.teamB.comments++;
    } else if (event.type === "like") {
      if (guard.likeTimes.length >= scoring.maxLikesPerUserPerSecond) {
        return { accepted: false, reason: "rate-limited" };
      }
      const rawCount = Math.max(1, event.likeCount ?? 1);
      const allowed = Math.max(0, scoring.maxLikesPerUserPerSecond - guard.likeTimes.length);
      const count = Math.min(rawCount, allowed);
      if (count <= 0) return { accepted: false, reason: "rate-limited" };
      for (let i = 0; i < count; i++) guard.likeTimes.push(now);
      points = count * scoring.pointsPerLike;
      const resolved = resolveTeamPolicy(scoring.likeTeamPolicy, guard.lastTeam);
      side = resolved.side;
      split = resolved.split;
      if (side) this.addLikes(a, side, count);
      else if (split) {
        this.addLikes(a, "A", Math.round(count / 2));
        this.addLikes(a, "B", Math.round(count / 2));
      } else points = 0;
    } else if (event.type === "gift") {
      if (!giftMapping) return { accepted: false, reason: "unmapped" };
      const count = Math.max(1, event.giftCount ?? 1);
      points = giftMapping.points * count;
      if (giftMapping.target === "battle" || giftMapping.target === "both") {
        const resolved = resolveTeamPolicy(this.giftTeamPolicy(), guard.lastTeam);
        side = resolved.side;
        split = resolved.split;
        if (side) this.addGift(a, side, count, points);
        else if (split) {
          this.addGift(a, "A", count, Math.round(points / 2));
          this.addGift(a, "B", count, Math.round(points / 2));
        } else points = 0;
      } else {
        return { accepted: false, reason: "unmapped" };
      }
    } else if (event.type === "follow" || event.type === "share") {
      points = event.type === "follow" ? scoring.pointsPerFollow : scoring.pointsPerShare;
      side = guard.lastTeam;
      if (!side) split = true;
      if (side === "A") {
        if (event.type === "follow") a.teamA.follows++;
        else a.teamA.shares++;
      } else if (side === "B") {
        if (event.type === "follow") a.teamB.follows++;
        else a.teamB.shares++;
      }
    }

    if (event.type === "comment" && !side) return { accepted: false, reason: "unmapped" };

    guard.eventTimes.push(now);

    if (split) {
      const half = Math.round(points / 2);
      a.teamA.score += half;
      a.teamB.score += Math.max(0, points - half);
      this.trackSupporter(a, event.viewerId, viewerName, "A", half);
      this.trackSupporter(a, event.viewerId, viewerName, "B", Math.max(0, points - half));
    } else if (side) {
      if (side === "A") a.teamA.score += points;
      else a.teamB.score += points;
      this.trackSupporter(a, event.viewerId, viewerName, side, points);
    }

    const feedType = event.type;
    this.pushFeed(a, {
      id: event.id,
      ts: event.ts || now,
      type: feedType,
      viewerName,
      side: split ? null : side,
      points,
      text: event.comment,
      giftName: event.giftName,
      giftCount: event.giftCount,
    });

    const leaderChanged = this.afterScoreChange(a);
    this.persistEvent(a, event, split ? null : side, points);
    this.flushIfDirty(false);
    this.emitState();

    return { accepted: true, side: split ? null : side, points, leaderChanged };
  }

  // ---- nội bộ ----

  private requireActive(): ActiveBattle {
    if (!this.active) throw new Error("Chưa có trận đấu nào.");
    return this.active;
  }

  private guardFor(a: ActiveBattle, viewerId: string, now: number): ViewerRuntime {
    let g = a.guards.get(viewerId);
    if (!g) {
      g = { lastTeam: null, eventTimes: [], likeTimes: [], lastComment: "", lastCommentAt: 0, lastSeen: now };
      a.guards.set(viewerId, g);
    }
    return g;
  }

  private trackSupporter(a: ActiveBattle, viewerId: string, name: string, side: TeamSide, points: number): void {
    let s = a.supporters.get(viewerId);
    if (!s) {
      s = { name, points: 0, side };
      a.supporters.set(viewerId, s);
    }
    s.points += points;
    s.side = side;
    s.name = name;
    const team = side === "A" ? a.teamA : a.teamB;
    const ids = [...a.supporters.entries()].filter(([, v]) => v.side === side).length;
    team.supporters = ids;
    const top = [...a.supporters.entries()]
      .filter(([, v]) => v.side === side)
      .sort((x, y) => y[1].points - x[1].points)
      .slice(0, 5)
      .map(([id, v]) => ({ name: v.name, points: v.points }));
    team.topSupporters = top;
  }

  private addLikes(a: ActiveBattle, side: TeamSide, count: number): void {
    if (side === "A") a.teamA.likes += count;
    else a.teamB.likes += count;
  }

  private addGift(a: ActiveBattle, side: TeamSide, count: number, points: number): void {
    const team = side === "A" ? a.teamA : a.teamB;
    team.gifts += count;
    team.giftValue += points;
  }

  private afterScoreChange(a: ActiveBattle): boolean {
    const leader = computeLeader(a.teamA.score, a.teamB.score);
    if (leader === a.leader) return false;
    a.previousLeader = a.leader;
    a.leader = leader;
    a.dirty = true;
    if (leader === "tie") {
      this.setSpotlight(a.previousLeader === "B" ? a.teamB.provinceId : a.teamA.provinceId, "tie");
    } else if (a.config.autoSpotlight) {
      this.setSpotlight(leader === "A" ? a.teamA.provinceId : a.teamB.provinceId, "leader");
    }
    this.emit(SOCKET_EVENTS.battleLeaderChanged, {
      leader,
      previousLeader: a.previousLeader,
      scoreA: a.teamA.score,
      scoreB: a.teamB.score,
      spotlight: a.spotlight,
    });
    return true;
  }

  private setSpotlight(provinceId: string, reason: SpotlightPayload["reason"]): SpotlightPayload {
    const a = this.requireActive();
    const payload: SpotlightPayload = {
      nonce: randomId("sp"),
      provinceId,
      reason,
      since: this.now(),
    };
    a.spotlight = payload;
    this.emit(SOCKET_EVENTS.battleSpotlight, payload);
    return payload;
  }

  private pushFeed(a: ActiveBattle, entry: BattleFeedEvent): void {
    a.recentEvents.unshift(entry);
    if (a.recentEvents.length > MAX_FEED) a.recentEvents.length = MAX_FEED;
    this.emit(SOCKET_EVENTS.battleFeed, entry);
  }

  private startTimer(): void {
    this.stopTimer();
    if (!this.enableTimer) return;
    this.timer = setInterval(() => this.onTick(), 500);
    if (typeof this.timer === "object" && "unref" in this.timer) this.timer.unref();
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private onTick(): void {
    const a = this.active;
    if (!a || a.status !== "running") return;
    const now = this.now();
    a.remainingMs = Math.max(0, a.endsAt - now);
    if (a.remainingMs <= 0) {
      const tied = a.leader === "tie";
      if (tied && !a.overtimeUsed && a.config.overtimeSec > 0) {
        a.overtimeUsed = true;
        a.remainingMs = a.config.overtimeSec * 1000;
        a.endsAt = now + a.remainingMs;
        this.emit(SOCKET_EVENTS.battleScoreUpdated, { overtime: true, remainingSec: a.config.overtimeSec });
        return;
      }
      this.end("time");
      return;
    }
    if (a.config.targetScore && (a.teamA.score >= a.config.targetScore || a.teamB.score >= a.config.targetScore)) {
      this.end("target");
      return;
    }
    this.flushIfDirty(false);
    // Đồng bộ nhịp nhẹ mỗi giây cho overlay đếm ngược.
    if (Math.floor(now / 500) % 2 === 0) this.emitState();
  }

  private snapshot(): BattleSnapshot {
    const a = this.active;
    const serverTime = this.now();
    if (!a) {
      return {
        matchId: null,
        status: "idle",
        config: null,
        teamA: null,
        teamB: null,
        leader: "tie",
        previousLeader: "tie",
        spotlight: null,
        elapsedSec: 0,
        remainingSec: 0,
        overtime: false,
        winner: null,
        startedAt: null,
        endedAt: null,
        recentEvents: [],
        totals: { interactions: 0, giftValue: 0, viewers: 0, likes: 0, comments: 0, gifts: 0, follows: 0 },
        serverTime,
      };
    }
    const remainingMs = a.status === "running" ? Math.max(0, a.endsAt - serverTime) : a.remainingMs;
    const totals = {
      interactions:
        a.teamA.likes + a.teamB.likes + a.teamA.comments + a.teamB.comments +
        a.teamA.gifts + a.teamB.gifts + a.teamA.follows + a.teamB.follows,
      giftValue: a.teamA.giftValue + a.teamB.giftValue,
      viewers: a.viewers.size,
      likes: a.teamA.likes + a.teamB.likes,
      comments: a.teamA.comments + a.teamB.comments,
      gifts: a.teamA.gifts + a.teamB.gifts,
      follows: a.teamA.follows + a.teamB.follows,
    };
    return {
      matchId: a.matchId,
      status: a.status,
      config: a.config,
      teamA: a.teamA,
      teamB: a.teamB,
      leader: a.leader,
      previousLeader: a.previousLeader,
      spotlight: a.spotlight,
      elapsedSec: Math.max(0, a.config.durationSec - Math.ceil(remainingMs / 1000)),
      remainingSec: Math.ceil(remainingMs / 1000),
      overtime: a.overtimeUsed && remainingMs > 0,
      winner: a.winner,
      startedAt: a.startedAt,
      endedAt: a.status === "finished" ? serverTime : null,
      recentEvents: a.recentEvents,
      totals,
      serverTime,
    };
  }

  private emitState(): void {
    this.emit(SOCKET_EVENTS.battleState, this.snapshot());
  }

  private flushIfDirty(force: boolean): void {
    const a = this.active;
    if (!a || !this.persist) return;
    const now = this.now();
    if (!force && now - this.lastPersistAt < 2000) return;
    if (!a.dirty && !force) return;
    this.lastPersistAt = now;
    a.dirty = false;
    run(
      "UPDATE matches SET score_a = ?, score_b = ?, status = ? WHERE id = ?",
      a.teamA.score,
      a.teamB.score,
      a.status,
      a.matchId,
    );
    this.persistScores();
  }

  private persistScores(): void {
    const a = this.active;
    if (!a || !this.persist) return;
    const now = this.now();
    for (const team of [a.teamA, a.teamB]) {
      run(
        `INSERT INTO match_scores (match_id, side, province_id, score, likes, comments, gifts, follows, shares, gift_value, supporters, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(match_id, side) DO UPDATE SET
           score = excluded.score, likes = excluded.likes, comments = excluded.comments,
           gifts = excluded.gifts, follows = excluded.follows, shares = excluded.shares,
           gift_value = excluded.gift_value, supporters = excluded.supporters, updated_at = excluded.updated_at`,
        a.matchId, team.side, team.provinceId, team.score, team.likes, team.comments,
        team.gifts, team.follows, team.shares, team.giftValue, team.supporters, now,
      );
    }
  }

  private persistEvent(a: ActiveBattle, event: LivestreamEvent, side: TeamSide | null, points: number): void {
    if (!this.persist) return;
    const now = this.now();
    let eventId: string | null = event.id;
    if (event.type === "like") {
      eventId = `like:${event.viewerId}:${Math.floor(now / 1000)}`;
    }
    try {
      run(
        `INSERT OR IGNORE INTO match_events (id, match_id, event_id, type, side, viewer_id, viewer_name, points, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        randomId("me"),
        a.matchId,
        eventId,
        event.type,
        side,
        event.viewerId,
        event.viewerName,
        points,
        toJson({ comment: event.comment, giftId: event.giftId, giftName: event.giftName, giftCount: event.giftCount, likeCount: event.likeCount }),
        now,
      );
    } catch {
      // Trùng event_id (đã xử lý) - bỏ qua an toàn.
    }
  }
}

// ---------------------------------------------------------------------------
// Singleton dùng trong ứng dụng
// ---------------------------------------------------------------------------

import { gameEvents } from "../lib/events.js";

export const battleEngine = new BattleEngine({
  persist: true,
  emit: (name, payload) => gameEvents.emitEvent(name, payload),
  giftTeamPolicy: () => getSetting<LikeTeamPolicy>(SETTING_KEYS.giftTeamPolicy, "split"),
});

export const battleTeamComment = (side: TeamSide, team: BattleTeamState): string =>
  `${side}: ${team.provinceId} (${team.score})`;
