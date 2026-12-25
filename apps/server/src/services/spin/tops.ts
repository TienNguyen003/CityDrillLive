import { createHash } from "node:crypto";
import type { SpinAvatar, SpinBuffDef, SpinTopPublic, SpinTopStats } from "@vlg/shared";
import { BuffManager } from "./buffs.js";

export const LEVEL_HP_STEP = 0.12;
export const LEVEL_ATK_STEP = 0.1;
export const LEVEL_DEF_STEP = 0.1;
export const MAX_LEVEL = 10;

export interface ResolvedStats {
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  spin_power: number;
  stamina: number;
  weight: number;
  crit_rate: number;
}

export const resolveStats = (stats: Partial<SpinTopStats>, level = 1): ResolvedStats => {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.trunc(level)));
  const hpMult = 1 + (lv - 1) * LEVEL_HP_STEP;
  const atkMult = 1 + (lv - 1) * LEVEL_ATK_STEP;
  const defMult = 1 + (lv - 1) * LEVEL_DEF_STEP;
  return {
    hp: Number(stats.hp ?? 100) * hpMult,
    attack: Number(stats.attack ?? 10) * atkMult,
    defense: Number(stats.defense ?? 8) * defMult,
    speed: Number(stats.speed ?? 1),
    spin_power: Number(stats.spin_power ?? 1),
    stamina: Number(stats.stamina ?? 1),
    weight: Number(stats.weight ?? 1),
    crit_rate: Number(stats.crit_rate ?? 0.08),
  };
};

const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 1 / 6 ? [c, x, 0] : h < 2 / 6 ? [x, c, 0] : h < 3 / 6 ? [0, c, x] : h < 4 / 6 ? [0, x, c] : h < 5 / 6 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
};

const toHex = (value: number): string => Math.round(Math.max(0, Math.min(1, value)) * 255).toString(16).padStart(2, "0");

export const avatarFor = (username: string, displayName: string): SpinAvatar => {
  const digest = createHash("md5").update(username.toLowerCase(), "utf8").digest("hex");
  const seed = Number(BigInt("0x" + digest) % 360n);
  const [r, g, b] = hslToRgb(seed / 360, 0.65, 0.55);
  const words = (displayName || username).split(/\s+/).filter(Boolean);
  const initials = (words.slice(0, 2).map((w) => w[0]).join("") || username.slice(0, 2)).toUpperCase();
  return { initials, color: `#${toHex(r)}${toHex(g)}${toHex(b)}` };
};

export interface TopInit {
  id: string;
  username: string;
  displayName: string;
  typeKey: string;
  typeName: string;
  family: string;
  design: Record<string, unknown>;
  statsCfg: SpinTopStats;
  buffsDefs: Record<string, SpinBuffDef>;
  joinedAt: number;
}

export class TopInstance {
  public id: string;
  public username: string;
  public displayName: string;
  public typeKey: string;
  public typeName: string;
  public family: string;
  public design: Record<string, unknown>;
  public statsCfg: SpinTopStats;
  public buffs: BuffManager;
  public avatar: SpinAvatar;
  public level = 1;
  public joinedAt: number;
  public hp = 100;
  public maxHp = 100;
  public attack = 10;
  public defense = 8;
  public speed = 1;
  public spinPower = 1;
  public stamina = 1;
  public weight = 1;
  public critRate = 0.08;
  public shield = 0;
  public damage = 0;
  public knockouts = 0;
  public eliminatedAt: number | null = null;
  public deathReason = "";
  public lastHitBy: string | null = null;
  public spawned = false;
  public p: [number, number, number] = [0, 0, 0];
  public q: [number, number, number, number] = [0, 0, 0, 1];
  public spinRatio = 1;
  public tilt = 0;
  public highTiltTime = 0;
  public lowSpinTime = 0;
  public champion = false;

  constructor(init: TopInit) {
    this.id = init.id;
    this.username = init.username;
    this.displayName = init.displayName;
    this.typeKey = init.typeKey;
    this.typeName = init.typeName;
    this.family = init.family;
    this.design = init.design;
    this.statsCfg = init.statsCfg;
    this.buffs = new BuffManager(init.buffsDefs);
    this.avatar = avatarFor(init.username, init.displayName);
    this.joinedAt = init.joinedAt;
    const resolved = resolveStats(this.statsCfg, this.level);
    this.hp = this.maxHp = resolved.hp;
    this.attack = resolved.attack;
    this.defense = resolved.defense;
    this.speed = resolved.speed;
    this.spinPower = resolved.spin_power;
    this.stamina = resolved.stamina;
    this.weight = resolved.weight;
    this.critRate = resolved.crit_rate;
  }

  public get alive(): boolean {
    return this.eliminatedAt === null && this.hp > 0;
  }

  public survival(now: number): number {
    const end = this.eliminatedAt ?? now;
    return Math.max(0, end - this.joinedAt);
  }

  public hpPct(): number {
    return Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
  }

  public score(): number {
    return this.hpPct() * 60 + this.damage + this.knockouts * 25;
  }

  private designScale(): { radius: number; height: number } {
    const scale = (this.design.scale ?? {}) as { radius?: number; height?: number };
    return { radius: Number(scale.radius ?? 0.42), height: Number(scale.height ?? 0.34) };
  }

  public radius(): number {
    return this.designScale().radius;
  }

  public height(): number {
    return this.designScale().height;
  }

  /** Tăng cấp và trả về lượng HP nhận thêm. */
  public upgrade(levels = 1): number {
    const oldLevel = this.level;
    this.level = Math.min(MAX_LEVEL, this.level + Math.max(1, levels));
    if (this.level === oldLevel) return 0;
    const resolved = resolveStats(this.statsCfg, this.level);
    const gained = resolved.hp - this.maxHp;
    this.maxHp = resolved.hp;
    this.attack = resolved.attack;
    this.defense = resolved.defense;
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, gained));
    return Math.max(0, gained);
  }

  public eliminate(now: number, reason: string): void {
    if (this.eliminatedAt === null) {
      this.eliminatedAt = now;
      this.deathReason = reason;
    }
  }

  public toPublic(now: number): SpinTopPublic {
    const mods = this.buffs.modifiers();
    return {
      id: this.id,
      username: this.username,
      name: this.displayName,
      avatar: this.avatar,
      type: this.typeKey,
      type_name: this.typeName,
      family: this.family,
      color: String(this.design.glow ?? this.avatar.color),
      level: this.level,
      hp: Math.round(this.hp * 10) / 10,
      max_hp: Math.round(this.maxHp * 10) / 10,
      hp_pct: Math.round(this.hpPct() * 1000) / 1000,
      shield: Math.round(this.shield * 10) / 10,
      alive: this.alive,
      p: this.p.map((v) => Math.round(v * 1000) / 1000) as [number, number, number],
      q: this.q.map((v) => Math.round(v * 10000) / 10000) as [number, number, number, number],
      spin: Math.round(this.spinRatio * 1000) / 1000,
      tilt: Math.round(this.tilt * 1000) / 1000,
      buffs: this.buffs.public(now),
      attack: Math.round(this.attack * mods.attack_mult * 10) / 10,
      defense: Math.round(this.defense * mods.defense_mult * 10) / 10,
      damage: Math.round(this.damage * 10) / 10,
      knockouts: this.knockouts,
      survival: Math.round(this.survival(now) * 10) / 10,
      champion: this.champion,
      reason: this.eliminatedAt !== null ? this.deathReason : "",
    };
  }
}
