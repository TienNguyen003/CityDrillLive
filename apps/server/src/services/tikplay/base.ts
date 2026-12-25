import { randomId } from "@vlg/shared";
import type {
  LivestreamEvent,
  TikplayCommonState,
  TikplayConfig,
  TikplayFeedEntry,
  TikplayFeedKind,
  TikplayFx,
  TikplayGameId,
  TikplayGameMeta,
  TikplayLeaderboardEntry,
  TikplayRoundInfo,
  TikplaySnapshot,
  TikplayStats,
  TikplayStatus,
  TikplayViewer,
} from "@vlg/shared";
import {
  colorForName,
  emptyStats,
  makeBot,
  toPublicViewer,
  viewerFromEvent,
  type FeedExtra,
  type ViewerRecord,
} from "./common.js";

const MAX_FEED = 80;
const MAX_FX = 90;

export interface TikplayActionContext {
  now: number;
  ruleId: string;
  giftName?: string;
  giftCount: number;
  diamonds: number;
  likeCount: number;
  comment?: string;
  points: number;
}

/**
 * Lớp cơ sở cho 5 game TIKPLAY ARCADE. Giữ vòng đời trận, người xem, feed,
 * hiệu ứng và thống kê chung; từng game chỉ cần mô phỏng và vẽ dữ liệu riêng.
 */
export abstract class TikplayGame {
  public readonly meta: TikplayGameMeta;
  public config: TikplayConfig;
  public status: TikplayStatus = "idle";
  public roundNumber = 1;
  public startedAt: number | null = null;
  public endedAt: number | null = null;
  public elapsed = 0;
  public winnerName: string | null = null;
  public winnerDetail: string | null = null;
  public phase = "lobby";
  public connection: "live" | "demo" | "reconnecting" = "demo";

  protected viewers = new Map<string, ViewerRecord>();
  protected feed: TikplayFeedEntry[] = [];
  protected fx: TikplayFx[] = [];
  protected stats: TikplayStats = emptyStats();
  protected roundDuration: number;
  protected endless = false;

  protected constructor(meta: TikplayGameMeta, config: TikplayConfig) {
    this.meta = meta;
    this.config = config;
    this.roundDuration = config.roundSeconds;
  }

  public get id(): TikplayGameId {
    return this.meta.id;
  }

  public get viewerCount(): number {
    return this.viewers.size;
  }

  public applyConfig(config: TikplayConfig): void {
    this.config = config;
    this.roundDuration = config.roundSeconds;
    this.onConfigChanged();
  }

  protected onConfigChanged(): void {
    /* mặc định không làm gì */
  }

  // -------------------------------------------------------------------------
  // Vòng đời
  // -------------------------------------------------------------------------

  public start(now: number): void {
    if (this.status === "running") return;
    if (this.status === "finished") this.roundNumber += 1;
    this.resetRound(now);
    this.status = "running";
    this.startedAt = now;
    this.phase = "playing";
  }

  public pause(): void {
    if (this.status === "running") this.status = "paused";
  }

  public resume(): void {
    if (this.status === "paused") this.status = "running";
  }

  public reset(now: number): void {
    this.resetRound(now);
  }

  public finishRound(now: number, winnerName?: string | null, winnerDetail?: string | null): void {
    if (this.status === "finished") return;
    this.status = "finished";
    this.endedAt = now;
    this.phase = "results";
    const fallback = this.leaderboard()[0] ?? null;
    this.winnerName = winnerName ?? fallback?.name ?? null;
    this.winnerDetail = winnerDetail ?? (fallback ? fallback.detail : null);
    this.onFinished(now);
    this.pushFeed("winner", "KẾT QUẢ", this.winnerName ? `${this.winnerName} chiến thắng! ${this.winnerDetail ?? ""}`.trim() : "Ván đấu kết thúc.");
  }

  protected onFinished(_now: number): void {
    /* mặc định không làm gì */
  }

  public maybeAutoNext(now: number): boolean {
    if (this.status !== "finished" || !this.config.autoStart || !this.endedAt) return false;
    if (now - this.endedAt < 8000) return false;
    this.start(now);
    return true;
  }

  public tick(dt: number, now: number): void {
    this.pruneFx(now);
    if (this.status !== "running") return;
    this.elapsed += dt;
    this.step(dt, now);
    if (this.status === "running" && !this.endless && this.roundDuration > 0 && this.elapsed >= this.roundDuration) {
      this.finishRound(now);
    }
  }

  protected resetRound(now: number): void {
    this.status = "idle";
    this.elapsed = 0;
    this.startedAt = null;
    this.endedAt = null;
    this.winnerName = null;
    this.winnerDetail = null;
    this.phase = "lobby";
    this.onReset(now);
  }

  protected abstract step(dt: number, now: number): void;
  protected abstract onReset(now: number): void;

  // -------------------------------------------------------------------------
  // Người xem
  // -------------------------------------------------------------------------

  public touchViewer(event: Pick<LivestreamEvent, "viewerId" | "viewerName" | "avatar">): ViewerRecord {
    const existing = this.viewers.get(event.viewerId);
    if (existing) {
      existing.name = event.viewerName;
      if (event.avatar) existing.avatar = event.avatar;
      return existing;
    }
    const record = viewerFromEvent({
      id: event.viewerId,
      provider: "bridge",
      type: "comment",
      viewerId: event.viewerId,
      viewerName: event.viewerName,
      avatar: event.avatar,
      ts: Date.now(),
    });
    this.viewers.set(record.id, record);
    return record;
  }

  public getViewer(id: string): ViewerRecord | undefined {
    return this.viewers.get(id);
  }

  public registerBot(name: string): ViewerRecord {
    const candidate = makeBot(name);
    const existing = this.viewers.get(candidate.id);
    if (existing) return existing;
    this.viewers.set(candidate.id, candidate);
    return candidate;
  }

  protected removeViewer(id: string): void {
    this.viewers.delete(id);
  }

  public listViewers(limit = 60): TikplayViewer[] {
    return [...this.viewers.values()]
      .sort((a, b) => b.points - a.points || b.joinedAt - a.joinedAt)
      .slice(0, limit)
      .map(toPublicViewer);
  }

  public noteEvent(event: LivestreamEvent): void {
    this.stats.events += 1;
    if (event.type === "gift") {
      this.stats.gifts += event.giftCount ?? 1;
      this.stats.giftValue += (event.diamondCount ?? 0) * (event.giftCount ?? 1);
    } else if (event.type === "comment") this.stats.comments += 1;
    else if (event.type === "like") this.stats.likes += event.likeCount ?? 1;
    else if (event.type === "follow") this.stats.follows += 1;
    else if (event.type === "share") this.stats.shares += 1;
  }

  // -------------------------------------------------------------------------
  // Hành động
  // -------------------------------------------------------------------------

  public performAction(viewer: ViewerRecord, action: string, ctx: TikplayActionContext): void {
    viewer.points += Math.max(0, ctx.points);
    this.stats.actions += 1;
    this.applyAction(viewer, action, ctx);
  }

  public abstract applyAction(viewer: ViewerRecord, action: string, ctx: TikplayActionContext): void;

  // -------------------------------------------------------------------------
  // Feed / hiệu ứng / snapshot
  // -------------------------------------------------------------------------

  protected pushFeed(
    kind: TikplayFeedKind,
    viewerName: string,
    text: string,
    extra: FeedExtra = {},
  ): TikplayFeedEntry {
    const entry: TikplayFeedEntry = {
      id: randomId("feed"),
      ts: Date.now(),
      kind,
      viewerName,
      text,
      ...extra,
    };
    this.feed.unshift(entry);
    if (this.feed.length > MAX_FEED) this.feed.pop();
    return entry;
  }

  public logSystem(text: string): void {
    this.pushFeed("system", "HỆ THỐNG", text);
  }

  protected pushFx(
    kind: string,
    x: number,
    y: number,
    color: string,
    now: number,
    ttl = 1200,
    label?: string,
  ): void {
    this.fx.push({ id: randomId("fx"), kind, x, y, color, label, bornAt: now, ttl });
    if (this.fx.length > MAX_FX) this.fx.shift();
  }

  private pruneFx(now: number): void {
    if (this.fx.length === 0) return;
    this.fx = this.fx.filter((effect) => now - effect.bornAt < effect.ttl);
  }

  public roundInfo(): TikplayRoundInfo {
    return {
      number: this.roundNumber,
      status: this.status,
      elapsedSec: Math.floor(this.elapsed),
      remainingSec: this.endless ? 0 : Math.max(0, Math.ceil(this.roundDuration - this.elapsed)),
      phase: this.phase,
      winnerName: this.winnerName,
      winnerDetail: this.winnerDetail,
    };
  }

  protected commonState(now: number): TikplayCommonState {
    return {
      game: this.id,
      status: this.status,
      round: this.roundInfo(),
      config: this.config,
      viewers: this.listViewers(),
      leaderboard: this.leaderboard(),
      feed: this.feed.slice(0, 40),
      fx: this.fx,
      stats: { ...this.stats, viewers: [...this.viewers.values()].filter((viewer) => !viewer.isBot).length },
      connection: this.connection,
      serverTime: now,
    };
  }

  public abstract snapshot(now: number): TikplaySnapshot;
  protected abstract leaderboard(): TikplayLeaderboardEntry[];
  public abstract entityCount(): number;

  public setConnection(connection: "live" | "demo" | "reconnecting"): void {
    this.connection = connection;
  }

  /** Dùng cho test/route: gửi sự kiện vào feed như một hành động. */
  public announceAction(viewerName: string, text: string, action?: string): void {
    this.pushFeed("action", viewerName, text, { action, color: colorForName(viewerName) });
  }
}
