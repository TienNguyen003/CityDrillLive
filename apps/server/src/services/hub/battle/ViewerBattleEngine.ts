import { DEFAULT_BATTLE_MATCH_CONFIG, MAX_PLAYERS } from "@vlg/shared";
import {
  BattleAwardsSummary,
  BattleCharacterClass,
  BattleMapId,
  BattleMatchConfig,
  BattleSkillId,
  BattleSubMode,
  BattleTeamId,
  GamePlayerState,
  GameStatus,
  HubGiftActionType,
  NotificationBanner,
  SafeZoneConfig,
  TikTokEvent,
  ViewerBattleSnapshot,
  VisualEffectEvent,
} from "@vlg/shared";
import { upsertPlayerRecord } from "../store.js";
import { BattleAI } from './BattleAI.js';
import { BossManager } from './BossManager.js';
import { CharacterManager } from './CharacterManager.js';
import { CombatEngine } from './CombatEngine.js';
import { MatchManager } from './MatchManager.js';
import { ProjectileManager } from './ProjectileManager.js';
import { RankingManager } from './RankingManager.js';
import { SafeZoneManager } from './SafeZoneManager.js';
import { SkillEngine } from './SkillEngine.js';
import { SpectatorManager } from './SpectatorManager.js';
import { TeamManager } from './TeamManager.js';
import { BattlePlayerRuntime, BattleTickCallbacks } from './types/index.js';

export class ViewerBattleEngine {
  public status: GameStatus = 'idle';
  public config: BattleMatchConfig = {
    ...DEFAULT_BATTLE_MATCH_CONFIG,
    safeZone: { ...DEFAULT_BATTLE_MATCH_CONFIG.safeZone },
  };

  public readonly characterManager = new CharacterManager();
  public readonly matchManager = new MatchManager();
  public readonly combatEngine = new CombatEngine();
  public readonly skillEngine = new SkillEngine();
  public readonly projectileManager = new ProjectileManager();
  public readonly battleAI = new BattleAI();
  public readonly safeZoneManager = new SafeZoneManager();
  public readonly teamManager = new TeamManager();
  public readonly bossManager = new BossManager();
  public readonly spectatorManager = new SpectatorManager();
  public readonly rankingManager = new RankingManager();

  private winners: GamePlayerState[] = [];
  private awards: BattleAwardsSummary | undefined;
  private matchStartedAt = 0;
  private elapsedSeconds = 0;
  private lastTickCallbacks: BattleTickCallbacks | null = null;
  private nextRoundAt = 0;
  private carriedPlayers: GamePlayerState[] = [];
  private static readonly ENDLESS_RESTART_DELAY_MS = 5000;

  private get isEndless(): boolean {
    return this.config.subMode === 'endless';
  }

  public get subMode(): BattleSubMode {
    return this.config.subMode;
  }

  public set subMode(mode: BattleSubMode) {
    this.config.subMode = mode;
  }

  public get mapId(): BattleMapId {
    return this.config.mapId;
  }

  public setMap(mapId: BattleMapId): void {
    this.config.mapId = mapId;
    this.matchManager.setMap(mapId);
  }

  public updateConfig(patch: Partial<BattleMatchConfig>): BattleMatchConfig {
    if (patch.mapId && patch.mapId !== this.config.mapId) {
      this.setMap(patch.mapId);
    }
    if (patch.teamCount) {
      this.teamManager.setTeamCount(patch.teamCount);
    }
    if (typeof patch.allowRevive === 'boolean') {
      this.spectatorManager.setAllowRevive(patch.allowRevive);
    }
    if (typeof patch.maxLevel === 'number') {
      this.characterManager.setMaxLevel(patch.maxLevel);
    }
    if (patch.safeZone) {
      this.safeZoneManager.updateConfig(patch.safeZone);
    }

    this.config = {
      ...this.config,
      ...patch,
      maxPlayers: Math.max(2, Math.min(MAX_PLAYERS, patch.maxPlayers ?? this.config.maxPlayers)),
      safeZone: this.safeZoneManager.config,
    };
    return this.config;
  }

  public updateSafeZoneConfig(patch: Partial<SafeZoneConfig>): SafeZoneConfig {
    const updated = this.safeZoneManager.updateConfig(patch);
    this.config.safeZone = updated;
    return updated;
  }

  public start(subMode: BattleSubMode = this.config.subMode, mapId: BattleMapId = this.config.mapId): void {
    this.reset();
    this.config.subMode = subMode;
    this.setMap(mapId);
    this.teamManager.setTeamCount(this.config.teamCount);
    this.spectatorManager.setAllowRevive(this.config.allowRevive);
    this.characterManager.setMaxLevel(this.config.maxLevel);

    this.safeZoneManager.reset({
      ...this.config.safeZone,
      enabled: subMode === 'last-man-standing' && this.config.safeZone.enabled,
    });

    this.status = 'running';
    this.matchStartedAt = Date.now();
    this.elapsedSeconds = 0;

    if (subMode === 'boss-battle') {
      const layout = this.matchManager.getLayout();
      this.bossManager.spawnBoss(layout.centerX, layout.centerY, this.matchStartedAt, 1);
    }
  }

  public pause(): void {
    if (this.status === 'running') this.status = 'paused';
  }

  public resume(): void {
    if (this.status === 'paused') this.status = 'running';
  }

  public reset(): void {
    this.status = 'idle';
    this.characterManager.clear();
    this.combatEngine.reset();
    this.projectileManager.clear();
    this.bossManager.reset();
    this.safeZoneManager.reset();
    this.winners = [];
    this.awards = undefined;
    this.elapsedSeconds = 0;
    this.nextRoundAt = 0;
    this.carriedPlayers = [];
  }

  public spawnPlayer(
    userId: string,
    username: string,
    nickname: string,
    avatarUrl?: string,
    preferredClass?: BattleCharacterClass,
    isTest = false,
    countAsNewJoin = true
  ): GamePlayerState | null {
    const existing = this.characterManager.get(userId);
    if (existing) return existing;
    if (this.characterManager.size() >= this.config.maxPlayers) return null;
    if (this.status === 'ended' || (!this.config.allowLateJoin && this.elapsedSeconds > 15)) {
      return null;
    }

    const sz = this.safeZoneManager.getState();
    const spawn = this.matchManager.findSafeSpawnPoint(
      this.characterManager.getAll(),
      sz.radius,
      sz.x,
      sz.y
    );

    const team =
      this.config.subMode === 'team'
        ? this.teamManager.assignBalancedTeam(this.characterManager.getAll())
        : undefined;

    const player = this.characterManager.createPlayer({
      userId,
      username,
      nickname,
      x: spawn.x,
      y: spawn.y,
      preferredClass,
      team,
      isTest,
    });

    if (!isTest && countAsNewJoin) {
      upsertPlayerRecord(userId, username, nickname, 0, 0, 0, 1, avatarUrl);
    }

    if (countAsNewJoin) {
      this.lastTickCallbacks?.emitBattleEvent?.('battle:playerJoined', {
        userId: player.userId,
        username: player.username,
        characterClass: player.characterClass,
        team: player.team,
      });
    }

    return player;
  }

  public kickPlayer(userId: string): boolean {
    return this.characterManager.remove(userId);
  }

  public boostPlayerPower(userId: string, delta: number): boolean {
    const player = this.characterManager.get(userId);
    if (!player) return false;
    player.attack = Math.max(5, (player.attack ?? player.power) + delta);
    player.power = player.attack;
    return true;
  }

  public revivePlayer(userId: string, force = false): GamePlayerState | null {
    const revived = this.spectatorManager.revivePlayer({
      userId,
      subMode: this.config.subMode,
      characterManager: this.characterManager,
      matchManager: this.matchManager,
      safeZoneManager: this.safeZoneManager,
      force,
    });
    if (revived) {
      this.lastTickCallbacks?.emitBattleEvent?.('battle:playerRevived', {
        userId: revived.userId,
        username: revived.username,
      });
    }
    return revived;
  }

  public forceWinner(userId: string): boolean {
    const player = this.characterManager.get(userId);
    if (!player) return false;
    for (const other of this.characterManager.getAlive()) {
      if (other.userId !== userId) {
        other.alive = false;
        other.aiState = 'SPECTATOR';
        other.hp = 0;
      }
    }
    player.alive = true;
    this.finishMatch([player], player.team ?? null, Date.now());
    return true;
  }

  public applyAction(
    event: TikTokEvent,
    action: HubGiftActionType,
    power: number,
    emitEffect: (fx: VisualEffectEvent) => void,
    emitBanner: (banner: NotificationBanner) => void
  ): void {
    // Endless: a viewer event during the MVP screen starts the next round right away.
    if (this.status === 'ended' && this.isEndless) {
      this.startNextEndlessRound();
    }
    if (this.status === 'idle') this.start(this.config.subMode, this.config.mapId);
    if (this.status !== 'running') return;

    const isTest = event.id.startsWith('test-') || event.id.startsWith('stress-');
    const player =
      this.characterManager.get(event.userId) ??
      this.spawnPlayer(event.userId, event.username, event.nickname, event.avatarUrl, undefined, isTest);

    if (!player) return;

    const now = Date.now();
    const runtime = this.characterManager.get(player.userId)!;
    const callbacks: BattleTickCallbacks = { emitEffect, emitBanner };

    const giftBonus = event.diamondValue ? event.diamondValue : power;
    if (event.type === 'gift' || event.type === 'gift-combo') {
      runtime.giftContribution = (runtime.giftContribution ?? 0) + giftBonus;
      runtime.score += Math.round(giftBonus * 0.5);
      // Permanent donation buff for the round: gifts make the donor stronger.
      const atkGain = Math.max(1, Math.round(giftBonus * 0.04));
      runtime.attack = (runtime.attack ?? runtime.power) + atkGain;
      runtime.power = runtime.attack;
      const hpGain = Math.max(2, Math.round(giftBonus * 0.12));
      runtime.maxHp += hpGain;
      runtime.hp = Math.min(runtime.maxHp, runtime.hp + hpGain);
      emitEffect({
        id: `fx-gift-up-${now}-${runtime.userId}`,
        type: 'level_up',
        x: runtime.x,
        y: runtime.y,
        radius: 56,
        username: event.username,
        label: `+${atkGain} ATK`,
        timestamp: now,
      });
    }

    const castSkillFromEvent = (skillId: BattleSkillId, label: string) => {
      const target = runtime.targetId ? this.characterManager.get(runtime.targetId) ?? null : null;
      this.skillEngine.executeSkill({
        caster: runtime,
        skillId,
        targetPlayer: target,
        boss: this.bossManager.getBoss(),
        now,
        freeCast: true,
        // Bigger gifts hit harder, like Game 1 where power scales the effect.
        powerBonus: Math.round(power * 0.6),
        characterManager: this.characterManager,
        matchManager: this.matchManager,
        combatEngine: this.combatEngine,
        projectileManager: this.projectileManager,
        callbacks,
        onEliminated: (victim, killer) => this.handleElimination(victim, killer, now, callbacks),
      });
      emitBanner({
        id: `bn-${now}-${Math.random().toString(36).slice(2, 6)}`,
        text: `${event.username} activated ${label}!`,
        username: event.username,
        type: 'gift',
        timestamp: now,
      });
    };

    const summonBossFromGift = () => {
      const current = this.bossManager.getBoss();
      if (current && current.hp > 0) {
        // Already a boss on the field: turn the donation into a meteor instead.
        castSkillFromEvent('meteor', event.giftName ?? 'METEOR');
        return;
      }
      const layout = this.matchManager.getLayout();
      const boss = this.bossManager.spawnBoss(layout.centerX, layout.centerY, now, 0.6);
      emitEffect({
        id: `fx-boss-summon-${now}`,
        type: 'boss_spawn',
        x: boss.x,
        y: boss.y,
        radius: 160,
        username: event.username,
        label: 'ABYSSAL OVERLORD',
        timestamp: now,
      });
      emitBanner({
        id: `bn-boss-summon-${now}`,
        text: `${event.username} summoned the Abyssal Overlord!`,
        username: event.username,
        type: 'boss',
        timestamp: now,
      });
    };

    switch (action) {
      case 'spawn_player':
        emitBanner({
          id: `bn-join-${now}`,
          text: `${event.username} entered as ${runtime.characterClass?.toUpperCase()}!`,
          username: event.username,
          type: 'info',
          timestamp: now,
        });
        break;
      case 'add_exp':
        if (this.characterManager.grantExp(runtime, power)) {
          this.combatEngine.emitLevelUp(runtime, now, callbacks);
        }
        break;
      case 'add_energy':
        runtime.energy = Math.min(100, runtime.energy + power);
        break;
      case 'heal_player':
        this.combatEngine.healPlayer(runtime, power, now, callbacks);
        emitEffect({
          id: `fx-heal-${now}`,
          type: 'heal',
          x: runtime.x,
          y: runtime.y,
          radius: 48,
          username: event.username,
          label: 'HEAL',
          timestamp: now,
        });
        break;
      case 'heal_base':
      case 'supply_drop':
        // Team support: heal every survivor, like Game 1's supply drop.
        for (const p of this.characterManager.getAlive()) {
          this.combatEngine.healPlayer(p, power, now, callbacks, runtime);
        }
        emitEffect({
          id: `fx-supply-${now}`,
          type: 'supply_drop',
          x: runtime.x,
          y: runtime.y,
          radius: 90,
          username: event.username,
          label: 'SUPPLY DROP',
          timestamp: now,
        });
        break;
      case 'attack_boost':
      case 'rage':
        castSkillFromEvent('rage', event.giftName ?? 'RAGE');
        break;
      case 'shield':
        castSkillFromEvent('shield', event.giftName ?? 'SHIELD');
        break;
      case 'fireball':
      case 'small_explosion':
        castSkillFromEvent('fireball', event.giftName ?? 'FIREBALL');
        break;
      case 'thunder':
        castSkillFromEvent('thunder', event.giftName ?? 'THUNDER');
        break;
      case 'spawn_boss':
        summonBossFromGift();
        break;
      case 'meteor':
      case 'air_support':
        castSkillFromEvent('meteor', event.giftName ?? 'METEOR');
        break;
      case 'revive_player':
        if (!runtime.alive) {
          this.revivePlayer(runtime.userId, true);
          emitBanner({
            id: `bn-rev-${now}`,
            text: `${event.username} has been REVIVED!`,
            username: event.username,
            type: 'gift',
            timestamp: now,
          });
        } else {
          this.combatEngine.healPlayer(runtime, 80, now, callbacks);
        }
        break;
    }
  }

  public tick(
    dtMs: number,
    emitEffect: (fx: VisualEffectEvent) => void,
    emitBanner: (banner: NotificationBanner) => void,
    emitBattleEvent?: (eventName: string, payload: unknown) => void
  ): void {
    const callbacks: BattleTickCallbacks = { emitEffect, emitBanner, emitBattleEvent };
    this.lastTickCallbacks = callbacks;

    const now = Date.now();

    // Endless: auto-start the next round after the MVP screen delay.
    if (this.status === 'ended' && this.isEndless && this.nextRoundAt > 0 && now >= this.nextRoundAt) {
      if (this.carriedPlayers.length > 0 || this.characterManager.size() > 0) {
        this.startNextEndlessRound();
      } else {
        this.nextRoundAt = 0;
      }
    }

    if (this.status !== 'running') return;

    const dtSec = dtMs / 1000;
    this.elapsedSeconds = Math.floor((now - this.matchStartedAt) / 1000);

    // Update survival time for alive players
    for (const p of this.characterManager.getAlive()) {
      p.survivalTimeSeconds = Math.floor((now - p.joinedAt) / 1000);
    }

    // 1. Safe Zone (only when explicitly enabled)
    this.safeZoneManager.update({
      dtMs,
      now,
      active: this.config.safeZone.enabled,
      characterManager: this.characterManager,
      matchManager: this.matchManager,
      combatEngine: this.combatEngine,
      callbacks,
      onEliminated: (victim, killer) => this.handleElimination(victim, killer, now, callbacks),
    });

    // 2. Boss AI (Boss Battle or a boss summoned by a gift)
    if (this.config.subMode === 'boss-battle' || this.bossManager.getBoss()) {
      this.bossManager.update({
        dtSec,
        now,
        characterManager: this.characterManager,
        matchManager: this.matchManager,
        combatEngine: this.combatEngine,
        callbacks,
        onEliminated: (victim, killer) => this.handleElimination(victim, killer, now, callbacks),
      });
    }

    // 3. Auto Battle AI (Spatial Grid + State Machine)
    this.battleAI.updateAll({
      dtSec,
      now,
      characterManager: this.characterManager,
      matchManager: this.matchManager,
      combatEngine: this.combatEngine,
      skillEngine: this.skillEngine,
      projectileManager: this.projectileManager,
      safeZoneManager: this.safeZoneManager,
      boss: this.bossManager.getBoss(),
      isBossMode: this.config.subMode === 'boss-battle',
      callbacks,
      onEliminated: (victim, killer) => this.handleElimination(victim, killer, now, callbacks),
    });

    // 4. Projectiles
    this.projectileManager.update({
      dtSec,
      now,
      characterManager: this.characterManager,
      matchManager: this.matchManager,
      combatEngine: this.combatEngine,
      boss: this.bossManager.getBoss(),
      callbacks,
      onEliminated: (victim, killer) => this.handleElimination(victim, killer, now, callbacks),
    });

    // 5. Win / End Conditions
    this.checkMatchCompletion(now, callbacks);
  }

  private handleElimination(
    victim: BattlePlayerRuntime,
    killer: BattlePlayerRuntime | null | undefined,
    now: number,
    callbacks: BattleTickCallbacks
  ): void {
    victim.aiState = 'SPECTATOR';
    callbacks.emitBanner({
      id: `elim-${victim.userId}-${now}`,
      text: killer
        ? `${killer.username} eliminated ${victim.username}!`
        : `${victim.username} was eliminated!`,
      username: killer?.username ?? victim.username,
      type: 'kill',
      timestamp: now,
    });
    callbacks.emitBattleEvent?.('battle:playerEliminated', {
      userId: victim.userId,
      username: victim.username,
      killerId: killer?.userId,
      killerUsername: killer?.username,
    });
    if (killer) {
      callbacks.emitBattleEvent?.('battle:kill', {
        killerId: killer.userId,
        killerUsername: killer.username,
        victimId: victim.userId,
        victimUsername: victim.username,
      });
    }
  }

  private checkMatchCompletion(now: number, callbacks: BattleTickCallbacks): void {
    const allPlayers = this.characterManager.getAll();
    if (allPlayers.length === 0) return;

    const alive = this.characterManager.getAlive();

    if (this.config.subMode === 'boss-battle') {
      const boss = this.bossManager.getBoss();
      if (boss && boss.hp <= 0) {
        const top3 = this.rankingManager.getLeaderboard(allPlayers, 3);
        this.finishMatch(top3, null, now, callbacks);
        return;
      }
      if (alive.length === 0 && allPlayers.length > 0) {
        this.finishMatch([], null, now, callbacks);
        return;
      }
    } else if (this.config.subMode === 'team') {
      if (allPlayers.length >= 2) {
        const aliveTeams = new Set(alive.map((p) => p.team).filter(Boolean));
        if (aliveTeams.size === 1 && alive.length > 0) {
          const winningTeam = Array.from(aliveTeams)[0] as BattleTeamId;
          const teamWinners = this.rankingManager.getLeaderboard(
            allPlayers.filter((p) => p.team === winningTeam),
            3
          );
          this.finishMatch(teamWinners, winningTeam, now, callbacks);
          return;
        }
      }
    } else {
      // solo & last-man-standing
      if (allPlayers.length >= 2 && alive.length <= 1) {
        this.finishMatch(alive.length === 1 ? [alive[0]!] : [], null, now, callbacks);
        return;
      }
    }

    // Time limit check if configured
    if (this.config.matchDurationSeconds > 0 && this.elapsedSeconds >= this.config.matchDurationSeconds) {
      const top = this.rankingManager.getLeaderboard(allPlayers, 3);
      this.finishMatch(top, top[0]?.team ?? null, now, callbacks);
    }
  }

  private finishMatch(
    winners: GamePlayerState[],
    winningTeam: BattleTeamId | null,
    now: number,
    callbacks?: BattleTickCallbacks
  ): void {
    this.status = 'ended';
    this.winners = winners;
    const allPlayers = this.characterManager.getAll();
    this.awards = this.rankingManager.buildAwards(
      allPlayers,
      winners,
      this.combatEngine.getEliminationOrder(),
      winningTeam
    );

    for (const p of allPlayers) {
      if (!p.isTest) {
        const isWin = winners.some((w) => w.userId === p.userId) ? 1 : 0;
        upsertPlayerRecord(p.userId, p.username, p.nickname, p.score, p.kills, isWin, 0);
      }
    }

    const cb = callbacks ?? this.lastTickCallbacks;
    const championName = winners[0]?.username ?? (winningTeam ? `Team ${winningTeam.toUpperCase()}` : 'Boss');
    cb?.emitBanner({
      id: `win-${now}`,
      text: `${championName} WINS VIEWER BATTLE!`,
      username: championName,
      type: 'victory',
      timestamp: now,
    });
    cb?.emitBattleEvent?.('battle:winner', {
      winners,
      awards: this.awards,
      winningTeam,
    });

    if (this.isEndless) {
      // Carry the MVP / winner into the next round so fighting can resume immediately.
      const carry = new Map<string, GamePlayerState>();
      for (const w of winners) carry.set(w.userId, w);
      if (this.awards?.mvp) carry.set(this.awards.mvp.userId, this.awards.mvp);
      this.carriedPlayers = Array.from(carry.values());
      this.nextRoundAt = now + ViewerBattleEngine.ENDLESS_RESTART_DELAY_MS;
    }
  }

  private startNextEndlessRound(): void {
    const carry = this.carriedPlayers;
    this.reset();
    this.config.subMode = 'endless';
    this.safeZoneManager.reset({ ...this.config.safeZone, enabled: false });
    this.status = 'running';
    this.matchStartedAt = Date.now();
    this.elapsedSeconds = 0;

    for (const c of carry) {
      this.spawnPlayer(c.userId, c.username, c.nickname, undefined, c.characterClass, c.isTest, false);
    }
  }

  public getSnapshot(): ViewerBattleSnapshot {
    const allPlayers = this.characterManager.getAll();
    const alive = allPlayers.filter((p) => p.alive);
    const sz = this.safeZoneManager.getState();

    // Strip internal AI fields for lean network snapshot
    const serializedPlayers: GamePlayerState[] = allPlayers.map((p) => ({
      userId: p.userId,
      username: p.username,
      nickname: p.nickname,
      avatarIndex: p.avatarIndex,
      characterClass: p.characterClass,
      attackStyle: p.attackStyle,
      direction: p.direction,
      aiState: p.aiState,
      x: Math.round(p.x),
      y: Math.round(p.y),
      vx: Math.round(p.vx ?? 0),
      vy: Math.round(p.vy ?? 0),
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      shieldHp: Math.round(p.shieldHp ?? 0),
      level: p.level,
      exp: p.exp,
      energy: Math.round(p.energy),
      power: p.power,
      speed: p.speed,
      score: p.score,
      kills: p.kills,
      assists: p.assists,
      damageDealt: p.damageDealt,
      healingDone: p.healingDone,
      giftContribution: p.giftContribution,
      survivalTimeSeconds: p.survivalTimeSeconds,
      mvpScore: p.mvpScore,
      isTest: p.isTest,
      alive: p.alive,
      team: p.team,
      shieldUntil: p.shieldUntil,
      rageUntil: p.rageUntil,
      poisonUntil: p.poisonUntil,
      lastAttackAt: p.lastAttackAt,
    }));

    const remainingSeconds =
      this.config.matchDurationSeconds > 0
        ? Math.max(0, this.config.matchDurationSeconds - this.elapsedSeconds)
        : undefined;

    return {
      mode: 'viewer-battle',
      subMode: this.config.subMode,
      mapId: this.config.mapId,
      status: this.status,
      elapsedSeconds: this.elapsedSeconds,
      remainingSeconds,
      safeZone: sz,
      arenaRadius: sz.radius,
      maxArenaRadius: sz.maxRadius,
      aliveCount: alive.length,
      spectatorCount: allPlayers.length - alive.length,
      totalPlayers: allPlayers.length,
      players: serializedPlayers,
      projectiles: this.projectileManager.getAll().map((pr) => ({
        id: pr.id,
        ownerId: pr.ownerId,
        team: pr.team,
        kind: pr.kind,
        x: Math.round(pr.x),
        y: Math.round(pr.y),
        vx: Math.round(pr.vx),
        vy: Math.round(pr.vy),
        radius: pr.radius,
        damage: pr.damage,
        expiresAt: pr.expiresAt,
      })),
      boss: this.bossManager.getBoss(),
      leaderboard: this.rankingManager.getLeaderboard(allPlayers, 10),
      teamRankings: this.config.subMode === 'team' ? this.teamManager.getRankings(allPlayers) : undefined,
      winners: this.winners,
      awards: this.awards,
      nextRoundInSeconds:
        this.isEndless && this.status === 'ended' && this.nextRoundAt > 0
          ? Math.max(0, Math.ceil((this.nextRoundAt - Date.now()) / 1000))
          : undefined,
      config: this.config,
    };
  }
}
