import { BattleBossState } from "@vlg/shared";
import { CharacterManager } from './CharacterManager.js';
import { MatchManager } from './MatchManager.js';
import { BattlePlayerRuntime, BattleTickCallbacks } from './types/index.js';

export class CombatEngine {
  private eliminationOrder: BattlePlayerRuntime[] = [];

  public reset(): void {
    this.eliminationOrder = [];
  }

  public getEliminationOrder(): BattlePlayerRuntime[] {
    return this.eliminationOrder;
  }

  public applyDamageToPlayer(params: {
    attacker?: BattlePlayerRuntime | null;
    target: BattlePlayerRuntime;
    rawDamage: number;
    isCrit?: boolean;
    isZone?: boolean;
    isDot?: boolean;
    knockbackX?: number;
    knockbackY?: number;
    now: number;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    callbacks: BattleTickCallbacks;
    onEliminated: (victim: BattlePlayerRuntime, killer?: BattlePlayerRuntime | null) => void;
  }): number {
    const {
      attacker,
      target,
      rawDamage,
      isCrit = false,
      isZone = false,
      isDot = false,
      knockbackX = 0,
      knockbackY = 0,
      now,
      characterManager,
      matchManager,
      callbacks,
      onEliminated,
    } = params;

    if (!target.alive || rawDamage <= 0) return 0;

    // Dodge chance check on direct attacks if target is in DODGE state
    if (!isZone && !isDot && target.aiState === 'DODGE' && Math.random() < 0.45) {
      return 0;
    }

    const defense = isZone || isDot ? 0 : target.defense ?? 5;
    const mitigation = 100 / (100 + defense * 2.2);
    let finalDamage = Math.max(2, Math.round(rawDamage * mitigation));

    // Shield absorption
    if ((target.shieldHp ?? 0) > 0 && (target.shieldUntil ?? 0) > now) {
      const absorbed = Math.min(target.shieldHp ?? 0, finalDamage);
      target.shieldHp = (target.shieldHp ?? 0) - absorbed;
      finalDamage -= absorbed;
      if (absorbed > 0) {
        callbacks.emitDamageNumber?.({
          id: `dmg-${now}-${Math.random().toString(36).slice(2, 6)}`,
          x: target.x,
          y: target.y - 24,
          amount: absorbed,
          kind: 'shield',
          timestamp: now,
        });
      }
    } else if ((target.shieldUntil ?? 0) <= now) {
      target.shieldHp = 0;
    }

    if (finalDamage <= 0) return 0;

    target.hp = Math.max(0, target.hp - finalDamage);

    // Knockback
    if ((knockbackX !== 0 || knockbackY !== 0) && target.hp > 0) {
      const next = matchManager.resolveEntityPosition(
        target.x + knockbackX,
        target.y + knockbackY,
        18
      );
      target.x = next.x;
      target.y = next.y;
    }

    // Track attacker contribution & damage numbers
    if (attacker && attacker.userId !== target.userId) {
      attacker.damageDealt = (attacker.damageDealt ?? 0) + finalDamage;
      attacker.score += Math.round(finalDamage * 0.5);
      attacker.energy = Math.min(100, attacker.energy + 3);
      target.lastDamagedBy = attacker.userId;
      target.lastDamagedAt = now;
      target.damageContributors.set(
        attacker.userId,
        (target.damageContributors.get(attacker.userId) ?? 0) + finalDamage
      );

      if (characterManager.grantExp(attacker, Math.round(finalDamage * 0.4))) {
        this.emitLevelUp(attacker, now, callbacks);
      }
    }

    callbacks.emitDamageNumber?.({
      id: `dmg-${now}-${Math.random().toString(36).slice(2, 6)}`,
      x: target.x + (Math.random() - 0.5) * 18,
      y: target.y - 20,
      amount: finalDamage,
      kind: isZone ? 'zone' : isDot ? 'dot' : isCrit ? 'crit' : 'normal',
      timestamp: now,
    });

    if (target.hp <= 0) {
      target.alive = false;
      target.aiState = 'DEAD';
      target.eliminatedAt = now;
      target.survivalTimeSeconds = Math.round((now - target.joinedAt) / 1000);
      this.eliminationOrder.push(target);

      if (attacker && attacker.userId !== target.userId) {
        attacker.kills += 1;
        attacker.score += 120;
        if (characterManager.grantExp(attacker, 70)) {
          this.emitLevelUp(attacker, now, callbacks);
        }
      }

      // Award assists to other recent contributors
      for (const [contribId, dmg] of target.damageContributors.entries()) {
        if (contribId === attacker?.userId || dmg < 15) continue;
        const helper = characterManager.get(contribId);
        if (helper) {
          helper.assists = (helper.assists ?? 0) + 1;
          helper.score += 40;
          if (characterManager.grantExp(helper, 30)) {
            this.emitLevelUp(helper, now, callbacks);
          }
        }
      }

      onEliminated(target, attacker);
    }

    return finalDamage;
  }

  public applyDamageToBoss(params: {
    attacker: BattlePlayerRuntime;
    boss: BattleBossState;
    rawDamage: number;
    isCrit?: boolean;
    now: number;
    characterManager: CharacterManager;
    callbacks: BattleTickCallbacks;
  }): number {
    const { attacker, boss, rawDamage, isCrit = false, now, characterManager, callbacks } = params;
    if (boss.hp <= 0 || rawDamage <= 0) return 0;

    const dmg = Math.max(2, Math.round(rawDamage));
    boss.hp = Math.max(0, boss.hp - dmg);
    attacker.damageDealt = (attacker.damageDealt ?? 0) + dmg;
    attacker.contribution = (attacker.contribution ?? 0) + dmg;
    attacker.score += Math.round(dmg * 0.6);
    attacker.energy = Math.min(100, attacker.energy + 3);

    if (characterManager.grantExp(attacker, Math.round(dmg * 0.35))) {
      this.emitLevelUp(attacker, now, callbacks);
    }

    callbacks.emitDamageNumber?.({
      id: `bdmg-${now}-${Math.random().toString(36).slice(2, 6)}`,
      x: boss.x + (Math.random() - 0.5) * 32,
      y: boss.y - 36,
      amount: dmg,
      kind: isCrit ? 'crit' : 'normal',
      timestamp: now,
    });

    return dmg;
  }

  public healPlayer(
    player: BattlePlayerRuntime,
    amount: number,
    now: number,
    callbacks: BattleTickCallbacks,
    healer?: BattlePlayerRuntime
  ): number {
    if (!player.alive || amount <= 0) return 0;
    const before = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + Math.round(amount));
    const healed = player.hp - before;
    if (healed > 0) {
      const credit = healer ?? player;
      credit.healingDone = (credit.healingDone ?? 0) + healed;
      credit.score += Math.round(healed * 0.4);
      callbacks.emitDamageNumber?.({
        id: `heal-${now}-${Math.random().toString(36).slice(2, 6)}`,
        x: player.x,
        y: player.y - 24,
        amount: healed,
        kind: 'heal',
        timestamp: now,
      });
    }
    return healed;
  }

  public emitLevelUp(player: BattlePlayerRuntime, now: number, callbacks: BattleTickCallbacks): void {
    callbacks.emitEffect({
      id: `lvl-${player.userId}-${now}`,
      type: 'level_up',
      x: player.x,
      y: player.y,
      username: player.username,
      label: `LVL ${player.level}`,
      timestamp: now,
    });
    callbacks.emitBattleEvent?.('battle:playerLevelUp', {
      userId: player.userId,
      username: player.username,
      level: player.level,
    });
  }
}
