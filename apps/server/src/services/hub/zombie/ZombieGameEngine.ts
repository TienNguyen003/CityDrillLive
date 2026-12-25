import {
  GAME_WORLD_HEIGHT,
  GAME_WORLD_WIDTH,
  MAX_PLAYERS,
  MAX_ZOMBIES,
} from "@vlg/shared";
import {
  AttackStyle,
  GamePlayerState,
  GameStatus,
  HubGiftActionType,
  NotificationBanner,
  SurvivorAppearance,
  TikTokEvent,
  ToxicZoneState,
  VisualEffectEvent,
  ZombieGameConfig,
  ZombieState,
  ZombieSurvivalSnapshot,
  ZombieType,
} from "@vlg/shared";
import { upsertPlayerRecord } from "../store.js";
import { BaseService } from './BaseService.js';
import { CombatService } from './CombatService.js';
import { WaveService } from './WaveService.js';
import { ZombieAI } from './ZombieAI.js';

const APPEARANCES: SurvivorAppearance[] = ['wizard', 'royal-legion', 'elf', 'dwarf'];

function mapAppearanceToAttackStyle(appearance: SurvivorAppearance): AttackStyle {
  if (appearance === 'wizard') return 'magic';
  if (appearance === 'elf') return 'ranged';
  return 'melee';
}

export class ZombieGameEngine {
  public status: GameStatus = 'idle';
  public config: ZombieGameConfig = {
    baseMaxHp: 2000,
    targetWaves: 15,
    waveIntervalMs: 3000,
    zombieHpMult: 1,
    zombieDamageMult: 1,
    zombieSpeedMult: 1,
    spawnRateMult: 1,
    maxLevel: 30,
  };

  public readonly baseService = new BaseService(this.config.baseMaxHp);
  public readonly waveService = new WaveService();
  public readonly zombieAI = new ZombieAI();
  public readonly combatService = new CombatService();

  private players = new Map<string, GamePlayerState>();
  private zombies = new Map<string, ZombieState>();
  private toxicZones: ToxicZoneState[] = [];
  private restartAt = 0;
  private static readonly RESTART_DELAY_MS = 8000;

  private readonly baseX = GAME_WORLD_WIDTH / 2;
  private readonly baseY = GAME_WORLD_HEIGHT / 2;

  public start(): void {
    this.reset();
    this.status = 'running';
  }

  public pause(): void {
    if (this.status === 'running') this.status = 'paused';
  }

  public resume(): void {
    if (this.status === 'paused') this.status = 'running';
  }

  public reset(): void {
    this.status = 'idle';
    this.baseService.reset(this.config.baseMaxHp);
    this.waveService.reset();
    this.zombieAI.reset();
    this.combatService.reset();
    this.players.clear();
    this.zombies.clear();
    this.toxicZones = [];
    this.restartAt = 0;
  }

  public updateConfig(partial: Partial<ZombieGameConfig>): ZombieGameConfig {
    this.config = { ...this.config, ...partial };
    if (partial.baseMaxHp !== undefined) {
      this.baseService.maxHp = Math.max(200, partial.baseMaxHp);
      this.baseService.hp = Math.min(this.baseService.hp, this.baseService.maxHp);
    }
    return this.config;
  }

  public setWave(wave: number): void {
    this.waveService.setWave(wave);
  }

  public forceSpawnBoss(): void {
    this.spawnZombie('boss');
  }

  public setPlayerAppearance(userId: string, appearance: SurvivorAppearance): boolean {
    const p = this.players.get(userId);
    if (!p) return false;
    p.appearance = appearance;
    p.attackStyle = mapAppearanceToAttackStyle(appearance);
    return true;
  }

  public spawnPlayer(
    userId: string,
    username: string,
    nickname: string,
    avatarUrl?: string
  ): GamePlayerState | null {
    const existing = this.players.get(userId);
    if (existing) {
      if (!existing.alive) {
        existing.alive = true;
        existing.hp = existing.maxHp;
      }
      return existing;
    }
    if (this.players.size >= MAX_PLAYERS) return null;

    const appearance = APPEARANCES[Math.floor(Math.random() * APPEARANCES.length)] ?? "wizard";
    const angle = Math.random() * Math.PI * 2;
    const dist = 110 + Math.random() * 140;

    // All 4 appearances share identical base stats by default
    const player: GamePlayerState = {
      userId,
      username,
      nickname,
      avatarIndex: APPEARANCES.indexOf(appearance),
      appearance,
      attackStyle: mapAppearanceToAttackStyle(appearance),
      x: Math.max(40, Math.min(GAME_WORLD_WIDTH - 40, this.baseX + Math.cos(angle) * dist)),
      y: Math.max(40, Math.min(GAME_WORLD_HEIGHT - 40, this.baseY + Math.sin(angle) * dist)),
      hp: 150,
      maxHp: 150,
      level: 1,
      exp: 0,
      energy: 0,
      power: 22,
      speed: 115,
      score: 0,
      kills: 0,
      damageDealt: 0,
      contribution: 0,
      alive: true,
    };

    this.players.set(userId, player);
    upsertPlayerRecord(userId, username, nickname, 0, 0, 0, 1, avatarUrl);
    return player;
  }

  public revivePlayer(userId: string): boolean {
    const p = this.players.get(userId);
    if (!p) return false;
    p.alive = true;
    p.hp = p.maxHp;
    return true;
  }

  public kickPlayer(userId: string): void {
    this.players.delete(userId);
  }

  public boostPlayerPower(userId: string, delta: number): void {
    const p = this.players.get(userId);
    if (p) p.power = Math.max(5, p.power + delta);
  }

  public applyAction(
    event: TikTokEvent,
    action: HubGiftActionType,
    power: number,
    emitEffect: (fx: VisualEffectEvent) => void,
    emitBanner: (banner: NotificationBanner) => void
  ): void {
    // After a win/loss, the first viewer event starts the next round immediately.
    if (this.status === 'ended') {
      this.spawnPlayer(event.userId, event.username, event.nickname, event.avatarUrl);
      if (this.players.size > 0) this.startNextRound();
    }
    if (this.status !== 'running') return;

    const player =
      this.players.get(event.userId) ??
      this.spawnPlayer(event.userId, event.username, event.nickname, event.avatarUrl);

    if (!player) return;

    if (event.type === 'gift' || event.type === 'gift-combo') {
      const bonus = event.diamondValue ? event.diamondValue : power;
      player.giftContribution = (player.giftContribution ?? 0) + bonus;
      // Permanent donation buff: gifts make the donor hit harder and survive longer.
      player.power += Math.max(1, Math.round(bonus * 0.04));
      const hpGain = Math.max(2, Math.round(bonus * 0.1));
      player.maxHp += hpGain;
      player.hp = Math.min(player.maxHp, player.hp + hpGain);
      player.contribution = (player.contribution ?? 0) + Math.round(bonus * 0.3);
      player.score += Math.round(bonus * 0.4);
      emitEffect({
        id: `fx-gift-up-${Date.now()}-${player.userId}`,
        type: 'level_up',
        x: player.x,
        y: player.y,
        username: event.username,
        timestamp: Date.now(),
      });
    }

    switch (action) {
      case 'spawn_player':
        emitBanner({
          id: `bn-${Date.now()}-${Math.random()}`,
          text: `${event.username} joined the defense!`,
          username: event.username,
          type: 'info',
          timestamp: Date.now(),
        });
        break;

      case 'add_exp':
        this.combatService.grantExp(player, power, this.config, emitEffect);
        this.baseService.addEnergy(5);
        break;

      case 'add_energy':
        this.baseService.addEnergy(Math.min(15, power / 2));
        player.score += 5;
        player.contribution = (player.contribution ?? 0) + 5;
        break;

      case 'supply_drop':
      case 'heal_player':
        for (const p of this.players.values()) {
          if (p.alive) p.hp = Math.min(p.maxHp, p.hp + power);
        }
        this.baseService.heal(power);
        player.contribution = (player.contribution ?? 0) + 45;
        emitEffect({
          id: `fx-${Date.now()}-${Math.random()}`,
          type: 'supply_drop',
          x: player.x,
          y: player.y,
          username: event.username,
          timestamp: Date.now(),
        });
        emitBanner({
          id: `bn-${Date.now()}-${Math.random()}`,
          text: `${event.username} dropped supplies for the team!`,
          username: event.username,
          type: 'gift',
          timestamp: Date.now(),
        });
        break;

      case 'small_explosion':
      case 'fireball': {
        const radius = 160;
        let kills = 0;
        for (const [zid, z] of this.zombies) {
          if (Math.hypot(z.x - player.x, z.y - player.y) <= radius) {
            z.hp -= power;
            player.damageDealt = (player.damageDealt ?? 0) + power;
            if (z.hp <= 0) {
              this.zombies.delete(zid);
              kills++;
            }
          }
        }
        player.kills += kills;
        player.score += kills * 25 + 20;
        player.contribution = (player.contribution ?? 0) + kills * 25 + 30;
        emitEffect({
          id: `fx-${Date.now()}-${Math.random()}`,
          type: 'explosion',
          x: player.x,
          y: player.y,
          radius,
          username: event.username,
          timestamp: Date.now(),
        });
        break;
      }

      case 'air_support':
      case 'meteor': {
        let kills = 0;
        for (const [zid, z] of this.zombies) {
          z.hp -= power;
          player.damageDealt = (player.damageDealt ?? 0) + power;
          if (z.hp <= 0) {
            this.zombies.delete(zid);
            kills++;
          }
        }
        player.kills += kills;
        player.score += kills * 30 + 100;
        player.contribution = (player.contribution ?? 0) + kills * 35 + 120;
        emitEffect({
          id: `fx-${Date.now()}-${Math.random()}`,
          type: 'air_support',
          x: this.baseX,
          y: this.baseY,
          radius: 400,
          username: event.username,
          timestamp: Date.now(),
        });
        emitBanner({
          id: `bn-${Date.now()}-${Math.random()}`,
          text: `${event.username} called in Air Support!`,
          username: event.username,
          type: 'gift',
          timestamp: Date.now(),
        });
        break;
      }

      case 'spawn_boss':
        this.spawnZombie('boss');
        emitEffect({
          id: `fx-${Date.now()}-${Math.random()}`,
          type: 'boss_spawn',
          x: this.baseX,
          y: 120,
          username: event.username,
          timestamp: Date.now(),
        });
        emitBanner({
          id: `bn-${Date.now()}-${Math.random()}`,
          text: `${event.username} summoned a Boss Zombie!`,
          username: event.username,
          type: 'boss',
          timestamp: Date.now(),
        });
        break;

      case 'revive_player': {
        let revived = 0;
        for (const p of this.players.values()) {
          if (!p.alive && revived < 5) {
            p.alive = true;
            p.hp = p.maxHp;
            revived++;
          }
        }
        if (revived > 0) {
          player.contribution = (player.contribution ?? 0) + revived * 40;
          emitBanner({
            id: `bn-${Date.now()}-${Math.random()}`,
            text: `${event.username} revived ${revived} survivors!`,
            username: event.username,
            type: 'gift',
            timestamp: Date.now(),
          });
        }
        break;
      }

      default:
        this.combatService.grantExp(player, 20, this.config, emitEffect);
        break;
    }
  }

  public tick(
    dtMs: number,
    emitEffect: (fx: VisualEffectEvent) => void,
    emitBanner: (banner: NotificationBanner) => void
  ): void {
    const now = Date.now();

    // Auto-start the next round after the MVP screen (win or loss).
    if (this.status === 'ended' && !this.tryAutoRestart(now)) return;
    if (this.status !== 'running') return;

    this.baseService.tick(dtMs);
    this.toxicZones = this.toxicZones.filter((tz) => tz.expiresAt > now);

    // No zombies until at least one viewer has joined.
    if (this.players.size > 0) {
      this.waveService.tickSpawning(
        dtMs,
        this.zombies.size,
        MAX_ZOMBIES,
        this.config,
        (type) => this.spawnZombie(type),
        (newWave) => {
          emitBanner({
            id: `bn-${now}`,
            text: `Wave ${newWave} incoming!`,
            username: 'SYSTEM',
            type: 'info',
            timestamp: now,
          });
        },
        () => {
          this.status = 'ended';
          this.restartAt = now + ZombieGameEngine.RESTART_DELAY_MS;
          this.recordResults(true);
          emitBanner({
            id: `bn-${now}`,
            text: 'VICTORY! The survivors defended the base!',
            username: 'SYSTEM',
            type: 'victory',
            timestamp: now,
          });
        }
      );
    }

    if (this.status !== 'running') return;

    this.combatService.updateSurvivorsCombat(
      dtMs,
      this.players,
      this.zombies,
      this.toxicZones,
      this.config,
      emitEffect
    );

    this.zombieAI.updateZombies(dtMs, this.zombies, this.players, (dmg) => {
      const destroyed = this.baseService.takeDamage(dmg);
      if (destroyed && this.status === 'running') {
        this.status = 'ended';
        this.restartAt = now + ZombieGameEngine.RESTART_DELAY_MS;
        this.recordResults(false);
        emitBanner({
          id: `bn-${now}`,
          text: 'BASE DESTROYED! Game Over!',
          username: 'SYSTEM',
          type: 'boss',
          timestamp: now,
        });
      }
    });
  }

  private startNextRound(): void {
    this.baseService.reset(this.config.baseMaxHp);
    this.waveService.reset();
    this.zombieAI.reset();
    this.combatService.reset();
    this.zombies.clear();
    this.toxicZones = [];
    for (const p of this.players.values()) {
      p.alive = true;
      p.hp = p.maxHp;
    }
    this.restartAt = 0;
    this.status = 'running';
  }

  /** Starts the next round once the MVP screen timer elapsed. Returns true if a round started. */
  private tryAutoRestart(now: number): boolean {
    if (this.restartAt > 0 && now >= this.restartAt) {
      if (this.players.size > 0) {
        this.startNextRound();
        return true;
      }
      this.restartAt = 0;
    }
    return false;
  }

  private spawnZombie(type: ZombieType): void {
    if (this.zombies.size >= MAX_ZOMBIES) return;
    const z = this.zombieAI.createZombie(type, this.waveService.wave, this.config);
    this.zombies.set(z.id, z);
  }

  private recordResults(won: boolean): void {
    for (const p of this.players.values()) {
      upsertPlayerRecord(p.userId, p.username, p.nickname, p.score, p.kills, won ? 1 : 0, 0);
    }
  }

  public getSnapshot(): ZombieSurvivalSnapshot {
    const playerList = Array.from(this.players.values());
    const leaderboard = [...playerList]
      .sort((a, b) => (b.contribution ?? b.score) - (a.contribution ?? a.score))
      .slice(0, 10);

    return {
      mode: 'zombie-survival',
      status: this.status,
      wave: this.waveService.wave,
      targetWaves: this.config.targetWaves,
      survivalTimeSeconds: Math.floor(this.baseService.survivalTimeMs / 1000),
      baseHp: Math.round(this.baseService.hp),
      baseMaxHp: this.baseService.maxHp,
      baseEnergy: Math.round(this.baseService.energy),
      survivorsAlive: playerList.filter((p) => p.alive).length,
      totalPlayers: playerList.length,
      players: playerList,
      zombies: Array.from(this.zombies.values()),
      toxicZones: this.toxicZones,
      leaderboard,
      winnerTeam: this.status === 'ended' ? this.baseService.hp > 0 : undefined,
      mvp: leaderboard[0] ?? null,
      restartInSeconds:
        this.status === 'ended' && this.restartAt > 0
          ? Math.max(0, Math.ceil((this.restartAt - Date.now()) / 1000))
          : undefined,
      config: this.config,
    };
  }
}
