import { BATTLE_WORLD_HEIGHT, BATTLE_WORLD_WIDTH, DEFAULT_BATTLE_MATCH_CONFIG } from "@vlg/shared";
import { SafeZoneConfig } from "@vlg/shared";
import { CharacterManager } from './CharacterManager.js';
import { CombatEngine } from './CombatEngine.js';
import { MatchManager } from './MatchManager.js';
import { BattlePlayerRuntime, BattleTickCallbacks } from './types/index.js';

export class SafeZoneManager {
  public config: SafeZoneConfig = { ...DEFAULT_BATTLE_MATCH_CONFIG.safeZone };
  public readonly maxRadius = 1120;
  public readonly centerX = BATTLE_WORLD_WIDTH / 2;
  public readonly centerY = BATTLE_WORLD_HEIGHT / 2;

  private radius = this.maxRadius;
  private targetRadius = this.maxRadius;
  private stage = 1;
  private shrinking = false;
  private warningActive = false;
  private phaseTimerMs = 0;
  private zoneDamageTickAt = 0;

  public reset(config?: Partial<SafeZoneConfig>): void {
    if (config) {
      this.config = { ...this.config, ...config };
    }
    this.radius = this.maxRadius;
    this.targetRadius = this.maxRadius;
    this.stage = 1;
    this.shrinking = false;
    this.warningActive = false;
    this.phaseTimerMs = 0;
    this.zoneDamageTickAt = 0;
  }

  public updateConfig(patch: Partial<SafeZoneConfig>): SafeZoneConfig {
    this.config = {
      ...this.config,
      ...patch,
      stageCount: Math.max(2, Math.min(8, patch.stageCount ?? this.config.stageCount)),
      minRadius: Math.max(60, Math.min(350, patch.minRadius ?? this.config.minRadius)),
      baseDamagePerTick: Math.max(1, Math.min(100, patch.baseDamagePerTick ?? this.config.baseDamagePerTick)),
      initialDelayMs: Math.max(2000, Math.min(60000, patch.initialDelayMs ?? this.config.initialDelayMs)),
      shrinkDurationMs: Math.max(3000, Math.min(60000, patch.shrinkDurationMs ?? this.config.shrinkDurationMs)),
    };
    return this.config;
  }

  public getState() {
    const damagePerTick = Math.round(this.config.baseDamagePerTick * (1 + (this.stage - 1) * 0.45));
    return {
      enabled: this.config.enabled,
      x: this.centerX,
      y: this.centerY,
      radius: Math.round(this.radius),
      targetRadius: Math.round(this.targetRadius),
      maxRadius: this.maxRadius,
      stage: this.stage,
      totalStages: this.config.stageCount,
      shrinking: this.shrinking,
      warningActive: this.warningActive,
      damagePerTick,
    };
  }

  public update(params: {
    dtMs: number;
    now: number;
    active: boolean;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    combatEngine: CombatEngine;
    callbacks: BattleTickCallbacks;
    onEliminated: (victim: BattlePlayerRuntime, killer?: BattlePlayerRuntime | null) => void;
  }): void {
    const {
      dtMs,
      now,
      active,
      characterManager,
      matchManager,
      combatEngine,
      callbacks,
      onEliminated,
    } = params;

    if (!active || !this.config.enabled) return;

    this.phaseTimerMs += dtMs;

    if (!this.shrinking) {
      const delay = this.stage === 1 ? this.config.initialDelayMs : this.config.initialDelayMs * 0.65;
      this.warningActive = this.phaseTimerMs >= Math.max(0, delay - 4000);
      if (this.phaseTimerMs >= delay && this.stage < this.config.stageCount) {
        this.stage += 1;
        this.shrinking = true;
        this.warningActive = false;
        this.phaseTimerMs = 0;

        const progress = (this.stage - 1) / Math.max(1, this.config.stageCount - 1);
        this.targetRadius = Math.max(
          this.config.minRadius,
          this.maxRadius - (this.maxRadius - this.config.minRadius) * progress
        );

        callbacks.emitBanner({
          id: `sz-${this.stage}-${now}`,
          text: `Safe Zone Stage ${this.stage}/${this.config.stageCount} shrinking!`,
          username: 'SYSTEM',
          type: 'info',
          timestamp: now,
        });
        callbacks.emitBattleEvent?.('battle:safeZoneUpdate', this.getState());
      }
    } else {
      const shrinkSpeed = (this.radius - this.targetRadius) / Math.max(1, (this.config.shrinkDurationMs - this.phaseTimerMs) / 1000);
      this.radius = Math.max(
        this.targetRadius,
        this.radius - Math.max(6, shrinkSpeed) * (dtMs / 1000)
      );
      if (this.radius <= this.targetRadius + 0.5 || this.phaseTimerMs >= this.config.shrinkDurationMs) {
        this.radius = Math.max(this.config.minRadius, this.targetRadius);
        this.shrinking = false;
        this.phaseTimerMs = 0;
        callbacks.emitBattleEvent?.('battle:safeZoneUpdate', this.getState());
      }
    }

    // Apply tick damage to players outside the Safe Zone
    if (now >= this.zoneDamageTickAt) {
      this.zoneDamageTickAt = now + 1000;
      const dmg = Math.round(this.config.baseDamagePerTick * (1 + (this.stage - 1) * 0.45));
      for (const player of characterManager.getAlive()) {
        if (Math.hypot(player.x - this.centerX, player.y - this.centerY) > this.radius) {
          combatEngine.applyDamageToPlayer({
            target: player,
            rawDamage: dmg,
            isZone: true,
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
}
