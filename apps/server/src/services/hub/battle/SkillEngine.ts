import { DEFAULT_BATTLE_SKILLS } from "@vlg/shared";
import { BattleBossState, BattleSkillId, SkillConfig } from "@vlg/shared";
import { CharacterManager } from './CharacterManager.js';
import { CombatEngine } from './CombatEngine.js';
import { MatchManager } from './MatchManager.js';
import { ProjectileManager } from './ProjectileManager.js';
import { BattlePlayerRuntime, BattleTickCallbacks } from './types/index.js';

export class SkillEngine {
  private skills = new Map<BattleSkillId, SkillConfig>();

  constructor() {
    this.resetDefaults();
  }

  public resetDefaults(): void {
    this.skills.clear();
    for (const [id, cfg] of Object.entries(DEFAULT_BATTLE_SKILLS) as Array<
      [BattleSkillId, SkillConfig]
    >) {
      this.skills.set(id, { ...cfg });
    }
  }

  public getAll(): SkillConfig[] {
    return Array.from(this.skills.values()).map((s) => ({ ...s }));
  }

  public get(id: BattleSkillId): SkillConfig | undefined {
    return this.skills.get(id);
  }

  public update(id: BattleSkillId, patch: Partial<SkillConfig>): SkillConfig | null {
    const current = this.skills.get(id);
    if (!current) return null;
    const updated: SkillConfig = {
      ...current,
      ...patch,
      id,
      damage: Math.max(0, Math.min(500, patch.damage ?? current.damage)),
      cooldownMs: Math.max(500, Math.min(30000, patch.cooldownMs ?? current.cooldownMs)),
      range: Math.max(0, Math.min(500, patch.range ?? current.range)),
      radius: Math.max(10, Math.min(300, patch.radius ?? current.radius)),
      durationMs: Math.max(100, Math.min(20000, patch.durationMs ?? current.durationMs)),
    };
    this.skills.set(id, updated);
    return updated;
  }

  public canCast(caster: BattlePlayerRuntime, skillId: BattleSkillId, now: number): boolean {
    const skill = this.skills.get(skillId);
    if (!skill || !skill.enabled || !caster.alive) return false;
    const readyAt = caster.skillCooldowns[skillId] ?? 0;
    if (readyAt > now) return false;
    if (caster.energy < skill.energyCost) return false;
    return true;
  }

  public executeSkill(params: {
    caster: BattlePlayerRuntime;
    skillId: BattleSkillId;
    targetPlayer?: BattlePlayerRuntime | null;
    boss?: BattleBossState | null;
    now: number;
    freeCast?: boolean;
    /** Extra damage from the gift power that triggered the cast (gift-driven skills). */
    powerBonus?: number;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    combatEngine: CombatEngine;
    projectileManager: ProjectileManager;
    callbacks: BattleTickCallbacks;
    onEliminated: (victim: BattlePlayerRuntime, killer?: BattlePlayerRuntime | null) => void;
  }): boolean {
    const {
      caster,
      skillId,
      targetPlayer,
      boss,
      now,
      freeCast = false,
      powerBonus = 0,
      characterManager,
      matchManager,
      combatEngine,
      projectileManager,
      callbacks,
      onEliminated,
    } = params;

    const skill = this.skills.get(skillId);
    if (!skill || !skill.enabled || !caster.alive) return false;

    if (!freeCast) {
      if (!this.canCast(caster, skillId, now)) return false;
      caster.energy = Math.max(0, caster.energy - skill.energyCost);
      caster.skillCooldowns[skillId] = now + skill.cooldownMs;
    }

    const tx = targetPlayer?.x ?? boss?.x ?? caster.x;
    const ty = targetPlayer?.y ?? boss?.y ?? caster.y;
    const angle = Math.atan2(ty - caster.y, tx - caster.x);
    const dmgScale = 1 + (caster.level - 1) * 0.08 + ((caster.rageUntil ?? 0) > now ? 0.35 : 0);
    const scaledDamage = Math.round((skill.damage + powerBonus) * dmgScale);

    switch (skillId) {
      case 'shield':
      case 'dark_shield': {
        caster.shieldHp = (caster.shieldHp ?? 0) + 55 + caster.level * 6;
        caster.shieldUntil = now + skill.durationMs;
        callbacks.emitEffect({
          id: `sk-${skillId}-${now}-${caster.userId}`,
          type: 'shield',
          x: caster.x,
          y: caster.y,
          radius: skill.radius,
          username: caster.username,
          label: skill.name,
          timestamp: now,
        });
        break;
      }

      case 'heal': {
        combatEngine.healPlayer(caster, scaledDamage, now, callbacks);
        callbacks.emitEffect({
          id: `sk-heal-${now}-${caster.userId}`,
          type: 'heal',
          x: caster.x,
          y: caster.y,
          radius: skill.radius,
          username: caster.username,
          label: skill.name,
          timestamp: now,
        });
        break;
      }

      case 'rage': {
        caster.rageUntil = now + skill.durationMs;
        callbacks.emitEffect({
          id: `sk-rage-${now}-${caster.userId}`,
          type: 'rage',
          x: caster.x,
          y: caster.y,
          radius: skill.radius,
          username: caster.username,
          label: skill.name,
          timestamp: now,
        });
        break;
      }

      case 'dodge':
      case 'dash':
      case 'charge': {
        const dashDist = skillId === 'dodge' ? -80 : 95;
        const next = matchManager.resolveEntityPosition(
          caster.x + Math.cos(angle) * dashDist,
          caster.y + Math.sin(angle) * dashDist,
          18
        );
        caster.x = next.x;
        caster.y = next.y;
        if (skillId === 'dodge') {
          caster.aiState = 'DODGE';
          caster.dodgeCooldownUntil = now + 2200;
        } else if (targetPlayer && Math.hypot(targetPlayer.x - caster.x, targetPlayer.y - caster.y) <= 75) {
          combatEngine.applyDamageToPlayer({
            attacker: caster,
            target: targetPlayer,
            rawDamage: scaledDamage,
            knockbackX: Math.cos(angle) * 26,
            knockbackY: Math.sin(angle) * 26,
            now,
            characterManager,
            matchManager,
            callbacks,
            onEliminated,
          });
        }
        callbacks.emitEffect({
          id: `sk-move-${now}-${caster.userId}`,
          type: skillId === 'dodge' ? 'shield' : 'rage',
          x: caster.x,
          y: caster.y,
          radius: 36,
          timestamp: now,
        });
        break;
      }

      case 'fireball':
      case 'arrow_shot':
      case 'poison_bomb': {
        const speed = skillId === 'arrow_shot' ? 390 : skillId === 'fireball' ? 300 : 250;
        const kind =
          skillId === 'arrow_shot'
            ? 'arrow'
            : skillId === 'poison_bomb'
              ? 'poison_bomb'
              : 'fireball';
        projectileManager.spawn({
          id: `proj-${now}-${Math.random().toString(36).slice(2, 7)}`,
          ownerId: caster.userId,
          team: caster.team,
          kind,
          x: caster.x + Math.cos(angle) * 18,
          y: caster.y + Math.sin(angle) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: skillId === 'arrow_shot' ? 10 : 14,
          damage: scaledDamage,
          aoeRadius: skillId === 'arrow_shot' ? 0 : skill.radius,
          applyPoison: skillId === 'poison_bomb',
          expiresAt: now + 1800,
        });
        break;
      }

      case 'multi_shot': {
        const spread = [-0.22, 0, 0.22];
        for (const offset of spread) {
          const a = angle + offset;
          projectileManager.spawn({
            id: `proj-${now}-${Math.random().toString(36).slice(2, 7)}`,
            ownerId: caster.userId,
            team: caster.team,
            kind: 'arrow',
            x: caster.x + Math.cos(a) * 18,
            y: caster.y + Math.sin(a) * 18,
            vx: Math.cos(a) * 380,
            vy: Math.sin(a) * 380,
            radius: 10,
            damage: scaledDamage,
            expiresAt: now + 1400,
          });
        }
        break;
      }

      case 'thunder':
      case 'meteor':
      case 'ground_smash':
      case 'poison': {
        const impactX = skillId === 'ground_smash' || skillId === 'poison' ? caster.x : tx;
        const impactY = skillId === 'ground_smash' || skillId === 'poison' ? caster.y : ty;
        const fxType =
          skillId === 'meteor'
            ? 'meteor'
            : skillId === 'thunder' || skillId === 'poison'
              ? 'thunder'
              : 'explosion';

        callbacks.emitEffect({
          id: `sk-aoe-${skillId}-${now}-${caster.userId}`,
          type: fxType,
          x: impactX,
          y: impactY,
          radius: skill.radius,
          username: caster.username,
          label: skill.name,
          timestamp: now,
        });

        for (const enemy of characterManager.getAlive()) {
          if (enemy.userId === caster.userId) continue;
          if (caster.team && enemy.team && caster.team === enemy.team) continue;
          if (Math.hypot(enemy.x - impactX, enemy.y - impactY) <= skill.radius) {
            const dx = enemy.x - impactX;
            const dy = enemy.y - impactY;
            const d = Math.max(1, Math.hypot(dx, dy));
            combatEngine.applyDamageToPlayer({
              attacker: caster,
              target: enemy,
              rawDamage: scaledDamage,
              knockbackX: skillId === 'ground_smash' ? (dx / d) * 30 : 0,
              knockbackY: skillId === 'ground_smash' ? (dy / d) * 30 : 0,
              now,
              characterManager,
              matchManager,
              callbacks,
              onEliminated,
            });
            if (skillId === 'poison' && enemy.alive) {
              enemy.poisonUntil = now + skill.durationMs;
              enemy.poisonDamage = Math.max(5, Math.round(scaledDamage * 0.25));
              enemy.poisonOwnerId = caster.userId;
            }
          }
        }

        if (boss && boss.hp > 0 && Math.hypot(boss.x - impactX, boss.y - impactY) <= skill.radius + 34) {
          combatEngine.applyDamageToBoss({
            attacker: caster,
            boss,
            rawDamage: scaledDamage,
            now,
            characterManager,
            callbacks,
          });
        }
        break;
      }

      case 'sword_strike':
      case 'heavy_strike':
      case 'critical_strike':
      case 'life_drain': {
        callbacks.emitEffect({
          id: `sk-melee-${skillId}-${now}-${caster.userId}`,
          type: skillId === 'life_drain' ? 'heal' : 'explosion',
          x: tx,
          y: ty,
          radius: skill.radius,
          timestamp: now,
        });
        if (targetPlayer && Math.hypot(targetPlayer.x - caster.x, targetPlayer.y - caster.y) <= skill.range + 24) {
          const dealt = combatEngine.applyDamageToPlayer({
            attacker: caster,
            target: targetPlayer,
            rawDamage: scaledDamage,
            isCrit: skillId === 'critical_strike',
            knockbackX: skillId === 'heavy_strike' ? Math.cos(angle) * 24 : 0,
            knockbackY: skillId === 'heavy_strike' ? Math.sin(angle) * 24 : 0,
            now,
            characterManager,
            matchManager,
            callbacks,
            onEliminated,
          });
          if (skillId === 'life_drain' && dealt > 0) {
            combatEngine.healPlayer(caster, Math.round(dealt * 0.6), now, callbacks);
          }
        } else if (boss && boss.hp > 0 && Math.hypot(boss.x - caster.x, boss.y - caster.y) <= skill.range + 45) {
          const dealt = combatEngine.applyDamageToBoss({
            attacker: caster,
            boss,
            rawDamage: scaledDamage,
            isCrit: skillId === 'critical_strike',
            now,
            characterManager,
            callbacks,
          });
          if (skillId === 'life_drain' && dealt > 0) {
            combatEngine.healPlayer(caster, Math.round(dealt * 0.6), now, callbacks);
          }
        }
        break;
      }
    }

    callbacks.emitBattleEvent?.('battle:skillUsed', {
      userId: caster.userId,
      username: caster.username,
      skillId,
      x: tx,
      y: ty,
    });

    return true;
  }
}
