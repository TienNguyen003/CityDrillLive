import { BattleBossState, BattleDirection } from "@vlg/shared";
import { CharacterManager } from './CharacterManager.js';
import { CombatEngine } from './CombatEngine.js';
import { MatchManager } from './MatchManager.js';
import { ProjectileManager } from './ProjectileManager.js';
import { SafeZoneManager } from './SafeZoneManager.js';
import { SkillEngine } from './SkillEngine.js';
import { BattlePlayerRuntime, BattleTickCallbacks } from './types/index.js';

export class SpatialGrid {
  private readonly cellSize = 120;
  private buckets = new Map<string, BattlePlayerRuntime[]>();

  public rebuild(players: BattlePlayerRuntime[]): void {
    this.buckets.clear();
    for (const p of players) {
      if (!p.alive) continue;
      const cx = Math.floor(p.x / this.cellSize);
      const cy = Math.floor(p.y / this.cellSize);
      const key = `${cx},${cy}`;
      let list = this.buckets.get(key);
      if (!list) {
        list = [];
        this.buckets.set(key, list);
      }
      list.push(p);
    }
  }

  public queryRadius(x: number, y: number, radius: number): BattlePlayerRuntime[] {
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCy = Math.floor((y - radius) / this.cellSize);
    const maxCy = Math.floor((y + radius) / this.cellSize);
    const out: BattlePlayerRuntime[] = [];

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const list = this.buckets.get(`${cx},${cy}`);
        if (list) out.push(...list);
      }
    }
    return out;
  }
}

export class BattleAI {
  private readonly spatialGrid = new SpatialGrid();

  public updateAll(params: {
    dtSec: number;
    now: number;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    combatEngine: CombatEngine;
    skillEngine: SkillEngine;
    projectileManager: ProjectileManager;
    safeZoneManager: SafeZoneManager;
    boss: BattleBossState | null;
    isBossMode: boolean;
    callbacks: BattleTickCallbacks;
    onEliminated: (victim: BattlePlayerRuntime, killer?: BattlePlayerRuntime | null) => void;
  }): void {
    const {
      dtSec,
      now,
      characterManager,
      matchManager,
      combatEngine,
      skillEngine,
      projectileManager,
      safeZoneManager,
      boss,
      isBossMode,
      callbacks,
      onEliminated,
    } = params;

    const alive = characterManager.getAlive();
    this.spatialGrid.rebuild(alive);

    for (const player of alive) {
      // 1. Poison DoT check
      if ((player.poisonUntil ?? 0) > now && now >= player.poisonTickAt) {
        player.poisonTickAt = now + 900;
        const poisoner = player.poisonOwnerId ? characterManager.get(player.poisonOwnerId) ?? null : null;
        combatEngine.applyDamageToPlayer({
          attacker: poisoner,
          target: player,
          rawDamage: player.poisonDamage || 5,
          isDot: true,
          now,
          characterManager,
          matchManager,
          callbacks,
          onEliminated,
        });
        if (!player.alive) continue;
      }

      // 2. AI decision interval throttling (every ~160ms)
      if (now >= player.nextAiThinkAt) {
        player.nextAiThinkAt = now + 140 + Math.floor(Math.random() * 80);
        this.think({
          player,
          alive,
          now,
          characterManager,
          skillEngine,
          safeZoneManager,
          boss,
          isBossMode,
        });
      }

      // 3. Movement & Action execution every fixed tick
      this.act({
        player,
        dtSec,
        now,
        characterManager,
        matchManager,
        combatEngine,
        skillEngine,
        projectileManager,
        safeZoneManager,
        boss,
        isBossMode,
        callbacks,
        onEliminated,
      });
    }
  }

  private think(params: {
    player: BattlePlayerRuntime;
    alive: BattlePlayerRuntime[];
    now: number;
    characterManager: CharacterManager;
    skillEngine: SkillEngine;
    safeZoneManager: SafeZoneManager;
    boss: BattleBossState | null;
    isBossMode: boolean;
  }): void {
    const { player, alive, now, characterManager, skillEngine, safeZoneManager, boss, isBossMode } = params;

    // Check if outside or near edge of Safe Zone (only when Safe Zone is enabled)
    const sz = safeZoneManager.getState();
    if (sz.enabled) {
      const distFromZoneCenter = Math.hypot(player.x - sz.x, player.y - sz.y);
      if (distFromZoneCenter > sz.radius * 0.92) {
        player.aiState = 'RETREAT';
        player.retreatUntil = now + 800;
        return;
      }
    }

    // Low HP: try heal or dodge or brief retreat
    const hpRatio = player.hp / Math.max(1, player.maxHp);
    if (hpRatio < 0.3 && now >= player.healCooldownUntil && player.energy >= 25) {
      player.aiState = 'USE_SKILL';
      return;
    }
    if (hpRatio < 0.25 && now >= player.dodgeCooldownUntil) {
      player.aiState = 'DODGE';
      player.dodgeCooldownUntil = now + 4500;
      return;
    }

    if (isBossMode && boss && boss.hp > 0) {
      const distBoss = Math.hypot(boss.x - player.x, boss.y - player.y);
      const range = player.attackRange ?? 45;
      player.aiState = distBoss <= range + 34 ? 'ATTACK' : 'CHASE_TARGET';
      return;
    }

    // Validate cached target
    let target = player.targetId ? characterManager.get(player.targetId) : undefined;
    if (!target || !target.alive || (player.team && target.team === player.team)) {
      target = this.findBestTarget(player, alive);
      player.targetId = target?.userId ?? null;
    }

    if (!target) {
      player.aiState = 'SEARCH_TARGET';
      return;
    }

    const dist = Math.hypot(target.x - player.x, target.y - player.y);
    const range = player.attackRange ?? 45;

    // Check if a skill is ready and in range
    const cfg = characterManager.statsRegistry.get(player.characterClass ?? 'royal');
    const readySkill = cfg.skills.find((sid) => skillEngine.canCast(player, sid, now));
    if (readySkill && dist <= 220 && Math.random() < 0.45) {
      player.aiState = 'USE_SKILL';
      return;
    }

    player.aiState = dist <= range ? 'ATTACK' : 'CHASE_TARGET';
  }

  private findBestTarget(
    player: BattlePlayerRuntime,
    alive: BattlePlayerRuntime[]
  ): BattlePlayerRuntime | undefined {
    // Fast spatial query first (600px), then fallback to full-map scan
    const localCandidates = this.spatialGrid.queryRadius(player.x, player.y, 600);
    const pool = localCandidates.length > 1 ? localCandidates : alive;

    let best: BattlePlayerRuntime | undefined;
    let bestScore = Infinity;

    for (const other of pool) {
      if (other.userId === player.userId || !other.alive) continue;
      if (player.team && other.team && player.team === other.team) continue;

      const dist = Math.hypot(other.x - player.x, other.y - player.y);
      const lowHpBonus = (other.hp / Math.max(1, other.maxHp)) * 60;
      const score = dist + lowHpBonus;
      if (score < bestScore) {
        bestScore = score;
        best = other;
      }
    }
    return best;
  }

  private act(params: {
    player: BattlePlayerRuntime;
    dtSec: number;
    now: number;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    combatEngine: CombatEngine;
    skillEngine: SkillEngine;
    projectileManager: ProjectileManager;
    safeZoneManager: SafeZoneManager;
    boss: BattleBossState | null;
    isBossMode: boolean;
    callbacks: BattleTickCallbacks;
    onEliminated: (victim: BattlePlayerRuntime, killer?: BattlePlayerRuntime | null) => void;
  }): void {
    const {
      player,
      dtSec,
      now,
      characterManager,
      matchManager,
      combatEngine,
      skillEngine,
      projectileManager,
      safeZoneManager,
      boss,
      isBossMode,
      callbacks,
      onEliminated,
    } = params;

    const target = player.targetId ? characterManager.get(player.targetId) ?? null : null;
    const sz = safeZoneManager.getState();

    let moveX = 0;
    let moveY = 0;

    if (player.aiState === 'RETREAT' || now < player.retreatUntil) {
      const a = Math.atan2(sz.y - player.y, sz.x - player.x);
      moveX = Math.cos(a);
      moveY = Math.sin(a);
    } else if (player.aiState === 'DODGE') {
      const refX = target?.x ?? boss?.x ?? sz.x;
      const refY = target?.y ?? boss?.y ?? sz.y;
      const a = Math.atan2(player.y - refY, player.x - refX) + Math.PI * 0.35;
      moveX = Math.cos(a);
      moveY = Math.sin(a);
    } else if (player.aiState === 'CHASE_TARGET') {
      const destX = isBossMode && boss ? boss.x : target?.x ?? sz.x;
      const destY = isBossMode && boss ? boss.y : target?.y ?? sz.y;
      const a = Math.atan2(destY - player.y, destX - player.x);
      moveX = Math.cos(a);
      moveY = Math.sin(a);
    } else if (player.aiState === 'SEARCH_TARGET') {
      const randAngle = (player.joinedAt % 628) / 100 + Math.sin(now / 1500) * 1.2;
      moveX = Math.cos(randAngle) * 0.75;
      moveY = Math.sin(randAngle) * 0.75;
    }

    // Apply movement with obstacle avoidance & unstuck steering
    if (moveX !== 0 || moveY !== 0) {
      const speed = player.speed * ((player.rageUntil ?? 0) > now ? 1.25 : 1);
      const step = speed * dtSec;
      let nextX = player.x + moveX * step;
      let nextY = player.y + moveY * step;

      if (matchManager.isPointBlocked(nextX, nextY, 18)) {
        // Try perpendicular sidestep to steer around obstacles
        const perpX = player.x - moveY * step;
        const perpY = player.y + moveX * step;
        if (!matchManager.isPointBlocked(perpX, perpY, 18)) {
          nextX = perpX;
          nextY = perpY;
        } else {
          const resolved = matchManager.resolveEntityPosition(nextX, nextY, 18);
          nextX = resolved.x;
          nextY = resolved.y;
        }
      }

      player.vx = (nextX - player.x) / Math.max(0.01, dtSec);
      player.vy = (nextY - player.y) / Math.max(0.01, dtSec);
      player.x = nextX;
      player.y = nextY;
      player.direction = this.resolveDirection(moveX, moveY);

      if (Math.hypot(player.x - player.lastX, player.y - player.lastY) < 0.8) {
        player.stuckCounter += 1;
        if (player.stuckCounter > 12) {
          const jitterAngle = Math.random() * Math.PI * 2;
          const unstuck = matchManager.resolveEntityPosition(
            player.x + Math.cos(jitterAngle) * 28,
            player.y + Math.sin(jitterAngle) * 28,
            18
          );
          player.x = unstuck.x;
          player.y = unstuck.y;
          player.stuckCounter = 0;
        }
      } else {
        player.stuckCounter = 0;
      }
      player.lastX = player.x;
      player.lastY = player.y;
    } else {
      player.vx = 0;
      player.vy = 0;
    }

    // Skill Casting
    if (player.aiState === 'USE_SKILL') {
      const hpRatio = player.hp / Math.max(1, player.maxHp);
      if (hpRatio < 0.35 && skillEngine.canCast(player, 'heal', now)) {
        skillEngine.executeSkill({
          caster: player,
          skillId: 'heal',
          now,
          characterManager,
          matchManager,
          combatEngine,
          projectileManager,
          callbacks,
          onEliminated,
        });
        player.healCooldownUntil = now + 6500;
        return;
      }

      const cfg = characterManager.statsRegistry.get(player.characterClass ?? 'royal');
      for (const sid of cfg.skills) {
        if (skillEngine.canCast(player, sid, now)) {
          skillEngine.executeSkill({
            caster: player,
            skillId: sid,
            targetPlayer: target,
            boss: isBossMode ? boss : null,
            now,
            characterManager,
            matchManager,
            combatEngine,
            projectileManager,
            callbacks,
            onEliminated,
          });
          return;
        }
      }
    }

    // Basic Attack
    if (player.aiState === 'ATTACK') {
      const attackInterval = 1000 / Math.max(0.3, (player.attackSpeed ?? 1) * ((player.rageUntil ?? 0) > now ? 1.35 : 1));
      if (now - (player.lastAttackAt ?? 0) < attackInterval) return;

      const destX = isBossMode && boss ? boss.x : target?.x;
      const destY = isBossMode && boss ? boss.y : target?.y;
      if (destX === undefined || destY === undefined) return;

      player.lastAttackAt = now;
      player.direction = this.resolveDirection(destX - player.x, destY - player.y);

      const isCrit = Math.random() < (player.critChance ?? 0.12);
      const baseAtk = (player.attack ?? player.power) * ((player.rageUntil ?? 0) > now ? 1.3 : 1);
      const rawDamage = isCrit ? baseAtk * (player.critDamage ?? 1.75) : baseAtk;

      if (player.attackStyle === 'ranged' || player.attackStyle === 'magic') {
        const midX = (player.x + destX) * 0.5;
        const midY = (player.y + destY) * 0.5;
        if (matchManager.isPointBlocked(midX, midY, 8)) {
          // Obstacle between shooter and target: reposition instead of shooting into wall
          player.aiState = 'CHASE_TARGET';
          return;
        }
        const angle = Math.atan2(destY - player.y, destX - player.x);
        const kind =
          player.characterClass === 'wizard'
            ? 'magic_bolt'
            : player.characterClass === 'undead'
              ? 'bone_shard'
              : 'arrow';
        projectileManager.spawn({
          id: `atk-${now}-${Math.random().toString(36).slice(2, 7)}`,
          ownerId: player.userId,
          team: player.team,
          kind,
          x: player.x + Math.cos(angle) * 16,
          y: player.y + Math.sin(angle) * 16,
          vx: Math.cos(angle) * 340,
          vy: Math.sin(angle) * 340,
          radius: 10,
          damage: Math.round(rawDamage),
          expiresAt: now + 1500,
        });
      } else {
        // Melee hit
        if (isBossMode && boss && boss.hp > 0) {
          combatEngine.applyDamageToBoss({
            attacker: player,
            boss,
            rawDamage,
            isCrit,
            now,
            characterManager,
            callbacks,
          });
        } else if (target && target.alive) {
          const angle = Math.atan2(target.y - player.y, target.x - player.x);
          combatEngine.applyDamageToPlayer({
            attacker: player,
            target,
            rawDamage,
            isCrit,
            knockbackX: Math.cos(angle) * 10,
            knockbackY: Math.sin(angle) * 10,
            now,
            characterManager,
            matchManager,
            callbacks,
            onEliminated,
          });
        }
      }
    }
  }

  private resolveDirection(dx: number, dy: number): BattleDirection {
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx >= 0 ? 'right' : 'left';
    }
    return dy >= 0 ? 'down' : 'up';
  }
}
