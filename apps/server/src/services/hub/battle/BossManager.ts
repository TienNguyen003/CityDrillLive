import { BattleBossState } from "@vlg/shared";
import { CharacterManager } from './CharacterManager.js';
import { CombatEngine } from './CombatEngine.js';
import { MatchManager } from './MatchManager.js';
import { BattlePlayerRuntime, BattleTickCallbacks } from './types/index.js';

export class BossManager {
  private boss: BattleBossState | null = null;
  private attackCooldownUntil = 0;

  public reset(): void {
    this.boss = null;
    this.attackCooldownUntil = 0;
  }

  public getBoss(): BattleBossState | null {
    return this.boss;
  }

  public spawnBoss(centerX: number, centerY: number, now: number, scaleFactor = 1): BattleBossState {
    const maxHp = Math.round(5000 * scaleFactor);
    this.boss = {
      id: 'arena-boss',
      name: 'Abyssal Overlord',
      type: 'boss',
      x: centerX,
      y: centerY,
      hp: maxHp,
      maxHp,
      speed: 72,
      damage: 38,
      phase: 1,
      nextSkillAt: now + 4500,
      enraged: false,
    };
    return this.boss;
  }

  public update(params: {
    dtSec: number;
    now: number;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    combatEngine: CombatEngine;
    callbacks: BattleTickCallbacks;
    onEliminated: (victim: BattlePlayerRuntime, killer?: BattlePlayerRuntime | null) => void;
  }): void {
    const {
      dtSec,
      now,
      characterManager,
      matchManager,
      combatEngine,
      callbacks,
      onEliminated,
    } = params;

    if (!this.boss || this.boss.hp <= 0) return;

    const alive = characterManager.getAlive();
    if (alive.length === 0) return;

    // Determine Boss Phase (3 phases)
    const hpRatio = this.boss.hp / Math.max(1, this.boss.maxHp);
    const prevPhase = this.boss.phase;
    if (hpRatio <= 0.3) {
      this.boss.phase = 3;
      this.boss.enraged = true;
      this.boss.speed = 108;
      this.boss.damage = 58;
    } else if (hpRatio <= 0.65) {
      this.boss.phase = 2;
      this.boss.speed = 86;
      this.boss.damage = 46;
    } else {
      this.boss.phase = 1;
    }

    if (this.boss.phase !== prevPhase) {
      callbacks.emitBanner({
        id: `boss-phase-${this.boss.phase}-${now}`,
        text: `BOSS ENTERED PHASE ${this.boss.phase}!`,
        username: this.boss.name,
        type: 'boss',
        timestamp: now,
      });
      callbacks.emitEffect({
        id: `boss-fx-${now}`,
        type: 'boss_spawn',
        x: this.boss.x,
        y: this.boss.y,
        radius: 140,
        timestamp: now,
      });
    }

    // Find closest player
    let nearest: BattlePlayerRuntime | null = null;
    let nearestDist = Infinity;
    for (const p of alive) {
      const d = Math.hypot(p.x - this.boss.x, p.y - this.boss.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = p;
      }
    }
    if (!nearest) return;

    // Move towards nearest
    if (nearestDist > 48) {
      const angle = Math.atan2(nearest.y - this.boss.y, nearest.x - this.boss.x);
      const next = matchManager.resolveEntityPosition(
        this.boss.x + Math.cos(angle) * this.boss.speed * dtSec,
        this.boss.y + Math.sin(angle) * this.boss.speed * dtSec,
        28
      );
      this.boss.x = next.x;
      this.boss.y = next.y;
    }

    // Basic Boss Attack
    if (nearestDist <= 68 && now >= this.attackCooldownUntil) {
      this.attackCooldownUntil = now + (this.boss.phase === 3 ? 750 : 1100);
      combatEngine.applyDamageToPlayer({
        target: nearest,
        rawDamage: this.boss.damage,
        knockbackX: (nearest.x - this.boss.x) * 0.35,
        knockbackY: (nearest.y - this.boss.y) * 0.35,
        now,
        characterManager,
        matchManager,
        callbacks,
        onEliminated,
      });
    }

    // Phase 2 & 3 AoE Skills
    if (this.boss.phase >= 2 && now >= this.boss.nextSkillAt) {
      this.boss.nextSkillAt = now + (this.boss.phase === 3 ? 3200 : 4800);
      const radius = this.boss.phase === 3 ? 165 : 130;
      const fxType = this.boss.phase === 3 ? 'meteor' : 'thunder';

      callbacks.emitEffect({
        id: `boss-sk-${now}`,
        type: fxType,
        x: this.boss.x,
        y: this.boss.y,
        radius,
        label: this.boss.phase === 3 ? 'ABYSSAL METEOR' : 'SHOCKWAVE',
        timestamp: now,
      });

      for (const p of alive) {
        if (Math.hypot(p.x - this.boss.x, p.y - this.boss.y) <= radius) {
          combatEngine.applyDamageToPlayer({
            target: p,
            rawDamage: this.boss.phase === 3 ? 65 : 42,
            now,
            characterManager,
            matchManager,
            callbacks,
            onEliminated,
          });
        }
      }
    }

    callbacks.emitBattleEvent?.('battle:bossUpdate', this.boss);
  }
}
