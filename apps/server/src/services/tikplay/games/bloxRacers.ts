import { BLOX_TRACKS, TIKPLAY_GAMES } from "@vlg/shared";
import type { BloxProjectileView, BloxRacersData, BloxRacersSnapshot, TikplayConfig, TikplayLeaderboardEntry } from "@vlg/shared";
import { TikplayGame, type TikplayActionContext } from "../base.js";
import { BOT_NAMES, clamp, rand, randInt, shortId, type ViewerRecord } from "../common.js";

const FINISH = 1;

interface Car {
  id: string;
  ownerId: string;
  name: string;
  avatar: string | null;
  color: string;
  progress: number;
  baseSpeed: number;
  stunUntil: number;
  shieldUntil: number;
  giantUntil: number;
  giantStage: number;
  jetpackUntil: number;
  phoenixUntil: number;
  turboUntil: number;
  finishedAt: number | null;
  wins: number;
  style: number;
  isBot: boolean;
  jitter: number;
}

interface Projectile {
  id: string;
  kind: "rocket" | "laser" | "ufo" | "emp";
  fromProgress: number;
  toProgress: number;
  bornAt: number;
  until: number;
}

export class BloxRacersGame extends TikplayGame {
  private cars: Car[] = [];
  private projectiles: Projectile[] = [];
  private trackIndex = 0;
  private lastWinnerId: string | null = null;

  public constructor(config: TikplayConfig) {
    super(TIKPLAY_GAMES["blox-racers"], config);
  }

  protected onReset(_now: number): void {
    // Người thắng ở lại: giữ xe vừa thắng, những xe khác bắt đầu lại.
    const winner = this.lastWinnerId ? this.cars.find((car) => car.id === this.lastWinnerId) : undefined;
    const keepWinner = winner && !winner.isBot ? winner : undefined;
    this.cars = [];
    this.projectiles = [];
    this.trackIndex = ((this.roundNumber - 1) % BLOX_TRACKS.length) as 0 | 1 | 2 | 3 | 4;
    if (keepWinner) {
      keepWinner.progress = 0;
      keepWinner.stunUntil = 0;
      keepWinner.shieldUntil = 0;
      keepWinner.giantUntil = 0;
      keepWinner.giantStage = 0;
      keepWinner.jetpackUntil = 0;
      keepWinner.phoenixUntil = 0;
      keepWinner.turboUntil = 0;
      keepWinner.finishedAt = null;
      this.cars.push(keepWinner);
    }
  }

  public entityCount(): number {
    return this.cars.length;
  }

  private findCar(ownerId: string): Car | undefined {
    return this.cars.find((car) => car.ownerId === ownerId);
  }

  private spawnCar(viewer: ViewerRecord, bot: boolean): Car {
    const car: Car = {
      id: shortId("car"),
      ownerId: viewer.id,
      name: viewer.name,
      avatar: viewer.avatar,
      color: viewer.color,
      progress: 0,
      baseSpeed: rand(0.03, 0.034) * (bot ? 0.97 : 1),
      stunUntil: 0,
      shieldUntil: 0,
      giantUntil: 0,
      giantStage: 0,
      jetpackUntil: 0,
      phoenixUntil: 0,
      turboUntil: 0,
      finishedAt: null,
      wins: 0,
      style: randInt(0, 4),
      isBot: bot,
      jitter: rand(0, Math.PI * 2),
    };
    this.cars.push(car);
    return car;
  }

  private evictBot(): boolean {
    const bot = this.cars.find((car) => car.isBot);
    if (!bot) return false;
    this.cars = this.cars.filter((car) => car.id !== bot.id);
    this.removeViewer(bot.ownerId);
    return true;
  }

  private joinViewer(viewer: ViewerRecord, _now: number): Car | null {
    const existing = this.findCar(viewer.id);
    if (existing) return existing;
    if (this.cars.length >= this.config.maxEntities && !this.evictBot()) {
      this.pushFeed("system", viewer.name, "Đường đua đã đủ xe - sẽ vào chặng sau.", { color: viewer.color });
      return null;
    }
    this.pushFeed("join", viewer.name, "đã vào vạch xuất phát!", { color: viewer.color });
    return this.spawnCar(viewer, false);
  }

  private ensureBots(): void {
    const target = Math.min(this.config.bots, this.config.maxEntities);
    let guard = 0;
    while (this.cars.length < target && guard < 20) {
      guard++;
      const used = new Set(this.cars.map((car) => car.name));
      const name = BOT_NAMES.find((candidate) => !used.has(candidate)) ?? `Racer ${guard}`;
      const bot = this.registerBot(name);
      this.spawnCar(bot, true);
    }
  }

  private ranked(): Car[] {
    return [...this.cars].sort((a, b) => {
      if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
      if (a.finishedAt) return -1;
      if (b.finishedAt) return 1;
      return b.progress - a.progress;
    });
  }

  private leader(): Car | undefined {
    return this.ranked()[0];
  }

  // -------------------------------------------------------------------------
  // Hành động
  // -------------------------------------------------------------------------

  public applyAction(viewer: ViewerRecord, action: string, ctx: TikplayActionContext): void {
    const now = ctx.now;
    if (action === "join") {
      this.joinViewer(viewer, now);
      return;
    }
    const car = this.joinViewer(viewer, now);
    if (!car) return;
    const leader = this.leader();

    switch (action) {
      case "turbo": {
        car.turboUntil = Math.max(car.turboUntil, now) + 3000;
        this.pushFx("turbo", car.progress, 0, car.color, now, 900, "TURBO");
        break;
      }
      case "shield": {
        car.shieldUntil = now + 12_000;
        this.pushFx("shield", car.progress, 0, "#38bdf8", now, 1000, "KHIÊN");
        break;
      }
      case "giant": {
        car.giantStage = Math.min(3, car.giantStage + 1);
        car.giantUntil = now + 10_000;
        this.pushFx("giant", car.progress, 0, "#fbbf24", now, 1000, `KHỔNG LỒ ${car.giantStage}`);
        break;
      }
      case "teleport": {
        const target = leader ? Math.max(car.progress, leader.progress - 0.06) : car.progress + 0.12;
        car.progress = clamp(target, 0, FINISH - 0.001);
        this.pushFx("portal", car.progress, 0, "#a855f7", now, 1000, "DỊCH CHUYỂN");
        break;
      }
      case "jetpack": {
        car.jetpackUntil = now + 4000;
        this.pushFx("jetpack", car.progress, 0, "#22d3ee", now, 1000, "PHẢN LỰC");
        break;
      }
      case "phoenix": {
        car.progress = leader ? Math.min(FINISH - 0.001, leader.progress + 0.004) : car.progress + 0.1;
        car.phoenixUntil = now + 3000;
        this.pushFx("phoenix", car.progress, 0, "#f97316", now, 1400, "PHƯỢNG HOÀNG");
        break;
      }
      case "rocket":
      case "laser":
      case "emp":
      case "ufo": {
        if (!leader) break;
        if (leader.shieldUntil > now) {
          leader.shieldUntil = 0;
          this.pushFx("shield_break", leader.progress, 0, "#38bdf8", now, 900, "CHẶN ĐÒN");
          break;
        }
        const kind = action as Projectile["kind"];
        this.projectiles.push({
          id: shortId("prj"),
          kind,
          fromProgress: Math.max(0, car.progress - 0.1),
          toProgress: leader.progress,
          bornAt: now,
          until: now + 1600,
        });
        if (action === "rocket") {
          leader.stunUntil = now + 2500;
          leader.progress = Math.max(0, leader.progress - 0.04);
        } else if (action === "laser") {
          leader.stunUntil = now + 3000;
          leader.progress = Math.max(0, leader.progress - 0.03);
        } else if (action === "emp") {
          for (const other of this.ranked().slice(0, 5)) other.stunUntil = Math.max(other.stunUntil, now + 1500);
        } else {
          const last = this.ranked()[this.cars.length - 1];
          leader.progress = Math.max(0, (last?.progress ?? 0) - 0.01);
          leader.stunUntil = now + 1000;
        }
        this.pushFx(kind, leader.progress, 0, kind === "ufo" ? "#a3e635" : "#f43f5e", now, 1200, kind.toUpperCase());
        break;
      }
      default:
        break;
    }
  }

  // -------------------------------------------------------------------------
  // Mô phỏng
  // -------------------------------------------------------------------------

  protected step(dt: number, now: number): void {
    this.ensureBots();
    for (const car of this.cars) {
      if (car.finishedAt) continue;
      const stunned = car.stunUntil > now;
      if (!stunned) {
        let speed = car.baseSpeed;
        if (car.turboUntil > now) speed *= 2.2;
        if (car.jetpackUntil > now) speed *= 1.3;
        if (car.phoenixUntil > now) speed *= 1.5;
        if (car.giantStage > 0 && car.giantUntil > now) speed *= 0.92;
        speed *= 1 + Math.sin(now / 900 + car.jitter) * 0.04;
        car.progress += speed * dt;
      }
      if (car.giantStage > 0 && car.giantUntil > now) {
        for (const other of this.cars) {
          if (other.id === car.id || other.finishedAt) continue;
          if (other.progress < car.progress && other.progress > car.progress - 0.012) {
            other.stunUntil = Math.max(other.stunUntil, now + 1800);
            other.progress = Math.max(0, other.progress - 0.018);
            this.pushFx("squash", other.progress, 0, "#fbbf24", now, 700, "BẸP!");
          }
        }
      }
      if (car.giantUntil && car.giantUntil <= now) car.giantStage = 0;
      if (car.progress >= FINISH) {
        car.progress = FINISH;
        car.finishedAt = now;
        car.wins += 1;
        if (this.status === "running") {
          this.lastWinnerId = car.id;
          this.finishRound(now, car.name, `về nhất đường đua ${BLOX_TRACKS[this.trackIndex]?.name ?? ""}`);
        }
        break;
      }
    }
    this.projectiles = this.projectiles.filter((projectile) => now < projectile.until);

    // Nếu hết giờ (base xử lý) thì leaderboard quyết định người thắng.
  }

  protected leaderboard(): TikplayLeaderboardEntry[] {
    const ranked = this.ranked();
    const humans = ranked.filter((car) => !car.isBot);
    const source = humans.length > 0 ? humans : ranked;
    return source.slice(0, 12).map((car, index) => ({
      rank: index + 1,
      id: car.ownerId,
      name: car.name,
      avatar: car.avatar,
      color: car.color,
      score: Math.round(car.progress * 1000),
      detail: `${Math.round(car.progress * 100)}% đường đua${car.wins > 0 ? ` · ${car.wins} thắng` : ""}${car.finishedAt ? " · về đích" : ""}`,
      isBot: car.isBot || undefined,
    }));
  }

  public snapshot(now: number): BloxRacersSnapshot {
    const ranked = this.ranked();
    const rankMap = new Map(ranked.map((car, index) => [car.id, index + 1]));
    const track = BLOX_TRACKS[this.trackIndex] ?? BLOX_TRACKS[0]!;
    const data: BloxRacersData = {
      cars: this.cars.map((car) => ({
        id: car.id,
        name: car.name,
        avatar: car.avatar,
        color: car.color,
        progress: Math.round(car.progress * 10000) / 10000,
        speed: Math.round(car.baseSpeed * 10000),
        rank: rankMap.get(car.id) ?? 1,
        lap: 1,
        shield: car.shieldUntil > now,
        giant: car.giantUntil > now ? car.giantStage : 0,
        jetpack: car.jetpackUntil > now,
        phoenix: car.phoenixUntil > now,
        turbo: car.turboUntil > now,
        stunned: car.stunUntil > now,
        finished: car.finishedAt !== null,
        style: car.style,
        isBot: car.isBot,
      })),
      trackIndex: this.trackIndex,
      trackName: track.name,
      trackLength: 1000,
      projectiles: this.projectiles.map<BloxProjectileView>((projectile) => ({
        id: projectile.id,
        kind: projectile.kind,
        fromProgress: projectile.fromProgress,
        toProgress: projectile.toProgress,
        bornAt: projectile.bornAt,
        until: projectile.until,
      })),
      winnerId: this.lastWinnerId,
    };
    return { ...this.commonState(now), game: "blox-racers", data };
  }
}
