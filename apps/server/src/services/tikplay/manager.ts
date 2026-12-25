import {
  DEFAULT_TIKPLAY_CONFIGS,
  TIKPLAY_ACTIONS,
  TIKPLAY_EVENTS,
  TIKPLAY_GAME_IDS,
  normalizeMatchText,
} from "@vlg/shared";
import type {
  LivestreamEvent,
  TikplayConfig,
  TikplayDashboard,
  TikplayEventMessage,
  TikplayGameId,
  TikplayGameSummary,
  TikplayRule,
  TikplayShovelInput,
  TikplaySnapshot,
  TikplayStatus,
} from "@vlg/shared";
import { gameEvents } from "../../lib/events.js";
import type { TikplayGame } from "./base.js";
import type { TikplayActionContext } from "./base.js";
import { checkSpam, consumeSpam, shortId } from "./common.js";
import { TankClashGame } from "./games/tankClash.js";
import { BloxRacersGame } from "./games/bloxRacers.js";
import { BattlePetRoyaleGame } from "./games/battlePetRoyale.js";
import { MarbleRushGame } from "./games/marbleRush.js";
import { ShoveTheSnowGame } from "./games/shoveTheSnow.js";
import { tikplayStore } from "./store.js";

const TICK_MS = 40;
const EMIT_EVERY = 3;

/**
 * Điều phối 5 game TIKPLAY ARCADE chạy song song như các game khác của nền
 * tảng: mọi sự kiện livestream đi vào cả 5 engine, mỗi engine tự khớp bảng
 * luật riêng và phát snapshot trên kênh Socket.IO riêng của mình.
 */
export class TikplayManager {
  private games: Record<TikplayGameId, TikplayGame>;
  private loop: ReturnType<typeof setInterval> | null = null;
  private lastStep = 0;
  private ticks = 0;
  private started = false;

  public constructor() {
    this.games = {
      "tank-clash": new TankClashGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["tank-clash"])),
      "blox-racers": new BloxRacersGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["blox-racers"])),
      "battle-pet-royale": new BattlePetRoyaleGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["battle-pet-royale"])),
      "marble-rush": new MarbleRushGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["marble-rush"])),
      "shove-the-snow": new ShoveTheSnowGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["shove-the-snow"])),
    };
  }

  public start(): void {
    if (this.started) return;
    this.started = true;
    const document = tikplayStore.load();
    const now = Date.now();
    for (const gameId of TIKPLAY_GAME_IDS) {
      const game = this.games[gameId];
      game.applyConfig(document.configs[gameId]);
      if (game.config.autoStart) game.start(now);
    }
    this.lastStep = now;
    this.loop = setInterval(() => this.tick(), TICK_MS);
    this.loop.unref?.();
    this.emitAllStates();
    this.emitDashboard();
    console.info("[tikplay] TIKPLAY ARCADE: 5 game đang chạy song song.");
  }

  public stop(): void {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
    this.started = false;
  }

  public getGame(gameId: TikplayGameId): TikplayGame {
    return this.games[gameId];
  }

  private tick(): void {
    const now = Date.now();
    const dt = Math.min(0.25, Math.max(0, (now - this.lastStep) / 1000));
    this.lastStep = now;
    for (const gameId of TIKPLAY_GAME_IDS) {
      const game = this.games[gameId];
      try {
        game.tick(dt, now);
        game.maybeAutoNext(now);
      } catch (error) {
        console.error(`[tikplay] Lỗi tick ${gameId}`, error);
      }
    }
    this.ticks += 1;
    if (this.ticks % EMIT_EVERY === 0) this.emitAllStates();
    if (this.ticks % 25 === 0) this.emitDashboard();
  }

  private emitState(gameId: TikplayGameId): void {
    if (!this.started) return;
    gameEvents.emitEvent(TIKPLAY_EVENTS.state(gameId), this.games[gameId].snapshot(Date.now()));
  }

  private emitAllStates(): void {
    for (const gameId of TIKPLAY_GAME_IDS) this.emitState(gameId);
  }

  private emitDashboard(): void {
    if (!this.started) return;
    gameEvents.emitEvent(TIKPLAY_EVENTS.dashboard, this.dashboard());
  }

  // -------------------------------------------------------------------------
  // Điều khiển từng game
  // -------------------------------------------------------------------------

  public startGame(gameId: TikplayGameId): TikplayStatus {
    const game = this.games[gameId];
    game.start(Date.now());
    this.emitState(gameId);
    this.emitDashboard();
    return game.status;
  }

  public pauseGame(gameId: TikplayGameId): TikplayStatus {
    const game = this.games[gameId];
    game.pause();
    this.emitState(gameId);
    this.emitDashboard();
    return game.status;
  }

  public resumeGame(gameId: TikplayGameId): TikplayStatus {
    const game = this.games[gameId];
    game.resume();
    this.emitState(gameId);
    this.emitDashboard();
    return game.status;
  }

  public stopGame(gameId: TikplayGameId): TikplayStatus {
    const game = this.games[gameId];
    if (game.status === "running" || game.status === "paused") game.finishRound(Date.now());
    this.emitState(gameId);
    this.emitDashboard();
    return game.status;
  }

  public resetGame(gameId: TikplayGameId): TikplayStatus {
    const game = this.games[gameId];
    game.reset(Date.now());
    this.emitState(gameId);
    this.emitDashboard();
    return game.status;
  }

  public updateConfig(
    gameId: TikplayGameId,
    patch: Partial<Omit<TikplayConfig, "effects" | "spam">> & {
      effects?: Partial<TikplayConfig["effects"]>;
      spam?: Partial<TikplayConfig["spam"]>;
    },
  ): TikplayConfig {
    const current = tikplayStore.config(gameId);
    const next: TikplayConfig = {
      ...current,
      ...patch,
      game: gameId,
      effects: { ...current.effects, ...(patch.effects ?? {}) },
      spam: { ...current.spam, ...(patch.spam ?? {}) },
      options: { ...current.options, ...(patch.options ?? {}) },
      rules: patch.rules ?? current.rules,
    };
    tikplayStore.saveConfig(gameId, next);
    this.games[gameId].applyConfig(next);
    this.emitState(gameId);
    this.emitDashboard();
    return next;
  }

  public saveRules(gameId: TikplayGameId, rules: TikplayRule[]): TikplayConfig {
    return this.updateConfig(gameId, { rules });
  }

  public resetConfig(gameId: TikplayGameId): TikplayConfig {
    const next = structuredClone(DEFAULT_TIKPLAY_CONFIGS[gameId]);
    tikplayStore.saveConfig(gameId, next);
    this.games[gameId].applyConfig(next);
    this.emitState(gameId);
    this.emitDashboard();
    return next;
  }

  // -------------------------------------------------------------------------
  // Nạp sự kiện livestream - fan-out tới cả 5 game
  // -------------------------------------------------------------------------

  private matchRule(config: TikplayConfig, event: LivestreamEvent): TikplayRule | null {
    const rules = config.rules.filter((entry) => entry.enabled && entry.trigger === event.type);
    const giftHaystack = normalizeMatchText(`${event.giftId ?? ""} ${event.giftName ?? ""}`);
    const comment = normalizeMatchText(event.comment ?? "");

    if (event.type === "gift") {
      let best: TikplayRule | null = null;
      let bestLength = -1;
      for (const rule of rules) {
        const match = normalizeMatchText(rule.match);
        if (!match) {
          if (!best) best = rule;
          continue;
        }
        for (const part of match.split(",").map((value) => value.trim()).filter(Boolean)) {
          if (giftHaystack.includes(part) && part.length > bestLength) {
            best = rule;
            bestLength = part.length;
          }
        }
      }
      return best;
    }

    for (const rule of rules) {
      const match = normalizeMatchText(rule.match);
      if (event.type === "comment") {
        if (!match || comment.includes(match)) return rule;
      } else {
        return rule;
      }
    }
    return null;
  }

  private actionLabel(gameId: TikplayGameId, actionId: string): string {
    return TIKPLAY_ACTIONS[gameId].find((action) => action.id === actionId)?.label ?? actionId;
  }

  public ingest(event: LivestreamEvent): void {
    for (const gameId of TIKPLAY_GAME_IDS) this.ingestInto(gameId, event);
  }

  private ingestInto(gameId: TikplayGameId, event: LivestreamEvent): void {
    const game = this.games[gameId];
    game.setConnection(event.provider === "bridge" || event.provider === "tiktok" ? "live" : "demo");
    game.noteEvent(event);
    const viewer = game.touchViewer(event);
    const now = event.ts || Date.now();
    const rule = this.matchRule(game.config, event);

    const baseCtx: TikplayActionContext = {
      now,
      ruleId: rule?.id ?? "fallback",
      giftName: event.giftName,
      giftCount: event.giftCount ?? 1,
      diamonds: event.diamondCount ?? 0,
      likeCount: event.likeCount ?? 1,
      comment: event.comment,
      points: 1,
    };

    if (!rule) {
      // Quà chưa mapping vẫn cho người xem vào sân để không bị "mất hút".
      if (event.type === "gift") game.performAction(viewer, "join", baseCtx);
      return;
    }

    const spam = checkSpam(viewer, game.config.spam, rule.id, event.type === "gift", now);
    if (!spam.ok) {
      this.logEvent({ game: gameId, kind: "ignored", message: `${viewer.name} bị chặn: ${spam.reason}`, viewerName: viewer.name, ts: now });
      return;
    }
    consumeSpam(viewer, rule.id, rule.cooldownSec, now);

    const multiplier = event.type === "like" ? Math.min(10, event.likeCount ?? 1) : event.type === "gift" ? Math.max(1, event.giftCount ?? 1) : 1;
    game.performAction(viewer, rule.action, { ...baseCtx, points: Math.max(1, rule.points) * multiplier });

    const label = this.actionLabel(gameId, rule.action);
    if (rule.action !== "join") {
      game.announceAction(viewer.name, `kích hoạt ${label}${event.giftName ? ` · ${event.giftName}` : ""}`, rule.action);
    }
    this.logEvent({
      game: gameId,
      kind: "action",
      message: `${viewer.name} → ${label}`,
      viewerName: viewer.name,
      action: rule.action,
      ts: now,
    });
  }

  private logEvent(message: TikplayEventMessage): void {
    gameEvents.emitEvent(TIKPLAY_EVENTS.event(message.game), message);
    try {
      tikplayStore.logEvent(message);
    } catch {
      /* nhật ký là tuỳ chọn - không được làm hỏng gameplay */
    }
  }

  /** Công cụ test trong admin: chỉ tác động game đang mở, không cần kết nối live. */
  public simulate(
    gameId: TikplayGameId,
    input: {
      type: LivestreamEvent["type"];
      viewerName: string;
      giftName?: string;
      comment?: string;
      likeCount?: number;
    },
  ): LivestreamEvent {
    const viewerId = `sim_${normalizeMatchText(input.viewerName).replace(/\s+/g, "_") || "guest"}`;
    const event: LivestreamEvent = {
      id: shortId("sim"),
      provider: "demo",
      type: input.type,
      viewerId,
      viewerName: input.viewerName,
      giftId: input.giftName,
      giftName: input.giftName,
      giftCount: input.type === "gift" ? 1 : undefined,
      diamondCount: input.type === "gift" ? 1 : undefined,
      likeCount: input.type === "like" ? input.likeCount ?? 5 : undefined,
      comment: input.comment,
      ts: Date.now(),
    };
    this.ingestInto(gameId, event);
    this.emitState(gameId);
    return event;
  }

  public handleShovelInput(raw: unknown, username: string): boolean {
    if (!raw || typeof raw !== "object") return false;
    const record = raw as Record<string, unknown>;
    const x = Number(record.x);
    const y = Number(record.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const input: TikplayShovelInput = {
      x,
      y,
      active: record.active === true,
      punch: record.punch === true,
    };
    const game = this.games["shove-the-snow"];
    if (game instanceof ShoveTheSnowGame) game.setShovelInput(input, username, Date.now());
    this.emitState("shove-the-snow");
    return true;
  }

  // -------------------------------------------------------------------------
  // Tổng quan
  // -------------------------------------------------------------------------

  public snapshotOf(gameId: TikplayGameId): TikplaySnapshot {
    return this.games[gameId].snapshot(Date.now());
  }

  public summaries(): TikplayGameSummary[] {
    const now = Date.now();
    return TIKPLAY_GAME_IDS.map((gameId) => {
      const game = this.games[gameId];
      const snapshot = game.snapshot(now);
      return {
        id: gameId,
        name: game.meta.name,
        status: game.status,
        round: game.roundNumber,
        viewers: game.viewerCount,
        entities: game.entityCount(),
        leader: snapshot.leaderboard[0]?.name ?? null,
        sourceUrl: game.meta.sourceUrl,
      };
    });
  }

  public dashboard(): TikplayDashboard {
    const connection: TikplayDashboard["connection"] = TIKPLAY_GAME_IDS.some((id) => this.games[id].connection === "live")
      ? "live"
      : TIKPLAY_GAME_IDS.some((id) => this.games[id].connection === "reconnecting")
        ? "reconnecting"
        : "demo";
    return { games: this.summaries(), connection, serverTime: Date.now() };
  }
}

export const tikplayManager = new TikplayManager();
