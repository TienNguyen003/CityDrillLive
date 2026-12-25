import { BattleBossState } from "@vlg/shared";
import { CharacterManager } from './CharacterManager.js';
import { CombatEngine } from './CombatEngine.js';
import { MatchManager } from './MatchManager.js';
import { BattlePlayerRuntime, BattleTickCallbacks, ProjectileRuntime } from './types/index.js';

const MAX_PROJECTILES = 160;

export class ProjectileManager {
  private projectiles: ProjectileRuntime[] = [];

  public clear(): void {
    this.projectiles = [];
  }

  public getAll(): ProjectileRuntime[] {
    return this.projectiles;
  }

  public spawn(proj: ProjectileRuntime): void {
    if (this.projectiles.length >= MAX_PROJECTILES) {
      this.projectiles.shift();
    }
    this.projectiles.push(proj);
  }

  public update(params: {
    dtSec: number;
    now: number;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    combatEngine: CombatEngine;
    boss: BattleBossState | null;
    callbacks: BattleTickCallbacks;
    onEliminated: (victim: BattlePlayerRuntime, killer?: BattlePlayerRuntime | null) => void;
  }): void {
    const {
      dtSec,
      now,
      characterManager,
      matchManager,
      combatEngine,
      boss,
      callbacks,
      onEliminated,
    } = params;

    const activePlayers = characterManager.getAlive();
    const survivors: ProjectileRuntime[] = [];

    for (const p of this.projectiles) {
      if (p.expiresAt <= now) continue;

      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;

      if (matchManager.isPointBlocked(p.x, p.y, 4)) {
        continue;
      }

      const owner = characterManager.get(p.ownerId) ?? null;
      let hit = false;

      // Check Boss collision first
      if (boss && boss.hp > 0 && p.ownerId !== boss.id) {
        if (Math.hypot(p.x - boss.x, p.y - boss.y) <= p.radius + 34 && owner) {
          combatEngine.applyDamageToBoss({
            attacker: owner,
            boss,
            rawDamage: p.damage,
            now,
            characterManager,
            callbacks,
          });
          hit = true;
        }
      }

      // Check Enemy Player collisions
      if (!hit) {
        for (const target of activePlayers) {
          if (target.userId === p.ownerId) continue;
          if (p.team && target.team && p.team === target.team) continue;

          if (Math.hypot(p.x - target.x, p.y - target.y) <= p.radius + 24) {
            if (p.aoeRadius && p.aoeRadius > 0) {
              this.triggerAoE({
                proj: p,
                owner,
                activePlayers,
                now,
                characterManager,
                matchManager,
                combatEngine,
                callbacks,
                onEliminated,
              });
            } else {
              combatEngine.applyDamageToPlayer({
                attacker: owner,
                target,
                rawDamage: p.damage,
                knockbackX: p.vx * 0.04,
                knockbackY: p.vy * 0.04,
                now,
                characterManager,
                matchManager,
                callbacks,
                onEliminated,
              });
              if (p.applyPoison && target.alive) {
                target.poisonUntil = now + 3500;
                target.poisonDamage = Math.max(4, Math.round(p.damage * 0.2));
                target.poisonOwnerId = p.ownerId;
              }
            }
            hit = true;
            break;
          }
        }
      }

      if (!hit) {
        survivors.push(p);
      }
    }

    this.projectiles = survivors;
  }

  private triggerAoE(params: {
    proj: ProjectileRuntime;
    owner: BattlePlayerRuntime | null;
    activePlayers: BattlePlayerRuntime[];
    now: number;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    combatEngine: CombatEngine;
    callbacks: BattleTickCallbacks;
    onEliminated: (victim: BattlePlayerRuntime, killer?: BattlePlayerRuntime | null) => void;
  }): void {
    const {
      proj,
      owner,
      activePlayers,
      now,
      characterManager,
      matchManager,
      combatEngine,
      callbacks,
      onEliminated,
    } = params;
    const radius = proj.aoeRadius ?? 56;

    callbacks.emitEffect({
      id: `proj-aoe-${proj.id}-${now}`,
      type: proj.kind === 'fireball' ? 'fireball' : 'explosion',
      x: proj.x,
      y: proj.y,
      radius,
      timestamp: now,
    });

    for (const target of activePlayers) {
      if (target.userId === proj.ownerId) continue;
      if (proj.team && target.team && proj.team === target.team) continue;
      if (Math.hypot(target.x - proj.x, target.y - proj.y) <= radius) {
        combatEngine.applyDamageToPlayer({
          attacker: owner,
          target,
          rawDamage: proj.damage,
          now,
          characterManager,
          matchManager,
          callbacks,
          onEliminated,
        });
        if (proj.applyPoison && target.alive) {
          target.poisonUntil = now + 3500;
          target.poisonDamage = Math.max(5, Math.round(proj.damage * 0.25));
          target.poisonOwnerId = proj.ownerId;
        }
      }
    }
  }
}
