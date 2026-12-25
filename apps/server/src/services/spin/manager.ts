import { SOCKET_EVENTS } from "@vlg/shared";
import type { LivestreamEvent } from "@vlg/shared";
import { gameEvents } from "../../lib/events.js";
import { GameConfig } from "./config.js";
import { SpinEngine } from "./engine.js";
import { createPhysics } from "./physics/index.js";
import { spinStore } from "./store.js";

/** Quản lý vòng đời engine Spin Clash và cầu nối sự kiện livestream dùng chung. */
class SpinManager {
  public engine: SpinEngine | null = null;
  private loop: ReturnType<typeof setInterval> | null = null;
  private lastStep = 0;
  private starting: Promise<void> | null = null;

  public async start(): Promise<void> {
    if (this.engine || this.starting) return this.starting ?? undefined;
    this.starting = this.doStart();
    try {
      await this.starting;
    } finally {
      this.starting = null;
    }
  }

  private async doStart(): Promise<void> {
    spinStore.ensureSeed();
    const config = new GameConfig(spinStore.load());
    const physics = await createPhysics(config.arena as unknown as Record<string, unknown>);
    const engine = await SpinEngine.create(spinStore, physics, (message) => {
      if (message.type === "state") {
        gameEvents.emitEvent(SOCKET_EVENTS.spinState, message);
      } else {
        gameEvents.emitEvent(SOCKET_EVENTS.spinEvent, message);
      }
    });
    engine.markRunning(true);
    this.engine = engine;
    this.lastStep = performance.now() / 1000;
    this.loop = setInterval(() => {
      const now = performance.now() / 1000;
      const dt = now - this.lastStep;
      this.lastStep = now;
      try {
        engine.step(dt, now);
      } catch (error) {
        console.error("[spin] Game tick failed", error);
      }
    }, 1000 / 30);
    this.loop.unref?.();
    console.info(`[spin] Spin Clash đang chạy với vật lý "${physics.name}".`);
  }

  public stop(): void {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
    if (this.engine) {
      this.engine.markRunning(false);
      this.engine.physics.shutdown();
      this.engine = null;
    }
  }

  public reloadConfig(): void {
    this.engine?.reloadConfig();
  }

  public status(): Record<string, unknown> {
    if (!this.engine) return { running: false, physics: "none" };
    return {
      running: this.engine.isRunning,
      paused: this.engine.isPaused(),
      physics: this.engine.physics.name,
      round: this.engine.round.toPublic(performance.now() / 1000),
      tops: this.engine.tops.size,
    };
  }

  /** Nhận sự kiện từ pipeline livestream chung (quà, follow, like, share). */
  public ingest(event: LivestreamEvent): void {
    const engine = this.engine;
    if (!engine) return;
    if (event.type === "gift") {
      engine.handleGift(
        event.viewerName,
        event.giftName ?? event.giftId ?? "Gift",
        event.giftCount ?? 1,
        event.diamondCount ?? null,
      );
    } else if (event.type === "follow" || event.type === "like" || event.type === "share") {
      engine.handleSocial(event.type, event.viewerName, event.likeCount ?? 1);
    }
  }
}

export const spinManager = new SpinManager();
