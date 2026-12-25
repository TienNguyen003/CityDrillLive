import {
  BattleDamageNumberEvent,
  BattleMapId,
  BattleProjectileState,
  BattleSkillId,
  GamePlayerState,
  NotificationBanner,
  VisualEffectEvent,
} from "@vlg/shared";

export interface BattleObstacle {
  id: string;
  shape: 'circle' | 'rect';
  x: number;
  y: number;
  radius?: number;
  width?: number;
  height?: number;
}

export interface BattleMapLayout {
  mapId: BattleMapId;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  padding: number;
  obstacles: BattleObstacle[];
}

export interface BattlePlayerRuntime extends GamePlayerState {
  targetId: string | null;
  nextAiThinkAt: number;
  dodgeCooldownUntil: number;
  healCooldownUntil: number;
  skillCooldowns: Partial<Record<BattleSkillId, number>>;
  poisonTickAt: number;
  poisonDamage: number;
  poisonOwnerId?: string;
  lastDamagedBy?: string;
  lastDamagedAt?: number;
  damageContributors: Map<string, number>;
  joinedAt: number;
  retreatUntil: number;
  stuckCounter: number;
  lastX: number;
  lastY: number;
}

export interface BattleTickCallbacks {
  emitEffect: (fx: VisualEffectEvent) => void;
  emitBanner: (banner: NotificationBanner) => void;
  emitDamageNumber?: (dmg: BattleDamageNumberEvent) => void;
  emitBattleEvent?: (eventName: string, payload: unknown) => void;
}

export interface ProjectileRuntime extends BattleProjectileState {
  kind: 'fireball' | 'arrow' | 'poison_bomb' | 'magic_bolt' | 'bone_shard';
  aoeRadius?: number;
  applyPoison?: boolean;
}
