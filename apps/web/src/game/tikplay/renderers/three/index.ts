import type { TikplayGameId, TikplaySnapshot } from "@vlg/shared";
import type { ThreeStage } from "./ThreeStage";
import { createTankClashThreeRenderer } from "./tank/TankClash3D";
import { createMarbleRush3D } from "./marble/MarbleRush3D";
import { createBloxRacers3D } from "./blox/BloxRacers3D";
import { createShoveTheSnow3D } from "./snow/ShoveTheSnow3D";

/**
 * Hợp đồng renderer 3D của một game TikPlay.
 * - `update` được gọi mỗi khung hình RAF (60fps) với snapshot mới nhất + `dtSec`.
 *   Renderer tự nội suy bằng `SnapshotTimeline`/`SmoothedValues` (xem `interpolate.ts`).
 * - `dispose` phải giải phóng toàn bộ geometry/material/texture/worker... của game.
 * - `getParticleCount` (tuỳ chọn) trả số hạt đang sống cho badge debug.
 */
export interface FieldPoint {
  /** Normalized field X in server space [0..1]. */
  x: number;
  /** Normalized field Y in server space [0..1]. */
  y: number;
}

export interface ThreeGameRenderer {
  update(snapshot: TikplaySnapshot, nowMs: number, dtSec: number): void;
  dispose(): void;
  getParticleCount?(): number;
  /**
   * Map a pointer position (CSS pixels relative to the renderer host) to normalized field coords.
   * Returns null when the pointer is outside the playable field / no hit.
   */
  screenToField?(clientX: number, clientY: number, rect: DOMRect): FieldPoint | null;
}

/** Factory khởi tạo renderer 3D; được phép async (tải asset) và được phép throw/reject để fallback 2D. */
export type ThreeGameFactory = (stage: ThreeStage) => ThreeGameRenderer | Promise<ThreeGameRenderer>;

/**
 * Registry game đã có renderer 3D.
 * Game không có trong registry (hoặc factory lỗi) tự động fallback renderer 2D.
 */
export const THREE_RENDERERS: Partial<Record<TikplayGameId, ThreeGameFactory>> = {
  "tank-clash": createTankClashThreeRenderer,
  "marble-rush": createMarbleRush3D,
  "blox-racers": createBloxRacers3D,
  "shove-the-snow": createShoveTheSnow3D,
};

export const getThreeRenderer = (game: TikplayGameId): ThreeGameFactory | undefined => THREE_RENDERERS[game];

export const hasThreeRenderer = (game: TikplayGameId): boolean => THREE_RENDERERS[game] !== undefined;

export { ThreeStage } from "./ThreeStage";
export type { ThreeStageOptions, Vec3Tuple } from "./ThreeStage";
export * from "./interpolate";
export * from "./shared/dispose";
export * from "./shared/palette";
export * from "./shared/lights";
export * from "./shared/InstancedPool";
export * from "./shared/ParticlePool";
export * from "./shared/assets";
