import {
  ARENA_MATCH_DURATION_SEC,
  ARENA_PHASE_LABEL,
  ARENA_SKILLS,
  ARENA_SKILL_BY_ID,
  DEFAULT_ARENA_CAPTURE,
  DEFAULT_ARENA_SCORING,
  EMPTY_ARENA_SNAPSHOT,
  HERITAGE_CATEGORY_LABEL,
  SOCKET_EVENTS,
  arenaApplyPower,
  arenaComebackFactor,
  arenaPhaseAt,
  arenaPhaseMultiplier,
  arenaReleaseExpiredLocks,
  arenaTileCounts,
  arenaWeakestTileIndex,
  createArenaTiles,
  normalizeKeyword,
  parseArenaCommand,
  randomId,
  viewerRankFor,
} from "@vlg/shared";
import type {
  ArenaAutoNextState,
  ArenaCaptureRules,
  ArenaCommandTeam,
  ArenaFeedEntry,
  ArenaFeedKind,
  ArenaGuard,
  ArenaPhase,
  ArenaScoringConfig,
  ArenaSkillId,
  ArenaSkillState,
  ArenaSnapshot,
  ArenaSupporter,
  ArenaTeamState,
  ArenaTeamStats,
  ArenaTile,
  GiftMapping,
  HeritageCategory,
  HeritageEntry,
  LeaderState,
  LivestreamEvent,
  TeamSide,
  ViewerRank,
} from "@vlg/shared";
import { PROVINCES, getProvince, getProvinceHeritage } from "@vlg/province-data";
import { all, one, parseJson, run, toJson } from "../db/index.js";
import { gameEvents } from "../lib/events.js";

// ---------------------------------------------------------------------------
// Cấu hình
// ---------------------------------------------------------------------------

export interface ArenaGiftTier {
  tier: 1 | 2 | 3 | 4;
  minDiamonds: number;
  power: number;
  label: string;
  skill?: ArenaSkillId | null;
}

export interface ArenaConfig {
  provinceA: string;
  provinceB: string;
  durationSec: number;
  capture: ArenaCaptureRules;
  scoring: ArenaScoringConfig;
  giftTiers: ArenaGiftTier[];
  punishment: string;
  milestones: number[];
  rallyTarget: number;
}

export const DEFAULT_ARENA_GIFT_TIERS: ArenaGiftTier[] = [
  { tier: 1, minDiamonds: 0, power: 8, label: "Quà nhỏ" },
  { tier: 2, minDiamonds: 100, power: 35, label: "Quà vừa" },
  { tier: 3, minDiamonds: 500, power: 120, label: "Quà lớn" },
  { tier: 4, minDiamonds: 2_000, power: 400, label: "Quà cực lớn", skill: "blitz" },
];

export const DEFAULT_ARENA_CONFIG: ArenaConfig = {
  provinceA: "ha-noi",
  provinceB: "ho-chi-minh",
  durationSec: ARENA_MATCH_DURATION_SEC,
  capture: DEFAULT_ARENA_CAPTURE,
  scoring: DEFAULT_ARENA_SCORING,
  giftTiers: DEFAULT_ARENA_GIFT_TIERS,
  punishment: "Phe thua hát 30 giây · mất 5% quỹ quà trận sau · nhường Trấn thủ ô trung tâm.",
  milestones: [1_000, 3_000, 6_000, 10_000],
  rallyTarget: 1_500,
};

export interface ArenaStartOptions {
  provinceA?: string;
  provinceB?: string;
  durationSec?: number;
  capture?: Partial<ArenaCaptureRules>;
  scoring?: Partial<ArenaScoringConfig>;
  punishment?: string;
  giftTiers?: ArenaGiftTier[];
  milestones?: number[];
  rallyTarget?: number;
}

// ---------------------------------------------------------------------------
// Kiểu nội bộ
// ---------------------------------------------------------------------------

interface ArenaViewerRuntime {
  userId: string;
  name: string;
  avatar: string | null;
  side: TeamSide | null;
  tileIndex: number | null;
  /** Tổng quà tích luỹ qua các trận (đọc từ DB + trận hiện tại). */
  giftTotal: number;
  /** Điểm đóng góp trong trận hiện tại - dùng xếp hạng supporter. */
  points: number;
  rank: ViewerRank;
  lastSeen: number;
}

interface ArenaTeamRuntime {
  side: TeamSide;
  provinceId: string;
  score: number;
  stats: ArenaTeamStats;
  skills: ArenaSkillState[];
  rally: { charge: number; target: number; activeUntil: number | null; used: boolean };
  milestones: number[];
}

interface ActiveArena {
  matchId: string;
  config: ArenaConfig;
  status: "running" | "paused" | "finished";
  phase: ArenaPhase;
  tiles: ArenaTile[];
  teamA: ArenaTeamRuntime;
  teamB: ArenaTeamRuntime;
  viewers: Map<string, ArenaViewerRuntime>;
  feed: ArenaFeedEntry[];
  startedAt: number;
  endsAt: number;
  remainingMs: number;
  winner: LeaderState | null;
  giftValue: number;
  captureSeq: number;
  /** Thời điểm mở trận kế tiếp; null khi không hẹn giờ. */
  autoNextAt: number | null;
}

export interface ArenaEngineOptions {
  persist?: boolean;
  emit?: (name: string, payload: unknown) => void;
  now?: () => number;
  enableTimer?: boolean;
  /** Tự mở trận mới sau khi trận trước kết thúc (mặc định bật). */
  autoNext?: boolean;
  /** Thời gian chờ trước trận mới (ms); mặc định ngẫu nhiên 5-10 giây. */
  autoNextDelayMs?: () => number;
}

export interface ArenaIngestResult {
  accepted: boolean;
  reason?: "not-running" | "unmapped";
  side?: TeamSide | null;
  points?: number;
  captured?: boolean;
}

export interface ArenaMockInput {
  action: "like" | "comment" | "follow" | "share" | "gift";
  side?: TeamSide;
  tileIndex?: number;
  viewerName?: string;
  comment?: string;
  likeCount?: number;
  giftTier?: 1 | 2 | 3 | 4;
  giftCount?: number;
}

const MAX_FEED = 30;
const TEAM_STATS = (): ArenaTeamStats => ({
  likes: 0,
  comments: 0,
  gifts: 0,
  follows: 0,
  shares: 0,
  supporters: 0,
});

const emptyTeam = (side: TeamSide, provinceId: string, rallyTarget: number): ArenaTeamRuntime => ({
  side,
  provinceId,
  score: 0,
  stats: TEAM_STATS(),
  skills: ARENA_SKILLS.map((skill) => ({ id: skill.id, readyAt: 0 })),
  rally: { charge: 0, target: rallyTarget, activeUntil: null, used: false },
  milestones: [],
});

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

export class ArenaEngine {
  private active: ActiveArena | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly persist: boolean;
  private readonly emit: (name: string, payload: unknown) => void;
  private readonly now: () => number;
  private readonly enableTimer: boolean;
  private autoNextEnabled: boolean;
  private autoNextTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly autoNextDelayMs: () => number;

  constructor(options: ArenaEngineOptions = {}) {
    this.persist = options.persist ?? false;
    this.emit = options.emit ?? (() => undefined);
    this.now = options.now ?? (() => Date.now());
    this.enableTimer = options.enableTimer ?? true;
    this.autoNextEnabled = options.autoNext ?? true;
    this.autoNextDelayMs = options.autoNextDelayMs ?? (() => 5_000 + Math.random() * 5_000);
  }

  // ---- truy vấn ----

  getState(): ArenaSnapshot {
    const a = this.active;
    const serverTime = this.now();
    if (!a) {
      return { ...EMPTY_ARENA_SNAPSHOT, serverTime, connection: "demo" };
    }
    return this.snapshot(a, serverTime);
  }

  isRunning(): boolean {
    return this.active?.status === "running";
  }

  getViewerLeaderboard(limit = 10): Array<{ viewerId: string; name: string; giftTotal: number; rank: ViewerRank }> {
    const rows = all<{ viewer_id: string; viewer_name: string; gift_total: number }>(
      "SELECT viewer_id, viewer_name, gift_total FROM arena_viewers ORDER BY gift_total DESC LIMIT ?",
      Math.max(1, Math.min(100, limit)),
    );
    return rows.map((row) => ({
      viewerId: row.viewer_id,
      name: row.viewer_name,
      giftTotal: row.gift_total,
      rank: viewerRankFor(row.gift_total).id,
    }));
  }

  // ---- vòng đời ----

  start(options: ArenaStartOptions = {}): ArenaSnapshot {
    if (this.active && this.active.status === "running") {
      throw new Error("Đang có trận Arena chạy. Hãy kết thúc hoặc đặt lại trước.");
    }
    this.clearAutoNext();
    const config: ArenaConfig = {
      ...DEFAULT_ARENA_CONFIG,
      ...options,
      capture: { ...DEFAULT_ARENA_CAPTURE, ...options.capture },
      scoring: { ...DEFAULT_ARENA_SCORING, ...options.scoring },
      giftTiers: options.giftTiers ?? DEFAULT_ARENA_GIFT_TIERS,
      milestones: options.milestones ?? DEFAULT_ARENA_CONFIG.milestones,
      rallyTarget: options.rallyTarget ?? DEFAULT_ARENA_CONFIG.rallyTarget,
    };
    if (config.provinceA === config.provinceB) throw new Error("Hai đội phải là hai tỉnh khác nhau.");
    if (!getProvince(config.provinceA) || !getProvince(config.provinceB)) {
      throw new Error("Tỉnh thi đấu không hợp lệ.");
    }

    const now = this.now();
    this.active = {
      matchId: randomId("ar"),
      config,
      status: "running",
      phase: "kickoff",
      tiles: createArenaTiles(),
      teamA: emptyTeam("A", config.provinceA, config.rallyTarget),
      teamB: emptyTeam("B", config.provinceB, config.rallyTarget),
      viewers: new Map(),
      feed: [],
      startedAt: now,
      endsAt: now + config.durationSec * 1000,
      remainingMs: config.durationSec * 1000,
      winner: null,
      giftValue: 0,
      captureSeq: 0,
      autoNextAt: null,
    };

    if (this.persist) {
      run(
        `INSERT INTO arena_matches (id, province_a, province_b, status, config, started_at, created_at)
         VALUES (?, ?, ?, 'running', ?, ?, ?)`,
        this.active.matchId,
        config.provinceA,
        config.provinceB,
        toJson(config),
        now,
        now,
      );
    }

    this.pushFeed({
      kind: "system",
      viewerName: "BTC",
      side: null,
      points: 0,
      text: `Trận bắt đầu: ${getProvince(config.provinceA)?.name} vs ${getProvince(config.provinceB)?.name}`,
    });
    this.emit(SOCKET_EVENTS.arenaState, this.getState());
    this.startTimer();
    return this.getState();
  }

  pause(): ArenaSnapshot {
    const a = this.requireActive();
    if (a.status !== "running") throw new Error("Trận không ở trạng thái đang chạy.");
    a.remainingMs = Math.max(0, a.endsAt - this.now());
    a.status = "paused";
    if (this.persist) run("UPDATE arena_matches SET status = 'paused' WHERE id = ?", a.matchId);
    this.emit(SOCKET_EVENTS.arenaState, this.getState());
    return this.getState();
  }

  resume(): ArenaSnapshot {
    const a = this.requireActive();
    if (a.status !== "paused") throw new Error("Trận không ở trạng thái tạm dừng.");
    a.endsAt = this.now() + a.remainingMs;
    a.status = "running";
    if (this.persist) run("UPDATE arena_matches SET status = 'running' WHERE id = ?", a.matchId);
    this.emit(SOCKET_EVENTS.arenaState, this.getState());
    return this.getState();
  }

  /** Kết thúc sớm trận đang chạy và giữ màn hình công bố kết quả. */
  end(): ArenaSnapshot {
    const a = this.requireActive();
    if (a.status !== "finished") this.finish();
    return this.getState();
  }

  reset(): ArenaSnapshot {
    this.clearAutoNext();
    const a = this.active;
    if (a && a.status !== "finished" && this.persist) {
      run("UPDATE arena_matches SET status = 'finished', ended_at = ? WHERE id = ?", this.now(), a.matchId);
    }
    this.active = null;
    this.stopTimer();
    this.emit(SOCKET_EVENTS.arenaState, this.getState());
    return this.getState();
  }

  /** Mở ngay trận kế tiếp với cặp tỉnh ngẫu nhiên (giữ nguyên cấu hình trước). */
  next(): ArenaSnapshot {
    const a = this.active;
    if (!a || a.status !== "finished") throw new Error("Trận hiện tại chưa kết thúc.");
    this.clearAutoNext();
    const [provinceA, provinceB] = this.randomPair(a.config.provinceA, a.config.provinceB);
    return this.start({ ...a.config, provinceA, provinceB });
  }

  getAutoNext(): ArenaAutoNextState {
    return { enabled: this.autoNextEnabled, nextAt: this.active?.autoNextAt ?? null };
  }

  /** Bật/tắt tự mở trận mới; tắt giữa lúc đếm ngược sẽ huỷ hẹn giờ. */
  setAutoNext(enabled: boolean): ArenaAutoNextState {
    this.autoNextEnabled = enabled;
    const a = this.active;
    if (a && a.status === "finished") {
      if (enabled) this.scheduleAutoNext(a);
      else this.clearAutoNext();
      this.emit(SOCKET_EVENTS.arenaState, this.getState());
    }
    return this.getAutoNext();
  }

  // ---- vòng lặp ----

  startLoop(): void {
    if (!this.enableTimer || this.timer) return;
    this.timer = setInterval(() => this.tick(), 500);
    (this.timer as { unref?: () => void }).unref?.();
  }

  stopLoop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Một nhịp: cập nhật đồng hồ, pha, hết hạn khoá/hiệu ứng và phát trạng thái. */
  tick(): void {
    const a = this.active;
    if (!a || a.status !== "running") return;
    const now = this.now();
    a.remainingMs = Math.max(0, a.endsAt - now);
    const elapsed = this.elapsedSec(a, now);
    const phase = arenaPhaseAt(elapsed);
    if (phase !== a.phase) {
      a.phase = phase;
      this.pushFeed({
        kind: "system",
        viewerName: "BTC",
        side: null,
        points: 0,
        text: `${ARENA_PHASE_LABEL[phase]}: ${
          phase === "golden" ? "x2 toàn bộ lực ủng hộ!" : phase === "endgame" ? "nước rút - x2 lực, điểm sẽ ẩn!" : "trận đấu tiếp tục"
        }`,
      });
      this.emit(SOCKET_EVENTS.arenaPhase, { phase, elapsedSec: elapsed });
    }
    a.tiles = arenaReleaseExpiredLocks(a.tiles, now).map((tile) => ({
      ...tile,
      effects: tile.effects.filter((effect) => effect.until > now),
    }));
    for (const team of [a.teamA, a.teamB]) {
      if (team.rally.activeUntil !== null && team.rally.activeUntil <= now) team.rally.activeUntil = null;
    }
    if (a.remainingMs <= 0) {
      this.finish();
      return;
    }
    this.emit(SOCKET_EVENTS.arenaState, this.getState());
  }

  // ---- nhận sự kiện livestream ----

  ingest(event: LivestreamEvent, giftMapping?: GiftMapping): ArenaIngestResult {
    const a = this.active;
    if (!a || a.status !== "running") return { accepted: false, reason: "not-running" };
    const now = this.now();
    const viewer = this.viewerFor(event, now);
    const commandTeams = this.commandTeams(a);
    let side: TeamSide | null = viewer.side;
    let tileIndex: number | null = viewer.tileIndex;
    let basePower = 0;
    let count = 1;
    let giftTier: ArenaGiftTier | null = null;

    if (event.type === "comment") {
      const command = parseArenaCommand(event.comment ?? "", commandTeams);
      if (!command) return { accepted: false, reason: "unmapped" };
      side = command.side;
      tileIndex = command.tileIndex;
      viewer.side = side;
      viewer.tileIndex = tileIndex;
      basePower = a.config.scoring.perComment;
    } else if (event.type === "like") {
      count = Math.max(1, event.likeCount ?? 1);
      side = side ?? this.weakerSide(a);
      basePower = a.config.scoring.perLike * count;
    } else if (event.type === "follow") {
      side = side ?? this.weakerSide(a);
      basePower = a.config.scoring.perFollow;
    } else if (event.type === "share") {
      side = side ?? this.weakerSide(a);
      basePower = a.config.scoring.perShare;
    } else if (event.type === "gift") {
      count = Math.max(1, event.giftCount ?? 1);
      side = side ?? this.weakerSide(a);
      const diamonds = Math.max(0, event.diamondCount ?? giftMapping?.points ?? 1);
      giftTier = this.tierFor(diamonds, a.config.giftTiers);
      basePower = giftTier.power * count;
      viewer.giftTotal += diamonds;
      viewer.rank = viewerRankFor(viewer.giftTotal).id;
      a.giftValue += diamonds;
      this.persistGift(viewer, diamonds, now);
    }
    if (!side) return { accepted: false, reason: "unmapped" };

    const team = side === "A" ? a.teamA : a.teamB;
    this.bumpStats(team, event.type, count);
    const phase = arenaPhaseAt(this.elapsedSec(a, now));
    const multiplier =
      arenaPhaseMultiplier(phase, a.config.scoring) *
      (team.rally.activeUntil !== null && team.rally.activeUntil > now ? 2 : 1) *
      arenaComebackFactor(side, a.teamA.score, a.teamB.score, a.config.scoring);
    const power = Math.max(1, Math.round(basePower * multiplier));
    const guard = this.guardFor(viewer);
    const result = this.attack(side, tileIndex, power, guard, viewer);

    this.pushFeed({
      kind: event.type,
      viewerName: viewer.name,
      avatar: viewer.avatar,
      side,
      points: result.points,
      text:
        event.type === "comment"
          ? `${event.comment ?? ""}`.trim()
          : event.type === "gift"
            ? `tặng ${event.giftName ?? giftTier?.label ?? "quà"} ×${count}${giftTier ? ` (${giftTier.label})` : ""}`
            : event.type === "like"
              ? `thả ${count} tim`
              : event.type === "follow"
                ? "vừa theo dõi"
                : "chia sẻ livestream",
      giftName: event.giftName,
      giftTier: giftTier?.tier,
    });

    if (giftTier && giftTier.tier === 4) {
      this.triggerGiftSkill(side, giftTier, tileIndex, guard);
    }

    this.emit(SOCKET_EVENTS.arenaState, this.getState());
    return { accepted: true, side, points: result.points, captured: result.captured };
  }

  // ---- kỹ năng (REST/admin) ----

  useSkill(side: TeamSide, skillId: ArenaSkillId, tileIndex?: number, viewerName = "Quản trị viên"): ArenaSkillState {
    const a = this.requireActive();
    if (a.status !== "running") throw new Error("Trận chưa chạy.");
    const actor: ArenaGuard = {
      userId: "admin",
      name: viewerName,
      avatar: null,
      rank: "tran-thu",
      giftTotal: 0,
    };
    const state = this.useSkillInternal(side, skillId, tileIndex ?? null, actor);
    this.emit(SOCKET_EVENTS.arenaState, this.getState());
    return state;
  }

  // ---- mô phỏng cho admin ----

  mock(input: ArenaMockInput): { ok: boolean; message?: string } {
    const a = this.active;
    if (!a || a.status !== "running") return { ok: false, message: "Chưa có trận Arena đang chạy." };
    const viewerName = input.viewerName?.trim() || "Khán giả mô phỏng";
    const viewerId = `mock:${normalizeKeyword(viewerName)}`;
    const side = input.side ?? "A";
    const province = getProvince(side === "A" ? a.config.provinceA : a.config.provinceB);
    const alias = province?.aliases[0] ?? province?.name ?? side;
    const event: LivestreamEvent = {
      id: randomId("amock"),
      provider: "demo",
      type: input.action,
      viewerId,
      viewerName,
      ts: this.now(),
      comment:
        input.action === "comment"
          ? input.comment ?? `${alias}${input.tileIndex !== undefined ? ` ${input.tileIndex + 1}` : ""}`
          : undefined,
      likeCount: input.action === "like" ? input.likeCount ?? 10 : undefined,
      giftCount: input.action === "gift" ? input.giftCount ?? 1 : undefined,
    };
    const viewer = this.viewerFor(event, this.now());
    viewer.side = side;
    if (input.tileIndex !== undefined) viewer.tileIndex = input.tileIndex;
    if (input.action === "gift") {
      const tier = a.config.giftTiers.find((item) => item.tier === (input.giftTier ?? 1)) ?? a.config.giftTiers[0]!;
      event.giftId = `mock-tier-${tier.tier}`;
      event.giftName = tier.label;
      event.diamondCount = Math.max(1, tier.minDiamonds);
    }
    const result = this.ingest(event);
    return { ok: result.accepted, message: result.reason };
  }

  // ---- lõi ----

  private attack(
    side: TeamSide,
    tileIndex: number | null,
    power: number,
    guard: ArenaGuard,
    viewer: ArenaViewerRuntime,
  ): { applied: boolean; captured: boolean; points: number } {
    const a = this.active!;
    const now = this.now();
    const index = tileIndex ?? arenaWeakestTileIndex(a.tiles, side, now);
    const tile = a.tiles[index]!;

    const trap = tile.effects.find(
      (effect) => effect.kind === "ambush" && effect.side !== side && effect.until > now,
    );
    if (trap) {
      a.tiles[index] = { ...tile, effects: tile.effects.filter((effect) => effect !== trap) };
      const reflected = Math.max(1, Math.round(power * 0.6));
      const result = arenaApplyPower(a.tiles[index]!, trap.side, reflected, a.config.capture, now);
      a.tiles[index] = result.tile;
      if (result.captured) this.onCapture(trap.side, index, guard, result.previousOwner);
      this.addScore(trap.side, reflected);
      this.pushFeed({
        kind: "skill",
        viewerName: viewer.name,
        avatar: viewer.avatar,
        side: trap.side,
        points: reflected,
        text: `trúng bẫy Phục kích - ${reflected} lực phản lại phe ${trap.side}!`,
      });
      return { applied: true, captured: false, points: reflected };
    }

    const result = arenaApplyPower(tile, side, power, a.config.capture, now);
    if (!result.applied) return { applied: false, captured: false, points: 0 };
    a.tiles[index] = result.tile;
    this.addScore(side, power);
    this.addRallyCharge(side, power);
    viewer.points += power;
    if (result.captured) this.onCapture(side, index, guard, result.previousOwner);
    return { applied: true, captured: result.captured, points: power };
  }

  private onCapture(side: TeamSide, index: number, guard: ArenaGuard, previousOwner: TeamSide | null): void {
    const a = this.active!;
    const tile = a.tiles[index]!;
    const heritage = this.pickHeritage(side, tile.category);
    const previousGuard = tile.guard;
    a.tiles[index] = { ...tile, guard, heritage };
    a.captureSeq++;
    const label = heritage?.name ?? HERITAGE_CATEGORY_LABEL[tile.category];
    this.pushFeed({
      kind: "capture",
      viewerName: guard.name,
      avatar: guard.avatar,
      side,
      points: tile.tug,
      text: previousGuard ? `vừa cướp ${label} từ ${previousGuard.name}!` : `vừa chiếm ${label}!`,
    });
    this.emit(SOCKET_EVENTS.arenaCapture, {
      tileIndex: index,
      side,
      viewerName: guard.name,
      previousOwner,
      previousGuard: previousGuard?.name ?? null,
      heritage: heritage?.name ?? null,
    });
    void a;
  }

  private pickHeritage(side: TeamSide, category: HeritageCategory): HeritageEntry | null {
    const a = this.active!;
    const provinceId = side === "A" ? a.config.provinceA : a.config.provinceB;
    const province = getProvince(provinceId);
    if (category === "specialty") {
      // Danh sách Đặc sản admin sửa trong /admin/provinces được ưu tiên hơn JSON.
      const row = one<{ specialties: string }>("SELECT specialties FROM provinces WHERE id = ?", provinceId);
      const custom = parseJson<string[]>(row?.specialties, []);
      if (custom.length) {
        const name = custom[a.captureSeq % custom.length]!;
        return {
          id: `${provinceId}-specialty-custom-${a.captureSeq}`,
          provinceId,
          category,
          name,
          description: province?.short_description ?? "",
          image: null,
          credit: "",
          license: "",
        };
      }
    }
    const items = getProvinceHeritage(provinceId, category);
    if (items.length) {
      const item = items[a.captureSeq % items.length]!;
      return {
        id: item.id,
        provinceId,
        category,
        name: item.name,
        description: item.description,
        image: item.image,
        credit: item.credit,
        license: item.license,
      };
    }
    // Tỉnh chưa có tệp JSON di sản: lấy nội dung sẵn có của tỉnh làm phương án dự phòng.
    const fallback =
      category === "relic"
        ? province?.landmarks
        : category === "festival"
          ? province?.festivals
          : category === "culture"
            ? province?.culture
            : province?.local_foods;
    const name = fallback?.[a.captureSeq % Math.max(1, fallback.length)];
    if (!name) return null;
    return {
      id: `${provinceId}-${category}-${a.captureSeq}`,
      provinceId,
      category,
      name,
      description: province?.short_description ?? "",
      image: null,
      credit: "",
      license: "",
    };
  }

  private addScore(side: TeamSide, points: number): void {
    const a = this.active!;
    const team = side === "A" ? a.teamA : a.teamB;
    team.score += points;
    for (const milestone of a.config.milestones) {
      if (team.score >= milestone && !team.milestones.includes(milestone)) {
        team.milestones.push(milestone);
        this.pushFeed({
          kind: "system",
          viewerName: "BTC",
          side,
          points: 0,
          text: `${getProvince(team.provinceId)?.name ?? team.provinceId} chạm mốc ${milestone} - mở khoá di sản mới!`,
        });
      }
    }
  }

  private addRallyCharge(side: TeamSide, amount: number): void {
    const a = this.active!;
    const team = side === "A" ? a.teamA : a.teamB;
    if (team.rally.used) return;
    team.rally.charge = Math.min(team.rally.target, team.rally.charge + amount);
    if (team.rally.charge < team.rally.target) return;
    team.rally.used = true;
    team.rally.activeUntil = this.now() + 15_000;
    this.pushFeed({
      kind: "skill",
      viewerName: "Cả đội",
      side,
      points: 0,
      text: "TỔNG LỰC bùng nổ - x2 lực toàn đội trong 15 giây!",
    });
    this.emit(SOCKET_EVENTS.arenaSkill, { side, skillId: "rally", tileIndex: null, viewerName: "Cả đội" });
  }

  private triggerGiftSkill(side: TeamSide, tier: ArenaGiftTier, tileIndex: number | null, guard: ArenaGuard): void {
    const a = this.active!;
    const wanted = tier.skill ?? "blitz";
    const state = (side === "A" ? a.teamA : a.teamB).skills.find((item) => item.id === wanted);
    if (state && state.readyAt <= this.now() && wanted !== "rally") {
      this.useSkillInternal(side, wanted, tileIndex, guard);
      return;
    }
    this.addRallyCharge(side, 300);
  }

  private useSkillInternal(side: TeamSide, skillId: ArenaSkillId, tileIndex: number | null, actor: ArenaGuard): ArenaSkillState {
    const a = this.active!;
    const now = this.now();
    const team = side === "A" ? a.teamA : a.teamB;
    const state = team.skills.find((item) => item.id === skillId);
    const def = ARENA_SKILL_BY_ID[skillId];
    if (!state || !def) throw new Error("Kỹ năng không hợp lệ.");
    if (skillId === "rally") {
      if (team.rally.used) throw new Error("Tổng lực đã dùng trong trận này.");
      if (team.rally.charge < team.rally.target) throw new Error("Thanh Tổng lực chưa đầy.");
      team.rally.used = true;
      team.rally.activeUntil = now + 15_000;
      this.pushFeed({ kind: "skill", viewerName: actor.name, avatar: actor.avatar, side, points: 0, text: "kích hoạt TỔNG LỰC - x2 lực 15 giây!" });
      return state;
    }
    if (state.readyAt > now) throw new Error(`Kỹ năng còn hồi ${Math.ceil((state.readyAt - now) / 1000)} giây.`);

    const index = tileIndex ?? arenaWeakestTileIndex(a.tiles, side, now);
    const tile = a.tiles[index]!;
    state.readyAt = now + def.cooldownSec * 1000;

    if (skillId === "lockdown") {
      a.tiles[index] = {
        ...tile,
        lockedUntil: now + 20_000,
        lockReason: "skill",
        effects: [
          ...tile.effects.filter((effect) => effect.kind !== "lockdown"),
          { kind: "lockdown", side, until: now + 20_000, label: "Phong toả" },
        ],
      };
    } else if (skillId === "blitz" || skillId === "reinforce") {
      const power = skillId === "blitz" ? 35 : 45;
      const result = arenaApplyPower(tile, side, power, a.config.capture, now);
      a.tiles[index] = {
        ...result.tile,
        effects: [
          ...result.tile.effects.filter((effect) => effect.kind !== skillId),
          { kind: skillId, side, until: now + 4_000, label: def.name },
        ],
      };
      if (result.captured) this.onCapture(side, index, actor, result.previousOwner);
    } else if (skillId === "ambush") {
      a.tiles[index] = {
        ...tile,
        effects: [
          ...tile.effects.filter((effect) => !(effect.kind === "ambush" && effect.side === side)),
          { kind: "ambush", side, until: now + 30_000, label: "Phục kích" },
        ],
      };
    }

    this.pushFeed({
      kind: "skill",
      viewerName: actor.name,
      avatar: actor.avatar,
      side,
      points: 0,
      text: `kích hoạt ${def.name} ở ô ${HERITAGE_CATEGORY_LABEL[tile.category]}!`,
    });
    this.emit(SOCKET_EVENTS.arenaSkill, { side, skillId, tileIndex: index, viewerName: actor.name });
    return state;
  }

  // ---- viewer / đội ----

  private viewerFor(event: LivestreamEvent, now: number): ArenaViewerRuntime {
    const a = this.active!;
    const existing = a.viewers.get(event.viewerId);
    if (existing) {
      existing.name = event.viewerName?.trim() || existing.name;
      existing.avatar = event.avatar ?? existing.avatar;
      existing.lastSeen = now;
      return existing;
    }
    const row = this.persist
      ? one<{ viewer_id: string; viewer_name: string; avatar: string | null; gift_total: number }>(
          "SELECT viewer_id, viewer_name, avatar, gift_total FROM arena_viewers WHERE viewer_id = ?",
          event.viewerId,
        )
      : undefined;
    const giftTotal = row?.gift_total ?? 0;
    const viewer: ArenaViewerRuntime = {
      userId: event.viewerId,
      name: event.viewerName?.trim() || row?.viewer_name || "Khán giả",
      avatar: event.avatar ?? row?.avatar ?? null,
      side: null,
      tileIndex: null,
      giftTotal,
      points: 0,
      rank: viewerRankFor(giftTotal).id,
      lastSeen: now,
    };
    a.viewers.set(viewer.userId, viewer);
    return viewer;
  }

  private guardFor(viewer: ArenaViewerRuntime): ArenaGuard {
    return {
      userId: viewer.userId,
      name: viewer.name,
      avatar: viewer.avatar,
      rank: viewer.rank,
      giftTotal: viewer.giftTotal,
    };
  }

  private commandTeams(a: ActiveArena): ArenaCommandTeam[] {
    const provinceA = getProvince(a.config.provinceA);
    const provinceB = getProvince(a.config.provinceB);
    const extraA = a.config.provinceA === "ha-noi" ? ["HN"] : [];
    const extraB = a.config.provinceB === "ho-chi-minh" ? ["SG"] : [];
    return [
      { side: "A", aliases: [...new Set([...(provinceA?.aliases ?? []), provinceA?.name ?? "", "A", ...extraA].filter(Boolean))] },
      { side: "B", aliases: [...new Set([...(provinceB?.aliases ?? []), provinceB?.name ?? "", "B", ...extraB].filter(Boolean))] },
    ];
  }

  private weakerSide(a: ActiveArena): TeamSide {
    const counts = arenaTileCounts(a.tiles);
    if (a.teamA.score === a.teamB.score) return counts.A <= counts.B ? "A" : "B";
    return a.teamA.score < a.teamB.score ? "A" : "B";
  }

  private bumpStats(team: ArenaTeamRuntime, type: LivestreamEvent["type"], count: number): void {
    if (type === "like") team.stats.likes += count;
    else if (type === "comment") team.stats.comments += 1;
    else if (type === "gift") team.stats.gifts += count;
    else if (type === "follow") team.stats.follows += 1;
    else if (type === "share") team.stats.shares += 1;
  }

  private tierFor(diamonds: number, tiers: ArenaGiftTier[]): ArenaGiftTier {
    const sorted = [...tiers].sort((x, y) => x.minDiamonds - y.minDiamonds);
    let result = sorted[0]!;
    for (const tier of sorted) if (diamonds >= tier.minDiamonds) result = tier;
    return result;
  }

  // ---- lưu trữ ----

  private persistGift(viewer: ArenaViewerRuntime, diamonds: number, now: number): void {
    if (!this.persist || diamonds <= 0) return;
    run(
      `INSERT INTO arena_viewers (viewer_id, viewer_name, avatar, gift_total, points, matches, last_seen)
       VALUES (?, ?, ?, ?, 0, 0, ?)
       ON CONFLICT(viewer_id) DO UPDATE SET
         viewer_name = excluded.viewer_name,
         avatar = COALESCE(excluded.avatar, arena_viewers.avatar),
         gift_total = arena_viewers.gift_total + excluded.gift_total,
         last_seen = excluded.last_seen`,
      viewer.userId,
      viewer.name,
      viewer.avatar,
      diamonds,
      now,
    );
  }

  private persistFinish(a: ActiveArena): void {
    if (!this.persist) return;
    const counts = arenaTileCounts(a.tiles);
    const now = this.now();
    run(
      `UPDATE arena_matches SET status = 'finished', score_a = ?, score_b = ?, tiles_a = ?, tiles_b = ?, winner = ?, ended_at = ?
       WHERE id = ?`,
      a.teamA.score,
      a.teamB.score,
      counts.A,
      counts.B,
      a.winner,
      now,
      a.matchId,
    );
    for (const viewer of a.viewers.values()) {
      run("UPDATE arena_viewers SET matches = matches + 1, last_seen = ? WHERE viewer_id = ?", now, viewer.userId);
    }
  }

  // ---- kết thúc ----

  private finish(): void {
    const a = this.active!;
    if (a.status === "finished") return;
    const counts = arenaTileCounts(a.tiles);
    const leader = this.leaderOf(a);
    a.status = "finished";
    a.phase = "finished";
    a.remainingMs = 0;
    a.winner = counts.A > counts.B ? "A" : counts.B > counts.A ? "B" : leader;
    this.persistFinish(a);
    this.stopTimer();
    const winnerProvince = getProvince(a.winner === "B" ? a.config.provinceB : a.config.provinceA);
    this.pushFeed({
      kind: "system",
      viewerName: "BTC",
      side: a.winner === "tie" ? null : a.winner,
      points: 0,
      text: a.winner === "tie" ? "Trận kết thúc - hai đội bất phân thắng bại!" : `Trận kết thúc - ${winnerProvince?.name ?? a.winner} thắng!`,
    });
    this.scheduleAutoNext(a);
    this.emit(SOCKET_EVENTS.arenaPhase, { phase: "finished", winner: a.winner });
    this.emit(SOCKET_EVENTS.arenaState, this.getState());
  }

  private leaderOf(a: ActiveArena): LeaderState {
    if (a.teamA.score === a.teamB.score) return "tie";
    return a.teamA.score > a.teamB.score ? "A" : "B";
  }

  private elapsedSec(a: ActiveArena, now: number): number {
    const remaining = a.status === "running" ? Math.max(0, a.endsAt - now) : a.remainingMs;
    return Math.max(0, Math.floor((a.config.durationSec * 1000 - remaining) / 1000));
  }

  // ---- snapshot ----

  private snapshot(a: ActiveArena, serverTime: number): ArenaSnapshot {
    const remainingMs = a.status === "running" ? Math.max(0, a.endsAt - serverTime) : a.remainingMs;
    const elapsedSec = Math.max(0, Math.floor((a.config.durationSec * 1000 - remainingMs) / 1000));
    const phase: ArenaPhase = a.status === "finished" ? "finished" : arenaPhaseAt(elapsedSec);
    const teamA = this.teamSnapshot(a, a.teamA);
    const teamB = this.teamSnapshot(a, a.teamB);
    const totals = {
      interactions:
        teamA.stats.likes + teamB.stats.likes +
        teamA.stats.comments + teamB.stats.comments +
        teamA.stats.gifts + teamB.stats.gifts +
        teamA.stats.follows + teamB.stats.follows +
        teamA.stats.shares + teamB.stats.shares,
      likes: teamA.stats.likes + teamB.stats.likes,
      comments: teamA.stats.comments + teamB.stats.comments,
      gifts: teamA.stats.gifts + teamB.stats.gifts,
      follows: teamA.stats.follows + teamB.stats.follows,
      shares: teamA.stats.shares + teamB.stats.shares,
      viewers: a.viewers.size,
      giftValue: a.giftValue,
    };
    return {
      matchId: a.matchId,
      status: a.status,
      phase,
      startedAt: a.startedAt,
      durationSec: a.config.durationSec,
      elapsedSec,
      remainingSec: Math.ceil(remainingMs / 1000),
      leader: this.leaderOf(a),
      teamA,
      teamB,
      tiles: a.tiles,
      recentEvents: a.feed.slice(0, MAX_FEED),
      totals,
      punishment: a.config.punishment,
      winner: a.winner,
      connection: "live",
      autoNext: { enabled: this.autoNextEnabled, nextAt: a.autoNextAt },
      serverTime,
    };
  }

  private teamSnapshot(a: ActiveArena, team: ArenaTeamRuntime): ArenaTeamState {
    const supporters = [...a.viewers.values()].filter((viewer) => viewer.side === team.side);
    const topSupporters: ArenaSupporter[] = supporters
      .sort((x, y) => y.points - x.points)
      .slice(0, 5)
      .map((viewer) => ({
        userId: viewer.userId,
        name: viewer.name,
        avatar: viewer.avatar,
        rank: viewer.rank,
        giftTotal: viewer.giftTotal,
        points: viewer.points,
      }));
    return {
      side: team.side,
      provinceId: team.provinceId,
      score: team.score,
      stats: { ...team.stats, supporters: supporters.length },
      topSupporters,
      skills: team.skills.map((skill) => ({ ...skill })),
      rally: { ...team.rally },
    };
  }

  // ---- phát sự kiện ----

  private pushFeed(partial: Omit<ArenaFeedEntry, "id" | "ts" | "avatar"> & { avatar?: string | null }): ArenaFeedEntry {
    const a = this.active!;
    const entry: ArenaFeedEntry = {
      ...partial,
      avatar: partial.avatar ?? null,
      id: randomId("afd"),
      ts: this.now(),
    };
    a.feed.unshift(entry);
    if (a.feed.length > MAX_FEED) a.feed.length = MAX_FEED;
    this.emit(SOCKET_EVENTS.arenaFeed, entry);
    return entry;
  }

  private scheduleAutoNext(a: ActiveArena): void {
    this.clearAutoNext();
    if (!this.autoNextEnabled) return;
    const delay = Math.max(0, Math.round(this.autoNextDelayMs()));
    a.autoNextAt = this.now() + delay;
    this.autoNextTimer = setTimeout(() => {
      this.autoNextTimer = null;
      const current = this.active;
      if (!current || current.status !== "finished") return;
      try {
        this.next();
      } catch {
        /* bỏ qua - admin có thể đã đặt lại */
      }
    }, delay);
    (this.autoNextTimer as { unref?: () => void }).unref?.();
  }

  private clearAutoNext(): void {
    if (this.autoNextTimer) clearTimeout(this.autoNextTimer);
    this.autoNextTimer = null;
    if (this.active) this.active.autoNextAt = null;
  }

  private randomPair(previousA: string, previousB: string): [string, string] {
    for (let attempt = 0; attempt < 16; attempt++) {
      const first = PROVINCES[Math.floor(Math.random() * PROVINCES.length)]!;
      const second = PROVINCES[Math.floor(Math.random() * PROVINCES.length)]!;
      if (first.id === second.id) continue;
      const samePair =
        (first.id === previousA && second.id === previousB) ||
        (first.id === previousB && second.id === previousA);
      if (!samePair) return [first.id, second.id];
    }
    return ["ha-noi", "ho-chi-minh"];
  }

  private requireActive(): ActiveArena {
    if (!this.active) throw new Error("Chưa có trận Arena nào.");
    return this.active;
  }

  private startTimer(): void {
    if (!this.enableTimer) return;
    this.startLoop();
  }

  private stopTimer(): void {
    this.stopLoop();
  }
}

// ---------------------------------------------------------------------------
// Singleton
// ---------------------------------------------------------------------------

export const arenaEngine = new ArenaEngine({
  persist: true,
  emit: (name, payload) => gameEvents.emitEvent(name, payload),
});
