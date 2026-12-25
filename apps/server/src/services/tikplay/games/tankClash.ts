import { TIKPLAY_GAMES } from "@vlg/shared";
import type { TankClashData, TankClashSnapshot, TikplayConfig, TikplayLeaderboardEntry } from "@vlg/shared";
import { TikplayGame, type TikplayActionContext } from "../base.js";
import { BOT_NAMES, clamp, dist, rand, randInt, shortId, type ViewerRecord } from "../common.js";

const WORLD_W = 1280;
const WORLD_H = 720;
const MARGIN = 42;
const TANK_R = 16;
const BASE_HP = 100;
const SHELL_SPEED = 430;
const BASE_DAMAGE = 12;
const BASE_FIRE_CD = 1.1;
const RESPAWN_MS = 5000;

interface Tank {
  id: string;
  ownerId: string;
  name: string;
  avatar: string | null;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  turret: number;
  hp: number;
  maxHp: number;
  kills: number;
  deaths: number;
  alive: boolean;
  respawnAt: number | null;
  powerUntil: number;
  crazyUntil: number;
  shieldHp: number;
  shieldUntil: number;
  lastShot: number;
  targetId: string | null;
  retargetAt: number;
  wander: number;
  isBot: boolean;
  rainbow: number;
  joinedAt: number;
}

interface Shell {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerId: string;
  color: string;
  damage: number;
  bornAt: number;
  ttl: number;
  homing: boolean;
  targetId: string | null;
  speed: number;
}

interface BlackHole {
  id: string;
  x: number;
  y: number;
  bornAt: number;
  until: number;
  ownerName: string;
}

interface AirstrikeBomb {
  x: number;
  y: number;
  at: number;
  exploded: boolean;
}

interface Airstrike {
  id: string;
  x: number;
  y: number;
  bornAt: number;
  until: number;
  ownerName: string;
  dir: 1 | -1;
  bombs: AirstrikeBomb[];
}

interface Boom {
  id: string;
  x: number;
  y: number;
  bornAt: number;
  radius: number;
  color: string;
  kind: "hit" | "explosion" | "airstrike" | "blackhole";
}

export class TankClashGame extends TikplayGame {
  private tanks: Tank[] = [];
  private shells: Shell[] = [];
  private blackHoles: BlackHole[] = [];
  private airstrikes: Airstrike[] = [];
  private booms: Boom[] = [];
  private pending: Array<{ viewerId: string; name: string; avatar: string | null; ts: number }> = [];

  public constructor(config: TikplayConfig) {
    super(TIKPLAY_GAMES["tank-clash"], config);
  }

  protected override onConfigChanged(): void {
    /* không cần khởi động lại */
  }

  protected onReset(_now: number): void {
    this.tanks = [];
    this.shells = [];
    this.blackHoles = [];
    this.airstrikes = [];
    this.booms = [];
    this.pending = [];
  }

  public entityCount(): number {
    return this.tanks.length;
  }

  // -------------------------------------------------------------------------
  // Người chơi
  // -------------------------------------------------------------------------

  private findTank(ownerId: string): Tank | undefined {
    return this.tanks.find((tank) => tank.ownerId === ownerId);
  }

  private spawnTank(viewer: ViewerRecord, now: number, bot: boolean): Tank {
    const edge = randInt(0, 3);
    const x = edge === 0 ? MARGIN + 20 : edge === 1 ? WORLD_W - MARGIN - 20 : rand(MARGIN + 60, WORLD_W - MARGIN - 60);
    const y = edge === 2 ? MARGIN + 20 : edge === 3 ? WORLD_H - MARGIN - 20 : rand(MARGIN + 60, WORLD_H - MARGIN - 60);
    const tank: Tank = {
      id: shortId("tank"),
      ownerId: viewer.id,
      name: viewer.name,
      avatar: viewer.avatar,
      color: viewer.color,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: rand(0, Math.PI * 2),
      turret: 0,
      hp: BASE_HP,
      maxHp: BASE_HP,
      kills: 0,
      deaths: 0,
      alive: true,
      respawnAt: null,
      powerUntil: 0,
      crazyUntil: 0,
      shieldHp: 0,
      shieldUntil: 0,
      lastShot: 0,
      targetId: null,
      retargetAt: 0,
      wander: rand(0, Math.PI * 2),
      isBot: bot,
      rainbow: rand(0, Math.PI * 2),
      joinedAt: now,
    };
    this.tanks.push(tank);
    return tank;
  }

  private hasCapacity(): boolean {
    return this.tanks.length < Math.max(1, this.config.maxEntities);
  }

  private joinViewer(viewer: ViewerRecord, now: number): Tank | null {
    const existing = this.findTank(viewer.id);
    if (existing) {
      if (!existing.alive) {
        existing.alive = true;
        existing.hp = existing.maxHp;
        existing.respawnAt = null;
        existing.shieldHp = Math.max(existing.shieldHp, 80);
        existing.shieldUntil = now + 2000;
      }
      return existing;
    }
    if (!this.hasCapacity()) {
      if (this.evictBot() && this.hasCapacity()) {
        // Nhường chỗ của bot cho người xem thật.
      } else if (!this.pending.some((p) => p.viewerId === viewer.id)) {
        this.pending.push({ viewerId: viewer.id, name: viewer.name, avatar: viewer.avatar, ts: now });
        this.pushFeed("system", viewer.name, "Chiến trường đã đầy - đang xếp hàng chờ chỗ trống.", { color: viewer.color });
        return null;
      } else {
        return null;
      }
    }
    this.pushFeed("join", viewer.name, "đã vào chiến trường bằng xe tăng của mình!", { color: viewer.color });
    return this.spawnTank(viewer, now, false);
  }

  private flushPending(now: number): void {
    while (this.pending.length > 0 && this.hasCapacity()) {
      const next = this.pending.shift();
      if (!next) break;
      const viewer = this.getViewer(next.viewerId);
      if (!viewer) continue;
      this.spawnTank(viewer, now, false);
      this.pushFeed("join", next.name, "đã được xếp vào chiến trường.", { color: viewer.color });
    }
  }

  private ensureBots(now: number): void {
    const target = Math.min(this.config.bots, this.config.maxEntities);
    let guard = 0;
    while (this.tanks.length < target && guard < 20) {
      guard++;
      const used = new Set(this.tanks.map((tank) => tank.name));
      const name = BOT_NAMES.find((candidate) => !used.has(candidate)) ?? `Bot ${guard}`;
      const bot = this.registerBot(name);
      this.spawnTank(bot, now, true);
    }
  }

  private evictBot(): boolean {
    const botTank = this.tanks.find((tank) => tank.isBot);
    if (!botTank) return false;
    this.tanks = this.tanks.filter((tank) => tank.id !== botTank.id);
    this.removeViewer(botTank.ownerId);
    return true;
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
    let tank = this.findTank(viewer.id);
    if (!tank) {
      // Các hành động khác tự tham chiến trước, giống hành vi của game gốc.
      if (this.tanks.length >= this.config.maxEntities) this.evictBot();
      tank = this.joinViewer(viewer, now) ?? undefined;
    }
    if (!tank) return;

    switch (action) {
      case "heal": {
        tank.hp = Math.min(tank.maxHp, tank.hp + tank.maxHp * 0.45);
        this.pushFx("heal", tank.x, tank.y, "#4ade80", now, 1100, "+45%");
        break;
      }
      case "shield": {
        tank.shieldHp += 200;
        tank.shieldUntil = now + 15_000;
        this.pushFx("shield", tank.x, tank.y, "#38bdf8", now, 1300, "KHIÊN");
        break;
      }
      case "power_tank": {
        tank.powerUntil = now + 30_000;
        tank.maxHp = BASE_HP * 2;
        tank.hp = tank.maxHp;
        this.pushFx("power", tank.x, tank.y, "#fbbf24", now, 1600, "POWER!");
        break;
      }
      case "crazy_tank": {
        tank.crazyUntil = now + 12_000;
        this.pushFx("crazy", tank.x, tank.y, "#e879f9", now, 1600, "ĐIÊN!");
        break;
      }
      case "missiles": {
        const targets = this.tanks
          .filter((other) => other.alive && other.id !== tank!.id)
          .sort((a, b) => dist(tank!.x, tank!.y, a.x, a.y) - dist(tank!.x, tank!.y, b.x, b.y))
          .slice(0, 6);
        for (const target of targets) {
          const angle = Math.atan2(target.y - tank.y, target.x - tank.x);
          this.shells.push({
            id: shortId("msl"),
            x: tank.x + Math.cos(angle) * 24,
            y: tank.y + Math.sin(angle) * 24,
            vx: Math.cos(angle) * 300,
            vy: Math.sin(angle) * 300,
            ownerId: tank.ownerId,
            color: "#f59e0b",
            damage: 26,
            bornAt: now,
            ttl: 6000,
            homing: true,
            targetId: target.id,
            speed: 330,
          });
        }
        this.pushFx("missiles", tank.x, tank.y, "#f59e0b", now, 1200, `x${targets.length}`);
        break;
      }
      case "black_hole": {
        const center = this.densestPoint();
        this.blackHoles.push({ id: shortId("bh"), x: center.x, y: center.y, bornAt: now, until: now + 6000, ownerName: viewer.name });
        this.pushFx("blackhole", center.x, center.y, "#a855f7", now, 1600, "HỐ ĐEN");
        break;
      }
      case "airstrike": {
        const center = this.densestPoint();
        const dir: 1 | -1 = center.x > WORLD_W / 2 ? -1 : 1;
        const startX = dir === 1 ? Math.max(60, center.x - 230) : Math.min(WORLD_W - 60, center.x + 230);
        const bombs: AirstrikeBomb[] = [];
        for (let i = 0; i < 9; i++) {
          bombs.push({
            x: startX + dir * i * 56,
            y: clamp(center.y + rand(-24, 24), MARGIN, WORLD_H - MARGIN),
            at: now + 600 + i * 110,
            exploded: false,
          });
        }
        this.airstrikes.push({ id: shortId("air"), x: center.x, y: center.y, bornAt: now, until: now + 2600, ownerName: viewer.name, dir, bombs });
        this.pushFx("airstrike", center.x, center.y, "#f97316", now, 1800, "KHÔNG KÍCH");
        break;
      }
      default:
        break;
    }
  }

  private densestPoint(): { x: number; y: number } {
    const alive = this.tanks.filter((tank) => tank.alive);
    if (alive.length === 0) return { x: WORLD_W / 2, y: WORLD_H / 2 };
    let best = alive[0]!;
    let bestScore = -1;
    for (const tank of alive) {
      let score = 0;
      for (const other of alive) if (dist(tank.x, tank.y, other.x, other.y) < 280) score += 1;
      if (score > bestScore) {
        bestScore = score;
        best = tank;
      }
    }
    return { x: best.x, y: best.y };
  }

  // -------------------------------------------------------------------------
  // Mô phỏng
  // -------------------------------------------------------------------------

  protected step(dt: number, now: number): void {
    this.ensureBots(now);
    this.flushPending(now);
    this.updateTanks(dt, now);
    this.updateShells(dt, now);
    this.updateBlackHoles(dt, now);
    this.updateAirstrikes(now);
    this.booms = this.booms.filter((boom) => now - boom.bornAt < 1400);
    if (this.booms.length > 120) this.booms.splice(0, this.booms.length - 120);
  }

  private updateTanks(dt: number, now: number): void {
    const alive = this.tanks.filter((tank) => tank.alive);
    for (const tank of this.tanks) {
      if (!tank.alive) {
        if (tank.respawnAt !== null && now >= tank.respawnAt) {
          tank.alive = true;
          tank.hp = tank.maxHp;
          tank.respawnAt = null;
          tank.x = rand(MARGIN + 40, WORLD_W - MARGIN - 40);
          tank.y = rand(MARGIN + 40, WORLD_H - MARGIN - 40);
          tank.shieldHp = Math.max(tank.shieldHp, 50);
          tank.shieldUntil = now + 1500;
        }
        continue;
      }

      if (tank.powerUntil && now > tank.powerUntil) {
        tank.powerUntil = 0;
        const ratio = tank.maxHp > 0 ? tank.hp / tank.maxHp : 1;
        tank.maxHp = BASE_HP;
        tank.hp = Math.max(20, Math.min(BASE_HP, ratio * BASE_HP));
      }
      if (tank.crazyUntil && now > tank.crazyUntil) tank.crazyUntil = 0;
      if (tank.shieldUntil && now > tank.shieldUntil) {
        tank.shieldUntil = 0;
        tank.shieldHp = 0;
      }

      // Chọn mục tiêu gần nhất.
      if (now > tank.retargetAt) {
        let target: Tank | null = null;
        let bestDist = Number.POSITIVE_INFINITY;
        for (const other of alive) {
          if (other.id === tank.id) continue;
          const d = dist(tank.x, tank.y, other.x, other.y);
          if (d < bestDist) {
            bestDist = d;
            target = other;
          }
        }
        tank.targetId = target?.id ?? null;
        tank.retargetAt = now + rand(400, 900);
      }
      const target = tank.targetId ? this.tanks.find((other) => other.id === tank.targetId && other.alive) : undefined;
      const power = now < tank.powerUntil;
      const crazy = now < tank.crazyUntil;

      let moveAngle: number;
      if (crazy) {
        tank.wander += rand(-8, 8) * dt;
        moveAngle = tank.wander;
      } else if (target) {
        const d = dist(tank.x, tank.y, target.x, target.y);
        const toward = Math.atan2(target.y - tank.y, target.x - tank.x);
        if (d > 210) moveAngle = toward + rand(-0.3, 0.3);
        else if (d < 130) moveAngle = toward + Math.PI + rand(-0.4, 0.4);
        else moveAngle = toward + Math.PI / 2 + rand(-0.5, 0.5);
      } else {
        tank.wander += rand(-2, 2) * dt;
        moveAngle = tank.wander;
      }

      const speed = (crazy ? 165 : power ? 112 : 92) * (tank.isBot ? 0.95 : 1);
      tank.vx = Math.cos(moveAngle) * speed;
      tank.vy = Math.sin(moveAngle) * speed;
      tank.x += tank.vx * dt;
      tank.y += tank.vy * dt;
      tank.angle = moveAngle;

      if (tank.x < MARGIN) {
        tank.x = MARGIN;
        tank.wander = rand(-Math.PI / 2, Math.PI / 2);
      }
      if (tank.x > WORLD_W - MARGIN) {
        tank.x = WORLD_W - MARGIN;
        tank.wander = rand(Math.PI / 2, (Math.PI * 3) / 2);
      }
      if (tank.y < MARGIN) {
        tank.y = MARGIN;
        tank.wander = rand(0, Math.PI);
      }
      if (tank.y > WORLD_H - MARGIN) {
        tank.y = WORLD_H - MARGIN;
        tank.wander = rand(Math.PI, Math.PI * 2);
      }

      if (target) {
        const aim = Math.atan2(target.y - tank.y, target.x - tank.x);
        tank.turret = crazy ? tank.turret + 12 * dt : aim;
      } else {
        tank.turret += dt;
      }

      const fireCd = crazy ? 0.15 : power ? BASE_FIRE_CD / 2 : BASE_FIRE_CD;
      if (target && now - tank.lastShot > fireCd * 1000) {
        tank.lastShot = now;
        const damage = crazy ? 6 : power ? BASE_DAMAGE * 2 : BASE_DAMAGE;
        const offsets = power ? [-9, 9] : [0];
        for (const offset of offsets) {
          const angle = crazy ? rand(0, Math.PI * 2) : tank.turret + rand(-0.05, 0.05);
          const ox = Math.cos(angle + Math.PI / 2) * offset;
          const oy = Math.sin(angle + Math.PI / 2) * offset;
          this.shells.push({
            id: shortId("sh"),
            x: tank.x + Math.cos(angle) * 24 + ox,
            y: tank.y + Math.sin(angle) * 24 + oy,
            vx: Math.cos(angle) * SHELL_SPEED,
            vy: Math.sin(angle) * SHELL_SPEED,
            ownerId: tank.ownerId,
            color: crazy ? `hsl(${Math.floor(now / 8) % 360} 90% 60%)` : power ? "#fbbf24" : tank.color,
            damage,
            bornAt: now,
            ttl: 2200,
            homing: false,
            targetId: null,
            speed: SHELL_SPEED,
          });
        }
      }
    }
  }

  private updateShells(dt: number, now: number): void {
    const survivors: Shell[] = [];
    for (const shell of this.shells) {
      if (now - shell.bornAt > shell.ttl) continue;
      if (shell.homing) {
        let target = shell.targetId ? this.tanks.find((tank) => tank.id === shell.targetId && tank.alive) : undefined;
        if (!target) {
          let best = Number.POSITIVE_INFINITY;
          for (const tank of this.tanks) {
            if (!tank.alive || tank.ownerId === shell.ownerId) continue;
            const d = dist(shell.x, shell.y, tank.x, tank.y);
            if (d < best) {
              best = d;
              target = tank;
            }
          }
          shell.targetId = target?.id ?? null;
        }
        if (target) {
          const desired = Math.atan2(target.y - shell.y, target.x - shell.x);
          const current = Math.atan2(shell.vy, shell.vx);
          let diff = desired - current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turn = Math.max(-5 * dt, Math.min(5 * dt, diff));
          const angle = current + turn;
          shell.vx = Math.cos(angle) * shell.speed;
          shell.vy = Math.sin(angle) * shell.speed;
        }
      }
      shell.x += shell.vx * dt;
      shell.y += shell.vy * dt;
      if (shell.x < -30 || shell.x > WORLD_W + 30 || shell.y < -30 || shell.y > WORLD_H + 30) continue;

      let hit = false;
      for (const tank of this.tanks) {
        if (!tank.alive || tank.ownerId === shell.ownerId) continue;
        if (dist(shell.x, shell.y, tank.x, tank.y) > TANK_R + 6) continue;
        hit = true;
        this.damageTank(tank, shell.damage, shell.ownerId, now);
        this.booms.push({ id: shortId("bm"), x: shell.x, y: shell.y, bornAt: now, radius: shell.homing ? 44 : 26, color: shell.color, kind: "hit" });
        break;
      }
      if (!hit) survivors.push(shell);
    }
    this.shells = survivors;
  }

  private damageTank(tank: Tank, damage: number, attackerId: string, now: number): void {
    if (tank.shieldHp > 0 && now < tank.shieldUntil) {
      const absorbed = Math.min(tank.shieldHp, damage);
      tank.shieldHp -= absorbed;
      damage -= absorbed;
      this.pushFx("shield_hit", tank.x, tank.y, "#38bdf8", now, 500);
      if (tank.shieldHp <= 0) {
        tank.shieldUntil = 0;
        this.pushFx("shield_break", tank.x, tank.y, "#38bdf8", now, 700, "VỠ KHIÊN");
      }
    }
    if (damage <= 0) return;
    tank.hp -= damage;
    if (tank.hp > 0) {
      this.pushFx("hit", tank.x, tank.y, "#ef4444", now, 350, `-${Math.round(damage)}`);
      return;
    }
    tank.hp = 0;
    tank.alive = false;
    tank.deaths += 1;
    tank.respawnAt = now + RESPAWN_MS;
    const killer = this.tanks.find((other) => other.ownerId === attackerId);
    if (killer && killer.id !== tank.id) killer.kills += 1;
    this.booms.push({ id: shortId("bm"), x: tank.x, y: tank.y, bornAt: now, radius: 60, color: tank.color, kind: "explosion" });
    if (!tank.isBot || (killer && !killer.isBot)) {
      this.pushFeed("elimination", killer?.name ?? "???", `đã hạ gục ${tank.name}`, { color: killer?.color });
    }
  }

  private updateBlackHoles(dt: number, now: number): void {
    this.blackHoles = this.blackHoles.filter((hole) => now < hole.until);
    for (const hole of this.blackHoles) {
      for (const tank of this.tanks) {
        if (!tank.alive) continue;
        const d = dist(tank.x, tank.y, hole.x, hole.y);
        if (d > 230) continue;
        const pull = (1 - d / 230) * 340 * dt;
        const angle = Math.atan2(hole.y - tank.y, hole.x - tank.x);
        tank.x += Math.cos(angle) * pull;
        tank.y += Math.sin(angle) * pull;
        if (d < 160) tank.hp -= 18 * dt;
        if (d < 28) {
          tank.hp = 0;
          tank.alive = false;
          tank.deaths += 1;
          tank.respawnAt = now + RESPAWN_MS;
          this.booms.push({ id: shortId("bm"), x: tank.x, y: tank.y, bornAt: now, radius: 34, color: "#a855f7", kind: "blackhole" });
          continue;
        }
        if (tank.hp <= 0) {
          tank.hp = 0;
          tank.alive = false;
          tank.deaths += 1;
          tank.respawnAt = now + RESPAWN_MS;
          this.booms.push({ id: shortId("bm"), x: tank.x, y: tank.y, bornAt: now, radius: 40, color: "#a855f7", kind: "blackhole" });
        }
      }
    }
  }

  private updateAirstrikes(now: number): void {
    this.airstrikes = this.airstrikes.filter((strike) => now < strike.until);
    for (const strike of this.airstrikes) {
      for (const bomb of strike.bombs) {
        if (bomb.exploded || now < bomb.at) continue;
        bomb.exploded = true;
        this.booms.push({ id: shortId("bm"), x: bomb.x, y: bomb.y, bornAt: now, radius: 70, color: "#f97316", kind: "airstrike" });
        for (const tank of this.tanks) {
          if (!tank.alive) continue;
          if (dist(tank.x, tank.y, bomb.x, bomb.y) < 78) this.damageTank(tank, 40, "", now);
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Bảng xếp hạng & snapshot
  // -------------------------------------------------------------------------

  protected leaderboard(): TikplayLeaderboardEntry[] {
    const ranked = [...this.tanks].sort((a, b) => b.kills - a.kills || b.hp - a.hp || b.deaths - a.deaths);
    const humans = ranked.filter((tank) => !tank.isBot);
    const source = humans.length > 0 ? humans : ranked;
    return source
      .slice(0, 12)
      .map((tank, index) => ({
        rank: index + 1,
        id: tank.ownerId,
        name: tank.name,
        avatar: tank.avatar,
        color: tank.color,
        score: tank.kills,
        detail: `${tank.kills} hạ gục · ${tank.deaths} lần chết${tank.alive ? "" : " · chờ hồi sinh"}`,
        isBot: tank.isBot || undefined,
      }));
  }

  public snapshot(now: number): TankClashSnapshot {
    const data: TankClashData = {
      tanks: this.tanks.map((tank) => ({
        id: tank.id,
        name: tank.name,
        avatar: tank.avatar,
        color: tank.color,
        x: Math.round(tank.x * 10) / 10,
        y: Math.round(tank.y * 10) / 10,
        angle: tank.angle,
        turret: tank.turret,
        hp: Math.max(0, Math.round(tank.hp)),
        maxHp: Math.round(tank.maxHp),
        kills: tank.kills,
        deaths: tank.deaths,
        alive: tank.alive,
        power: now < tank.powerUntil,
        crazy: now < tank.crazyUntil,
        shieldHp: Math.round(tank.shieldHp),
        shieldUntil: tank.shieldUntil,
        respawnIn: tank.respawnAt ? Math.max(0, Math.ceil((tank.respawnAt - now) / 1000)) : 0,
        isBot: tank.isBot,
      })),
      shells: this.shells.map((shell) => ({
        id: shell.id,
        x: Math.round(shell.x),
        y: Math.round(shell.y),
        angle: Math.atan2(shell.vy, shell.vx),
        color: shell.color,
        ownerId: shell.ownerId,
        kind: shell.homing ? "missile" : "shell",
      })),
      blackHoles: this.blackHoles.map((hole) => ({ id: hole.id, x: hole.x, y: hole.y, until: hole.until, ownerName: hole.ownerName })),
      airstrikes: this.airstrikes.map((strike) => ({ id: strike.id, x: strike.x, y: strike.y, until: strike.until, ownerName: strike.ownerName, bombs: strike.bombs.filter((b) => b.exploded).length })),
      booms: this.booms.map((boom) => ({ id: boom.id, x: boom.x, y: boom.y, bornAt: boom.bornAt, radius: boom.radius, color: boom.color, kind: boom.kind })),
    };
    return { ...this.commonState(now), game: "tank-clash", data };
  }
}
