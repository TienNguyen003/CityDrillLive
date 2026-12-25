import {
  BattleCharacterClass,
  BattleDirection,
  BattleTeamId,
} from "@vlg/shared";
import { CharacterStatsRegistry } from './CharacterStats.js';
import { BattlePlayerRuntime } from './types/index.js';

const CLASS_ORDER: BattleCharacterClass[] = [
  'wizard',
  'royal',
  'elf',
  'dwarf',
  'orc',
  'undead',
  'goblin',
];

export class CharacterManager {
  public readonly statsRegistry = new CharacterStatsRegistry();
  private players = new Map<string, BattlePlayerRuntime>();
  private maxLevel = 15;

  public setMaxLevel(maxLevel: number): void {
    this.maxLevel = Math.max(5, Math.min(50, maxLevel));
  }

  public getMaxLevel(): number {
    return this.maxLevel;
  }

  public clear(): void {
    this.players.clear();
  }

  public get(userId: string): BattlePlayerRuntime | undefined {
    return this.players.get(userId);
  }

  public has(userId: string): boolean {
    return this.players.has(userId);
  }

  public getAll(): BattlePlayerRuntime[] {
    return Array.from(this.players.values());
  }

  public getAlive(): BattlePlayerRuntime[] {
    return this.getAll().filter((p) => p.alive);
  }

  public getSpectators(): BattlePlayerRuntime[] {
    return this.getAll().filter((p) => !p.alive);
  }

  public size(): number {
    return this.players.size;
  }

  public remove(userId: string): boolean {
    return this.players.delete(userId);
  }

  public pickClass(preferred?: BattleCharacterClass): BattleCharacterClass {
    const enabled = this.statsRegistry.getEnabledClasses();
    if (enabled.length === 0) return 'royal';
    if (preferred && enabled.some((c) => c.id === preferred)) {
      return preferred;
    }
    const idx = Math.floor(Math.random() * enabled.length);
    return enabled[idx]!.id;
  }

  public createPlayer(params: {
    userId: string;
    username: string;
    nickname: string;
    x: number;
    y: number;
    preferredClass?: BattleCharacterClass;
    team?: BattleTeamId;
    isTest?: boolean;
  }): BattlePlayerRuntime {
    // Enforce 1 character per TikTok account
    const existing = this.players.get(params.userId);
    if (existing) return existing;

    const classId = this.pickClass(params.preferredClass);
    const cfg = this.statsRegistry.get(classId);
    const avatarIndex = Math.max(0, CLASS_ORDER.indexOf(classId));
    const directions: BattleDirection[] = ['down', 'left', 'right', 'up'];

    const player: BattlePlayerRuntime = {
      userId: params.userId,
      username: params.username,
      nickname: params.nickname,
      avatarIndex,
      characterClass: classId,
      attackStyle: cfg.attackStyle,
      direction: directions[Math.floor(Math.random() * directions.length)],
      aiState: 'SEARCH_TARGET',
      x: params.x,
      y: params.y,
      vx: 0,
      vy: 0,
      hp: cfg.hp,
      maxHp: cfg.hp,
      attack: cfg.attack,
      defense: cfg.defense,
      attackSpeed: cfg.attackSpeed,
      attackRange: cfg.attackRange,
      critChance: cfg.critChance,
      critDamage: cfg.critDamage,
      shieldHp: 0,
      level: 1,
      exp: 0,
      energy: 25,
      power: cfg.attack,
      speed: cfg.speed,
      score: 0,
      kills: 0,
      assists: 0,
      damageDealt: 0,
      healingDone: 0,
      contribution: 0,
      giftContribution: 0,
      survivalTimeSeconds: 0,
      mvpScore: 0,
      isTest: Boolean(params.isTest),
      alive: true,
      team: params.team,
      targetId: null,
      nextAiThinkAt: 0,
      dodgeCooldownUntil: 0,
      healCooldownUntil: 0,
      skillCooldowns: {},
      poisonTickAt: 0,
      poisonDamage: 0,
      damageContributors: new Map<string, number>(),
      joinedAt: Date.now(),
      retreatUntil: 0,
      stuckCounter: 0,
      lastX: params.x,
      lastY: params.y,
    };

    this.players.set(params.userId, player);
    return player;
  }

  public grantExp(player: BattlePlayerRuntime, amount: number): boolean {
    if (!player.alive || amount <= 0) return false;
    if (player.level >= this.maxLevel) return false;

    player.exp += amount;
    let leveledUp = false;
    while (player.level < this.maxLevel) {
      const needed = player.level * 100;
      if (player.exp < needed) break;
      player.exp -= needed;
      player.level += 1;
      player.maxHp += 18;
      player.hp = Math.min(player.maxHp, player.hp + 25);
      player.attack = (player.attack ?? player.power) + 3;
      player.power = player.attack;
      player.defense = (player.defense ?? 5) + 1;
      player.score += 40;
      leveledUp = true;
    }
    return leveledUp;
  }
}
