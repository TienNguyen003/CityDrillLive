/**
 * Quy ước toạ độ Tank Clash 3D:
 * - Snapshot server dùng world 1280×720 (px), tâm sân (640, 360).
 * - Three dùng sân 64×36 đơn vị, tâm (0, 0), SCALE = 0.05 (1 world px = 0.05 Three ⇔ 1 Three = 20 world px).
 * - World x → Three +X (phải), world y → Three +Z (về phía camera), trục Y là chiều cao.
 */
export const WORLD_TO_THREE = 0.05;
export const FIELD_LENGTH = 64; // Three units (world 1280)
export const FIELD_WIDTH = 36; // Three units (world 720)

export const WORLD_CENTER_X = 640;
export const WORLD_CENTER_Y = 360;

export const worldToX = (worldX: number): number => (worldX - WORLD_CENTER_X) * WORLD_TO_THREE;
export const worldToZ = (worldY: number): number => (worldY - WORLD_CENTER_Y) * WORLD_TO_THREE;
export const worldLen = (length: number): number => length * WORLD_TO_THREE;

/**
 * ArmTank.gltf dài ~0.54 đơn vị → ×4.3 ≈ 2.33 Three (~47 world px), chunky và dễ nhận ra ở canvas nhỏ.
 */
export const TANK_SCALE = 4.3;

/**
 * Camera broadcast nhìn chéo từ trên cao, fov 38.
 * Đo trên overlay 1920×1080: sân cỏ (64×36 Three) chiếu ra x 410..1510, y 324..854;
 * vùng chơi được (lề 42 world px) x 452..1468, y 371..811 → lọt trọn vùng an toàn HUD
 * (x 360..1516, y 100..984), khán đài gần kết thúc đúng y ≈ 984, khán đài xa bắt đầu y ≈ 233.
 */
export const CAMERA_FOV = 38;
export const CAMERA_POSITION = { x: 0, y: 88, z: 48 } as const;
export const CAMERA_TARGET = { x: 0, y: 0, z: -2.5 } as const;

/** Khoảng cách teleport (world px): vượt ngưỡng thì snap thay vì nội suy. */
export const TANK_TELEPORT_DISTANCE = 180;
export const SHELL_TELEPORT_DISTANCE = 140;

export const BOOM_DURATION_MS: Record<string, number> = {
  hit: 460,
  explosion: 880,
  airstrike: 980,
  blackhole: 760,
};

export const BOOM_EXCITEMENT: Record<string, number> = {
  hit: 0.05,
  explosion: 0.24,
  airstrike: 0.32,
  blackhole: 0.22,
};
