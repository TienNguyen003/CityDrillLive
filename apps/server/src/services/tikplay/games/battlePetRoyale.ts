import {
  PET_RARITIES,
  PET_RARITY_WEIGHT,
  PET_SPECIES,
  PET_SPECIES_BY_ID,
  TIKPLAY_GAMES,
} from "@vlg/shared";
import type {
  BattlePetRoyaleData,
  BattlePetRoyaleSnapshot,
  PetRarity,
  PetSpeciesDef,
  TikplayConfig,
  TikplayLeaderboardEntry,
} from "@vlg/shared";
import { TikplayGame, type TikplayActionContext } from "../base.js";
import { BOT_NAMES, clamp, dist, pick, rand, randInt, shortId, type ViewerRecord } from "../common.js";
import { tikplayStore } from "../store.js";

const ARENA_W = 1280;
const ARENA_H = 720;
const CENTER_X = ARENA_W / 2;
const CENTER_Y = ARENA_H / 2;
/** Vùng chơi an toàn để pet không nằm dưới các panel HUD. */
const PLAY_LEFT = 290;
const PLAY_RIGHT = 1160;
const PLAY_TOP = 150;
const PLAY_BOTTOM = 640;

interface PetProfile {
  speciesId: string;
  level: number;
  wins: number;
}

interface BattlePet {
  id: string;
  ownerId: string;
  ownerName: string;
  avatar: string | null;
  color: string;
  species: PetSpeciesDef;
  level: number;
  exp: number;
  wins: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
  targetId: string | null;
  retargetAt: number;
  attackAt: number;
  shieldUntil: number;
  shieldStacks: number;
  skillFlashUntil: number;
  isBoss: boolean;
  joinedAt: number;
  jitter: number;
}

interface Reveal {
  id: string;
  ownerName: string;
  speciesId: string;
  rarity: PetRarity;
  bornAt: number;
  until: number;
}

export class BattlePetRoyaleGame extends TikplayGame {
  private pets: BattlePet[] = [];
  private reveals: Reveal[] = [];
  private camera: { targetId: string; mode: "closeup" | "skill"; until: number } | null = null;
  private roster = new Map<string, PetProfile>();
  private bossSpawned = false;
  private lastWinnerId: string | null = null;

  public constructor(config: TikplayConfig) {
    super(TIKPLAY_GAMES["battle-pet-royale"], config);
  }

  protected onReset(now: number): void {
    this.pets = [];
    this.reveals = [];
    this.camera = null;
    this.bossSpawned = false;
    this.lastWinnerId = null;
    // Đưa pet đã lưu của người xem quay lại đấu trường.
    for (const [viewerId, profile] of this.roster) {
      const viewer = this.getViewer(viewerId);
      if (!viewer) continue;
      const species = PET_SPECIES_BY_ID[profile.speciesId];
      if (species) this.spawnPet(viewer, species, profile.level, profile.wins, false, now);
    }
  }

  public entityCount(): number {
    return this.pets.length;
  }

  private rollSpecies(): PetSpeciesDef {
    const total = PET_RARITIES.reduce((sum, rarity) => sum + PET_RARITY_WEIGHT[rarity], 0);
    let roll = Math.random() * total;
    let chosen: PetRarity = "common";
    for (const rarity of PET_RARITIES) {
      roll -= PET_RARITY_WEIGHT[rarity];
      if (roll <= 0) {
        chosen = rarity;
        break;
      }
    }
    const pool = PET_SPECIES.filter((species) => species.rarity === chosen);
    return pick(pool.length > 0 ? pool : PET_SPECIES);
  }

  private spawnPet(
    viewer: ViewerRecord,
    species: PetSpeciesDef,
    level: number,
    wins: number,
    bot: boolean,
    now: number,
  ): BattlePet {
    const maxHp = Math.round(species.hp * (1 + (level - 1) * 0.18));
    const angle = rand(0, Math.PI * 2);
    const radius = rand(60, 480);
    const pet: BattlePet = {
      id: shortId("pet"),
      ownerId: viewer.id,
      ownerName: viewer.name,
      avatar: viewer.avatar,
      color: viewer.color,
      species,
      level,
      exp: 0,
      wins,
      hp: maxHp,
      maxHp,
      atk: Math.round(species.atk * (1 + (level - 1) * 0.15) * 10) / 10,
      speed: species.speed * 2,
      x: clamp(CENTER_X + Math.cos(angle) * radius, PLAY_LEFT, PLAY_RIGHT),
      y: clamp(CENTER_Y + Math.sin(angle) * radius * 0.7, PLAY_TOP, PLAY_BOTTOM),
      vx: 0,
      vy: 0,
      alive: true,
      targetId: null,
      retargetAt: 0,
      attackAt: 0,
      shieldUntil: 0,
      shieldStacks: 0,
      skillFlashUntil: 0,
      isBoss: false,
      joinedAt: now,
      jitter: rand(0, Math.PI * 2),
    };
    this.pets.push(pet);
    return pet;
  }

  private findPet(ownerId: string): BattlePet | undefined {
    return this.pets.find((pet) => pet.ownerId === ownerId && !pet.isBoss);
  }

  private evictBot(): boolean {
    const bot = this.pets.find((pet) => pet.ownerId.startsWith("bot_") || this.getViewer(pet.ownerId)?.isBot);
    if (!bot) return false;
    this.pets = this.pets.filter((pet) => pet.id !== bot.id);
    this.removeViewer(bot.ownerId);
    return true;
  }

  private joinViewer(viewer: ViewerRecord, now: number): BattlePet | null {
    const existing = this.findPet(viewer.id);
    if (existing) return existing;
    if (this.pets.length >= this.config.maxEntities && !this.evictBot()) return null;

    const saved = tikplayStore.loadProfile<PetProfile>(this.id, viewer.id);
    const profile: PetProfile = saved ?? { speciesId: this.rollSpecies().id, level: 1, wins: 0 };
    this.roster.set(viewer.id, profile);
    const species = PET_SPECIES_BY_ID[profile.speciesId] ?? pick(PET_SPECIES);
    this.pushFeed("join", viewer.name, `đưa ${species.name} vào đấu trường!`, { color: viewer.color });
    return this.spawnPet(viewer, species, profile.level, profile.wins, false, now);
  }

  private ensureBots(now: number): void {
    const target = Math.min(this.config.bots, this.config.maxEntities);
    let guard = 0;
    while (this.pets.length < target && guard < 20) {
      guard++;
      const used = new Set(this.pets.map((pet) => pet.ownerName));
      const name = BOT_NAMES.find((candidate) => !used.has(candidate)) ?? `Pet ${guard}`;
      const bot = this.registerBot(name);
      this.spawnPet(bot, this.rollSpecies(), randInt(1, 5), randInt(0, 2), true, now);
    }
  }

  private persist(pet: BattlePet): void {
    if (pet.isBoss) return;
    if (this.getViewer(pet.ownerId)?.isBot) return;
    const profile: PetProfile = { speciesId: pet.species.id, level: pet.level, wins: pet.wins };
    this.roster.set(pet.ownerId, profile);
    tikplayStore.saveProfile(this.id, pet.ownerId, pet.ownerName, profile);
  }

  private gainExp(pet: BattlePet, amount: number): void {
    pet.exp += amount;
    let leveled = false;
    while (pet.exp >= pet.level * 100) {
      pet.exp -= pet.level * 100;
      pet.level += 1;
      pet.maxHp = Math.round(pet.species.hp * (1 + (pet.level - 1) * 0.18));
      pet.atk = Math.round(pet.species.atk * (1 + (pet.level - 1) * 0.15) * 10) / 10;
      pet.hp = Math.min(pet.maxHp, pet.hp + 25);
      leveled = true;
    }
    if (leveled) {
      this.pushFx("levelup", pet.x, pet.y, "#fbbf24", Date.now(), 1200, `Lv.${pet.level}`);
      this.persist(pet);
    }
  }

  private damagePet(target: BattlePet, damage: number, attacker: BattlePet | null, now: number): void {
    if (!target.alive) return;
    if (target.shieldStacks > 0 && now < target.shieldUntil) {
      target.shieldStacks -= 1;
      this.pushFx("shield_hit", target.x, target.y, "#38bdf8", now, 500, "CHẶN");
      return;
    }
    target.hp -= damage;
    this.pushFx("hit", target.x, target.y, attacker?.species.palette[0] ?? "#f87171", now, 450, `-${Math.round(damage)}`);
    if (target.hp > 0) return;
    target.hp = 0;
    target.alive = false;
    this.pushFeed("elimination", attacker?.ownerName ?? "Đấu trường", `hạ gục ${target.ownerName} (${target.species.name})`, {
      color: attacker?.color,
    });
    if (attacker && !attacker.isBoss) this.gainExp(attacker, 40);
    this.persist(target);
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
    const pet = this.joinViewer(viewer, now);
    if (!pet) return;

    switch (action) {
      case "gacha": {
        const species = this.rollSpecies();
        pet.species = species;
        pet.level = 1;
        pet.exp = 0;
        pet.maxHp = species.hp;
        pet.hp = species.hp;
        pet.atk = species.atk;
        pet.speed = species.speed * 2;
        pet.alive = true;
        this.reveals.push({ id: shortId("rev"), ownerName: pet.ownerName, speciesId: species.id, rarity: species.rarity, bornAt: now, until: now + 4200 });
        this.pushFx("gacha", pet.x, pet.y, "#f472b6", now, 1600, species.name);
        this.persist(pet);
        break;
      }
      case "heal_exp": {
        if (pet.alive && pet.hp < pet.maxHp) {
          pet.hp = Math.min(pet.maxHp, pet.hp + pet.maxHp * 0.25);
          this.pushFx("heal", pet.x, pet.y, "#4ade80", now, 900, "+25%");
        } else {
          this.gainExp(pet, 60);
          this.pushFx("exp", pet.x, pet.y, "#38bdf8", now, 900, "+60 EXP");
        }
        break;
      }
      case "shield": {
        pet.shieldUntil = now + 4000;
        pet.shieldStacks += 1;
        this.pushFx("shield", pet.x, pet.y, "#38bdf8", now, 1000, `x${pet.shieldStacks}`);
        break;
      }
      case "skill":
      case "camera_skill": {
        const target = this.pets
          .filter((other) => other.alive && other.id !== pet.id)
          .sort((a, b) => dist(pet.x, pet.y, a.x, a.y) - dist(pet.x, pet.y, b.x, b.y))[0];
        if (target && dist(pet.x, pet.y, target.x, target.y) <= 300) {
          const damage = pet.atk * 3;
          this.damagePet(target, damage, pet, now);
          pet.skillFlashUntil = now + 1200;
          this.pushFx("skill", target.x, target.y, pet.species.palette[0], now, 1300, pet.species.skillName);
          switch (pet.species.element) {
            case "fire":
              for (const other of this.pets) if (other.alive && other.id !== pet.id && dist(other.x, other.y, target.x, target.y) < 70) this.damagePet(other, pet.atk, pet, now);
              break;
            case "water":
              pet.hp = Math.min(pet.maxHp, pet.hp + pet.maxHp * 0.15);
              target.x = clamp(target.x + (target.x - pet.x) * 0.4, 30, ARENA_W - 30);
              target.y = clamp(target.y + (target.y - pet.y) * 0.4, 30, ARENA_H - 30);
              break;
            case "nature":
              target.attackAt = Math.max(target.attackAt, now + 1000);
              break;
            case "earth":
              target.attackAt = Math.max(target.attackAt, now + 1500);
              pet.shieldUntil = now + 2500;
              pet.shieldStacks += 1;
              break;
            case "light":
              pet.hp = Math.min(pet.maxHp, pet.hp + pet.maxHp * 0.25);
              break;
            case "shadow":
              pet.hp = Math.min(pet.maxHp, pet.hp + damage * 0.4);
              pet.x = clamp(pet.x + (target.x - pet.x) * 0.35, 30, ARENA_W - 30);
              pet.y = clamp(pet.y + (target.y - pet.y) * 0.35, 30, ARENA_H - 30);
              break;
          }
        } else {
          this.pushFx("skill_miss", pet.x, pet.y, "#94a3b8", now, 800, "Không có mục tiêu");
        }
        if (action === "camera_skill") this.camera = { targetId: pet.id, mode: "skill", until: now + 3200 };
        break;
      }
      case "camera": {
        this.camera = { targetId: pet.id, mode: "closeup", until: now + 2600 };
        break;
      }
      default:
        break;
    }
  }

  // -------------------------------------------------------------------------
  // Mô phỏng
  // -------------------------------------------------------------------------

  private zoneRadius(): number {
    const duration = Math.max(30, this.roundDuration);
    const t = clamp(this.elapsed / duration, 0, 1);
    return Math.max(150, 620 - t * 470);
  }

  protected step(dt: number, now: number): void {
    this.ensureBots(now);
    const radius = this.zoneRadius();
    const alive = this.pets.filter((pet) => pet.alive);

    if (this.config.bossEnabled && !this.bossSpawned && radius < 330 && alive.length >= 3) {
      this.bossSpawned = true;
      const species = pick(PET_SPECIES.filter((entry) => entry.rarity === "mythic"));
      const bossViewer = this.registerBot("Cổ Thần");
      const boss = this.spawnPet(bossViewer, species, 12, 0, true, now);
      boss.isBoss = true;
      boss.ownerName = "Cổ Thần";
      boss.maxHp = 1600;
      boss.hp = 1600;
      boss.atk = 42;
      boss.speed = 42;
      this.pushFeed("milestone", "CỔ THẦN", "xuất hiện giữa đấu trường! Hạ gục nó để nhận EXP lớn.", { color: "#f43f5e" });
    }

    for (const pet of this.pets) {
      if (!pet.alive) continue;

      // Vùng an toàn thu nhỏ.
      const dCenter = dist(pet.x, pet.y, CENTER_X, CENTER_Y);
      if (dCenter > radius) {
        pet.hp -= 14 * dt;
        const angle = Math.atan2(CENTER_Y - pet.y, CENTER_X - pet.x);
        pet.x += Math.cos(angle) * 120 * dt;
        pet.y += Math.sin(angle) * 120 * dt;
        if (pet.hp <= 0) this.damagePet(pet, 999, null, now);
      }

      // Chọn mục tiêu.
      if (now > pet.retargetAt || !pet.targetId) {
        let target: BattlePet | null = null;
        let best = Number.POSITIVE_INFINITY;
        for (const other of this.pets) {
          if (!other.alive || other.id === pet.id) continue;
          const d = dist(pet.x, pet.y, other.x, other.y);
          if (d < best) {
            best = d;
            target = other;
          }
        }
        pet.targetId = target?.id ?? null;
        pet.retargetAt = now + rand(400, 900);
      }

      const target = pet.targetId ? this.pets.find((other) => other.id === pet.targetId && other.alive) : undefined;
      if (target) {
        const d = dist(pet.x, pet.y, target.x, target.y);
        const angle = Math.atan2(target.y - pet.y, target.x - pet.x);
        if (d > 52) {
          pet.x += Math.cos(angle) * pet.speed * dt;
          pet.y += Math.sin(angle) * pet.speed * dt;
        } else if (d < 34) {
          pet.x -= Math.cos(angle) * pet.speed * 0.6 * dt;
          pet.y -= Math.sin(angle) * pet.speed * 0.6 * dt;
        } else {
          // Vòng quanh mục tiêu theo góc riêng để cả bầy không chồng một chỗ.
          const orbit = angle + Math.PI / 2 + Math.sin(pet.jitter) * 0.9;
          pet.x += Math.cos(orbit) * pet.speed * 0.4 * dt;
          pet.y += Math.sin(orbit) * pet.speed * 0.4 * dt;
        }
        if (d < 48 && now >= pet.attackAt) {
          pet.attackAt = now + 900;
          this.damagePet(target, pet.atk, pet, now);
        }
      } else {
        pet.x += Math.cos(now / 700 + pet.jitter) * pet.speed * 0.4 * dt;
        pet.y += Math.sin(now / 900 + pet.jitter) * pet.speed * 0.4 * dt;
      }
      pet.x = clamp(pet.x, PLAY_LEFT, PLAY_RIGHT);
      pet.y = clamp(pet.y, PLAY_TOP, PLAY_BOTTOM);
    }

    // Tách pet chồng nhau.
    for (let i = 0; i < this.pets.length; i++) {
      const a = this.pets[i]!;
      if (!a.alive) continue;
      for (let j = i + 1; j < this.pets.length; j++) {
        const b = this.pets[j]!;
        if (!b.alive) continue;
        const d = dist(a.x, a.y, b.x, b.y);
        if (d > 0 && d < 44) {
          const push = (44 - d) / 2;
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          a.x -= Math.cos(angle) * push;
          a.y -= Math.sin(angle) * push;
          b.x += Math.cos(angle) * push;
          b.y += Math.sin(angle) * push;
        }
      }
    }

    this.reveals = this.reveals.filter((reveal) => now < reveal.until);
    if (this.camera && now > this.camera.until) this.camera = null;

    const contenders = this.pets.filter((pet) => pet.alive && !pet.isBoss);
    if (this.elapsed > 5 && this.pets.length >= 2 && this.status === "running") {
      if (contenders.length <= 1) {
        const winner = contenders[0];
        if (winner) {
          winner.wins += 1;
          this.persist(winner);
          this.lastWinnerId = winner.id;
          this.finishRound(now, winner.ownerName, `${winner.species.name} Lv.${winner.level} vô địch`);
        } else {
          this.finishRound(now, "Cổ Thần", "đã quét sạch đấu trường");
        }
      }
    }
  }

  protected leaderboard(): TikplayLeaderboardEntry[] {
    const ranked = [...this.pets]
      .filter((pet) => !pet.isBoss)
      .sort((a, b) => Number(b.alive) - Number(a.alive) || b.wins - a.wins || b.level - a.level);
    const humans = ranked.filter((pet) => !this.getViewer(pet.ownerId)?.isBot);
    const source = humans.length > 0 ? humans : ranked;
    return source.slice(0, 12).map((pet, index) => ({
      rank: index + 1,
      id: pet.ownerId,
      name: pet.ownerName,
      avatar: pet.avatar,
      color: pet.color,
      score: pet.wins * 1000 + pet.level,
      detail: `${pet.species.name} · Lv.${pet.level} · ${pet.wins} thắng${pet.alive ? "" : " · đã gục"}`,
      isBot: this.getViewer(pet.ownerId)?.isBot || undefined,
    }));
  }

  public snapshot(now: number): BattlePetRoyaleSnapshot {
    const data: BattlePetRoyaleData = {
      pets: this.pets.map((pet) => ({
        id: pet.id,
        ownerId: pet.ownerId,
        ownerName: pet.ownerName,
        avatar: pet.avatar,
        color: pet.color,
        speciesId: pet.species.id,
        petName: pet.species.name,
        element: pet.species.element,
        rarity: pet.species.rarity,
        level: pet.level,
        hp: Math.max(0, Math.round(pet.hp)),
        maxHp: pet.maxHp,
        x: Math.round(pet.x),
        y: Math.round(pet.y),
        alive: pet.alive,
        shield: pet.shieldStacks,
        skillFlash: now < pet.skillFlashUntil,
        targetId: pet.targetId,
        isBoss: pet.isBoss,
      })),
      reveals: this.reveals.map((reveal) => ({
        id: reveal.id,
        ownerName: reveal.ownerName,
        speciesId: reveal.speciesId,
        rarity: reveal.rarity,
        bornAt: reveal.bornAt,
        until: reveal.until,
      })),
      camera: this.camera,
      zoneRadius: this.zoneRadius(),
      zoneCenterX: CENTER_X,
      zoneCenterY: CENTER_Y,
      winnerId: this.lastWinnerId,
    };
    return { ...this.commonState(now), game: "battle-pet-royale", data };
  }
}
