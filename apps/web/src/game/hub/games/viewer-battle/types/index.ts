import {
  BattleCharacterClass,
  BattleDirection,
  BattleMapId,
  GamePlayerState,
  NotificationBanner,
  ViewerBattleSnapshot,
  VisualEffectEvent,
} from "@vlg/shared";

export interface CharacterSpriteSpec {
  classId: BattleCharacterClass;
  folder: string;
  unitKey: string;
  frameWidth: number;
  frameHeight: number;
  groundX: number;
  groundY: number;
  hasIdle: boolean;
  walkFrames: number;
  walkFps: number;
  idleFrames: number;
  idleFps: number;
  displayHeight: number;
}

export interface BattleBridgeCallbacks {
  getLatestSnapshot: () => ViewerBattleSnapshot | null;
  onEffect?: (fx: VisualEffectEvent) => void;
  onBanner?: (banner: NotificationBanner) => void;
}

export type BattleAnimKey = `${BattleCharacterClass}_${BattleDirection}_${'idle' | 'walk'}`;

export interface InterpolatedPlayerPos {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  state: GamePlayerState;
}
