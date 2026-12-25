import { MARBLE_TRACKS, TIKPLAY_GAMES, marbleTrackPoint } from "@vlg/shared";
import type { MarbleEventView, MarbleRushData, MarbleRushSnapshot, TikplayConfig, TikplayLeaderboardEntry } from "@vlg/shared";
import { TikplayGame, type TikplayActionContext } from "../base.js";
import { BOT_NAMES, VIEWER_COLORS, clamp, hashString, rand, shortId, type ViewerRecord } from "../common.js";

interface Marble {
  id: string;
  ownerId: string;
  name: string;
  avatar: string | null;
  color: string;
  color2: string;
  progress: number;
  baseSpeed: number;
  boostUntil: number;
  slipUntil: number;
  stunUntil: number;
  spin: number;
  finishedAt: number | null;
  wins: number;
  isBot: boolean;
  jitter: number;
  offset: number;
}

interface RushEvent {
  id: string;
  kind: "bomb" | "banana" | "storm" | "lightning";
  targetId: string | null;
  x: number;
  y: number;
  bornAt: number;
  until: number;
}

interface PendingHit {
  at: number;
  kind: "bomb" | "banana";
  targetId: string;
}

export class MarbleRushGame extends TikplayGame {
  private marbles: Marble[] = [];
  private events: RushEvent[] = [];
  private pending: PendingHit[] = [];
  private stormUntil = 0;
  private lastStormTick = 0;
  private trackIndex = 0;
  private lastWinnerId: string | null = null;

  public constructor(config: TikplayConfig) {
    super(TIKPLAY_GAMES["marble-rush"], config);
  }

  protected onReset(_now: number): void {
    this.marbles = [];
    this.events = [];
    this.pending = [];
    this.stormUntil = 0;
    this.trackIndex = (this.roundNumber - 1) % MARBLE_TRACKS.length;
    this.lastWinnerId = null;
  }

  public entityCount(): number {
    return this.marbles.length;
  }

  private findMarble(ownerId: string): Marble | undefined {
    return this.marbles.find((marble) => marble.ownerId === ownerId);
  }

  private spawnMarble(viewer: ViewerRecord, bot: boolean): Marble {
    const color2 = VIEWER_COLORS[(hashString(viewer.name) + 5) % VIEWER_COLORS.length]!;
    const marble: Marble = {
      id: shortId("mb"),
      ownerId: viewer.id,
      name: viewer.name,
      avatar: viewer.avatar,
      color: viewer.color,
      color2,
      progress: 0,
      baseSpeed: rand(0.045, 0.052),
      boostUntil: 0,
      slipUntil: 0,
      stunUntil: 0,
      spin: rand(0, Math.PI * 2),
      finishedAt: null,
      wins: 0,
      isBot: bot,
      jitter: rand(0, Math.PI * 2),
      offset: rand(-14, 14),
    };
    this.marbles.push(marble);
    return marble;
  }

  private evictBot(): boolean {
    const bot = this.marbles.find((marble) => marble.isBot);
    if (!bot) return false;
    this.marbles = this.marbles.filter((marble) => marble.id !== bot.id);
    this.removeViewer(bot.ownerId);
    return true;
  }

  private joinViewer(viewer: ViewerRecord): Marble | null {
    const existing = this.findMarble(viewer.id);
    if (existing) return existing;
    if (this.marbles.length >= this.config.maxEntities && !this.evictBot()) {
      this.pushFeed("system", viewer.name, "Đường đua bi đã đầy - hẹn ở chặng sau.", { color: viewer.color });
      return null;
    }
    this.pushFeed("join", viewer.name, "đã thả bi vào đường đua!", { color: viewer.color });
    return this.spawnMarble(viewer, false);
  }

  private ensureBots(): void {
    const target = Math.min(this.config.bots, this.config.maxEntities);
    let guard = 0;
    while (this.marbles.length < target && guard < 20) {
      guard++;
      const used = new Set(this.marbles.map((marble) => marble.name));
      const name = BOT_NAMES.find((candidate) => !used.has(candidate)) ?? `Bi ${guard}`;
      const bot = this.registerBot(name);
      this.spawnMarble(bot, true);
    }
  }

  private ranked(): Marble[] {
    return [...this.marbles].sort((a, b) => {
      if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
      if (a.finishedAt) return -1;
      if (b.finishedAt) return 1;
      return b.progress - a.progress;
    });
  }

  private leader(): Marble | undefined {
    return this.ranked()[0];
  }

  private trackPos(progress: number): { x: number; y: number } {
    return marbleTrackPoint(this.trackIndex, progress);
  }

  // -------------------------------------------------------------------------
  // Hành động
  // -------------------------------------------------------------------------

  public applyAction(viewer: ViewerRecord, action: string, ctx: TikplayActionContext): void {
    const now = ctx.now;
    if (action === "join") {
      this.joinViewer(viewer);
      return;
    }
    const marble = this.joinViewer(viewer);
    if (!marble) return;

    switch (action) {
      case "boost": {
        marble.boostUntil = Math.max(marble.boostUntil, now) + 5000;
        this.pushFx("boost", marble.progress, 0, "#f97316", now, 900, "TĂNG TỐC");
        break;
      }
      case "galaxy_bomb":
      case "banana": {
        const target = this.leader();
        if (!target) break;
        const position = this.trackPos(target.progress);
        const kind = action === "banana" ? "banana" : "bomb";
        this.pending.push({ at: now + (kind === "bomb" ? 1300 : 600), kind, targetId: target.id });
        this.events.push({
          id: shortId("evt"),
          kind,
          targetId: target.id,
          x: position.x,
          y: position.y,
          bornAt: now,
          until: now + (kind === "bomb" ? 1400 : 800),
        });
        this.pushFeed("action", viewer.name, `${kind === "bomb" ? "thả bom thiên hà" : "rải vỏ chuối"} vào ${target.name}!`, {
          action,
          color: viewer.color,
        });
        break;
      }
      case "chaos_storm": {
        this.stormUntil = now + 3200;
        this.lastStormTick = 0;
        this.events.push({ id: shortId("evt"), kind: "storm", targetId: null, x: 0.5, y: 0.4, bornAt: now, until: this.stormUntil });
        for (const other of this.marbles) {
          const delta = rand(-0.12, 0.14);
          other.progress = clamp(other.progress + delta, 0, 0.999);
          const pos = this.trackPos(other.progress);
          this.events.push({ id: shortId("evt"), kind: "lightning", targetId: other.id, x: pos.x, y: pos.y, bornAt: now, until: now + 700 });
        }
        this.pushFeed("action", viewer.name, "gọi BÃO HỖN LOẠN quét qua đoàn đua!", { action, color: viewer.color });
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

    for (const hit of this.pending) {
      if (now < hit.at) continue;
      const target = this.marbles.find((marble) => marble.id === hit.targetId);
      if (target) {
        if (hit.kind === "bomb") {
          target.progress = Math.max(0, target.progress - 0.18);
          target.stunUntil = now + 700;
          const pos = this.trackPos(target.progress);
          this.events.push({ id: shortId("evt"), kind: "lightning", targetId: target.id, x: pos.x, y: pos.y, bornAt: now, until: now + 700 });
        } else {
          target.progress = Math.max(0, target.progress - 0.1);
          target.slipUntil = now + 900;
        }
      }
    }
    this.pending = this.pending.filter((hit) => now < hit.at);

    if (this.stormUntil > now && now - this.lastStormTick > 380) {
      this.lastStormTick = now;
      const victims = [...this.marbles].sort(() => Math.random() - 0.5).slice(0, Math.max(3, Math.ceil(this.marbles.length / 3)));
      for (const victim of victims) {
        victim.progress = clamp(victim.progress + rand(-0.06, 0.08), 0, 0.999);
        const pos = this.trackPos(victim.progress);
        this.events.push({ id: shortId("evt"), kind: "lightning", targetId: victim.id, x: pos.x, y: pos.y, bornAt: now, until: now + 500 });
      }
    }

    for (const marble of this.marbles) {
      if (marble.finishedAt) continue;
      const stunned = marble.stunUntil > now;
      if (!stunned) {
        const point = marbleTrackPoint(this.trackIndex, marble.progress);
        const slope = Math.abs(Math.sin(point.angle));
        let speed = marble.baseSpeed * (0.7 + slope * 0.8);
        if (marble.slipUntil > now) speed *= 0.45;
        if (marble.boostUntil > now) speed *= 2.25;
        speed *= 1 + Math.sin(now / 700 + marble.jitter) * 0.05;
        marble.progress += speed * dt;
        marble.spin += speed * 40 * dt;
      }
      if (marble.progress >= 1) {
        marble.progress = 1;
        marble.finishedAt = now;
        marble.wins += 1;
        this.lastWinnerId = marble.id;
        if (this.status === "running") {
          this.finishRound(now, marble.name, `về nhất đường đua ${MARBLE_TRACKS[this.trackIndex]?.name ?? ""}`);
        }
      }
    }

    // Va chạm nhẹ giữa các viên bi gần nhau.
    for (let i = 0; i < this.marbles.length; i++) {
      const a = this.marbles[i]!;
      if (a.finishedAt) continue;
      for (let j = i + 1; j < this.marbles.length; j++) {
        const b = this.marbles[j]!;
        if (b.finishedAt) continue;
        const gap = Math.abs(a.progress - b.progress);
        if (gap > 0.006) continue;
        const faster = a.progress >= b.progress ? a : b;
        const slower = faster === a ? b : a;
        slower.progress = Math.max(0, slower.progress - 0.0004);
        faster.progress = Math.max(0, faster.progress - 0.0001);
      }
    }

    this.events = this.events.filter((event) => now < event.until);
  }

  protected leaderboard(): TikplayLeaderboardEntry[] {
    const ranked = this.ranked();
    const humans = ranked.filter((marble) => !marble.isBot);
    const source = humans.length > 0 ? humans : ranked;
    return source.slice(0, 12).map((marble, index) => ({
      rank: index + 1,
      id: marble.ownerId,
      name: marble.name,
      avatar: marble.avatar,
      color: marble.color,
      score: Math.round(marble.progress * 1000),
      detail: `${Math.round(marble.progress * 100)}% · ${marble.wins} thắng${marble.finishedAt ? " · về đích" : ""}`,
      isBot: marble.isBot || undefined,
    }));
  }

  public snapshot(now: number): MarbleRushSnapshot {
    const ranked = this.ranked();
    const rankMap = new Map(ranked.map((marble, index) => [marble.id, index + 1]));
    const track = MARBLE_TRACKS[this.trackIndex] ?? MARBLE_TRACKS[0]!;
    const data: MarbleRushData = {
      marbles: this.marbles.map((marble) => ({
        id: marble.id,
        name: marble.name,
        avatar: marble.avatar,
        color: marble.color,
        color2: marble.color2,
        progress: Math.round(marble.progress * 10000) / 10000,
        speed: Math.round(marble.baseSpeed * 10000),
        rank: rankMap.get(marble.id) ?? 1,
        boost: marble.boostUntil > now,
        finished: marble.finishedAt !== null,
        spin: marble.spin,
        isBot: marble.isBot,
      })),
      trackIndex: this.trackIndex,
      trackName: track.name,
      trackLength: 1000,
      events: this.events.map<MarbleEventView>((event) => ({
        id: event.id,
        kind: event.kind,
        targetId: event.targetId,
        x: event.x,
        y: event.y,
        bornAt: event.bornAt,
        until: event.until,
      })),
      winnerId: this.lastWinnerId,
      storm: this.stormUntil > now,
    };
    return { ...this.commonState(now), game: "marble-rush", data };
  }
}
