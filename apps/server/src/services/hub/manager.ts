import {
  MAX_CONCURRENT_EFFECTS,
  SOCKET_EVENTS,
} from "@vlg/shared";
import type {
  BattleMapId,
  BattleSubMode,
  EffectsConfig,
  GameMode,
  GameSnapshot,
  GiftConfigRule,
  HubSystemStatus,
  NotificationBanner,
  TikTokEvent,
  TikTokManagerStats,
  UIVisibilityConfig,
  VisualEffectEvent,
} from "@vlg/shared";
import { gameEvents } from "../../lib/events.js";
import {
  getEffectsConfig,
  getGiftRules,
  getUIVisibilityConfig,
  initHubData,
  saveEffectsConfig,
  saveUIVisibilityConfig,
} from "./store.js";
import { ViewerBattleEngine } from "./battle/ViewerBattleEngine.js";
import { ZombieGameEngine } from "./zombie/ZombieGameEngine.js";

const MAX_RECENT_LOGS = 50;

/**
 * Trung tâm điều phối Game Hub (Zombie Survival + Viewer Battle).
 * Nhận sự kiện từ pipeline livestream chung của nền tảng, chạy vòng lặp game
 * có thẩm quyền và phát snapshot qua gameEvents (Socket.IO chỉ để đọc).
 */
export class HubManager {
  public activeMode: GameMode = "zombie-survival";
  public gameSpeed = 1;
  public readonly zombieEngine = new ZombieGameEngine();
  public readonly battleEngine = new ViewerBattleEngine();

  private startedAt = Date.now();
  private effectsConfig: EffectsConfig;
  private uiVisibility: UIVisibilityConfig;
  private effectWindowCount = 0;
  private lastEffectReset = Date.now();
  private fps = 20;
  private lastTickAt = Date.now();
  private loop: ReturnType<typeof setInterval> | null = null;

  private source = { connected: false, testMode: false, liveUsername: "" };
  private seenViewers = new Set<string>();
  private totalFollows = 0;
  private totalLikes = 0;
  private totalGifts = 0;
  private totalEvents = 0;
  private recentLogs: TikTokManagerStats["recentLogs"] = [];

  constructor() {
    initHubData();
    this.effectsConfig = getEffectsConfig();
    this.uiVisibility = getUIVisibilityConfig();
  }

  public startLoop(): void {
    if (this.loop) return;
    this.loop = setInterval(() => this.tick(), 50);
    this.loop.unref?.();
    const statusLoop = setInterval(() => this.broadcastSystemStatus(), 1000);
    statusLoop.unref?.();
  }

  public stopLoop(): void {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }

  private tick(): void {
    const now = Date.now();
    const rawDt = now - this.lastTickAt;
    this.lastTickAt = now;
    this.fps = rawDt > 0 ? Math.min(60, Math.round(1000 / rawDt)) : 20;

    if (now - this.lastEffectReset > 1000) {
      this.effectWindowCount = 0;
      this.lastEffectReset = now;
    }

    const dtMs = Math.min(100, rawDt) * this.gameSpeed;

    const emitEffect = (fx: VisualEffectEvent) => {
      if (this.effectWindowCount >= MAX_CONCURRENT_EFFECTS) return;
      this.effectWindowCount += 1;
      gameEvents.emitEvent(SOCKET_EVENTS.hubEffect, fx);
    };

    const emitBanner = (banner: NotificationBanner) => {
      gameEvents.emitEvent(SOCKET_EVENTS.hubBanner, banner);
    };

    const emitBattleEvent = (eventName: string, payload: unknown) => {
      gameEvents.emitEvent(SOCKET_EVENTS.hubBattleEvent, { eventName, payload });
    };

    if (this.activeMode === "zombie-survival") {
      this.zombieEngine.tick(dtMs, emitEffect, emitBanner);
    } else {
      this.battleEngine.tick(dtMs, emitEffect, emitBanner, emitBattleEvent);
    }

    gameEvents.emitEvent(SOCKET_EVENTS.hubSnapshot, this.getSnapshot());
  }

  public getSnapshot(): GameSnapshot {
    return this.activeMode === "zombie-survival"
      ? this.zombieEngine.getSnapshot()
      : this.battleEngine.getSnapshot();
  }

  public updateSource(partial: Partial<{ connected: boolean; testMode: boolean; liveUsername: string }>): void {
    this.source = { ...this.source, ...partial };
  }

  public getSystemStatus(): HubSystemStatus {
    const gameStatus =
      this.activeMode === "zombie-survival" ? this.zombieEngine.status : this.battleEngine.status;

    return {
      activeMode: this.activeMode,
      gameStatus,
      gameSpeed: this.gameSpeed,
      fps: this.fps,
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      tiktok: {
        connected: this.source.connected,
        testMode: this.source.testMode,
        liveUsername: this.source.liveUsername,
        totalViewers: this.seenViewers.size,
        totalFollows: this.totalFollows,
        totalLikes: this.totalLikes,
        totalGifts: this.totalGifts,
        totalEvents: this.totalEvents,
        recentLogs: this.recentLogs,
      },
      effects: this.effectsConfig,
      uiVisibility: this.uiVisibility,
    };
  }

  public broadcastSystemStatus(): void {
    gameEvents.emitEvent(SOCKET_EVENTS.hubStatus, this.getSystemStatus());
  }

  public startGame(mode: GameMode, subMode?: BattleSubMode): void {
    this.activeMode = mode;
    if (mode === "zombie-survival") {
      this.battleEngine.pause();
      this.zombieEngine.start();
    } else {
      this.zombieEngine.pause();
      this.battleEngine.start(subMode ?? this.battleEngine.subMode);
    }
    this.broadcastSystemStatus();
    gameEvents.emitEvent(SOCKET_EVENTS.hubSnapshot, this.getSnapshot());
  }

  public pauseGame(): void {
    if (this.activeMode === "zombie-survival") this.zombieEngine.pause();
    else this.battleEngine.pause();
    this.broadcastSystemStatus();
  }

  public resumeGame(): void {
    if (this.activeMode === "zombie-survival") this.zombieEngine.resume();
    else this.battleEngine.resume();
    this.broadcastSystemStatus();
  }

  public resetGame(): void {
    if (this.activeMode === "zombie-survival") this.zombieEngine.reset();
    else this.battleEngine.reset();
    this.broadcastSystemStatus();
    gameEvents.emitEvent(SOCKET_EVENTS.hubSnapshot, this.getSnapshot());
  }

  public switchMode(mode: GameMode): void {
    this.activeMode = mode;
    this.broadcastSystemStatus();
    gameEvents.emitEvent(SOCKET_EVENTS.hubSnapshot, this.getSnapshot());
  }

  public setGameSpeed(speed: number): void {
    this.gameSpeed = Math.max(0.5, Math.min(3, speed));
    this.broadcastSystemStatus();
  }

  public updateEffectsConfig(config: Partial<EffectsConfig>): EffectsConfig {
    this.effectsConfig = { ...this.effectsConfig, ...config };
    saveEffectsConfig(this.effectsConfig);
    this.broadcastSystemStatus();
    return this.effectsConfig;
  }

  public updateUIVisibility(config: Partial<UIVisibilityConfig>): UIVisibilityConfig {
    this.uiVisibility = { ...this.uiVisibility, ...config };
    saveUIVisibilityConfig(this.uiVisibility);
    this.broadcastSystemStatus();
    return this.uiVisibility;
  }

  public setMap(mapId: BattleMapId): void {
    this.battleEngine.setMap(mapId);
    gameEvents.emitEvent(SOCKET_EVENTS.hubSnapshot, this.getSnapshot());
  }

  /** Nhận sự kiện đã chuẩn hoá từ pipeline livestream chung và định tuyến vào game. */
  public ingest(event: TikTokEvent): void {
    this.seenViewers.add(event.userId);
    this.totalEvents += 1;
    if (event.type === "follow") this.totalFollows += 1;
    if (event.type === "like") this.totalLikes += event.likeCount ?? 1;
    if (event.type === "gift" || event.type === "gift-combo") this.totalGifts += event.giftCount ?? 1;

    const detail =
      event.type === "gift" || event.type === "gift-combo"
        ? `${event.giftName ?? "Gift"} x${event.giftCount ?? 1}`
        : event.type === "comment"
          ? event.comment ?? ""
          : event.type;

    this.recentLogs.unshift({
      id: event.id,
      type: event.type,
      username: event.username,
      detail,
      timestamp: event.timestamp,
    });
    if (this.recentLogs.length > MAX_RECENT_LOGS) this.recentLogs.length = MAX_RECENT_LOGS;

    const rules = getGiftRules().filter((r) => r.enabled);
    const matched = this.matchRule(event, rules);
    if (!matched) return;

    const emitEffect = (fx: VisualEffectEvent) => {
      if (this.effectWindowCount >= MAX_CONCURRENT_EFFECTS) return;
      this.effectWindowCount += 1;
      gameEvents.emitEvent(SOCKET_EVENTS.hubEffect, fx);
    };

    const emitBanner = (banner: NotificationBanner) => {
      gameEvents.emitEvent(SOCKET_EVENTS.hubBanner, banner);
    };

    if (this.activeMode === "zombie-survival") {
      this.zombieEngine.applyAction(event, matched.action, matched.power, emitEffect, emitBanner);
    } else {
      this.battleEngine.applyAction(event, matched.action, matched.power, emitEffect, emitBanner);
    }
    gameEvents.emitEvent(SOCKET_EVENTS.hubSnapshot, this.getSnapshot());
  }

  /** Sự kiện test không đi qua DB nhưng đi đúng engine như sự kiện thật. */
  public emitTestEvent(event: TikTokEvent): void {
    this.ingest(event);
  }

  private matchRule(event: TikTokEvent, rules: GiftConfigRule[]): GiftConfigRule | undefined {
    const eventType = event.type === "gift-combo" ? "gift" : event.type;
    const candidates = rules.filter((r) => r.eventType === eventType || r.eventType === event.type);

    if (event.type === "comment" && event.comment) {
      const upper = event.comment.trim().toUpperCase();
      const exact = candidates.find((r) => r.matchKey !== "*" && upper.includes(r.matchKey.toUpperCase()));
      if (exact) return exact;
    }

    if ((event.type === "gift" || event.type === "gift-combo") && (event.giftName || event.giftId)) {
      const byId = candidates.find((r) => r.matchKey === event.giftId);
      if (byId) return byId;
      const byName = candidates.find(
        (r) => r.matchKey.toLowerCase() === (event.giftName ?? "").toLowerCase(),
      );
      if (byName) return byName;
    }

    return candidates.find((r) => r.matchKey === "*");
  }
}

export const hubManager = new HubManager();
