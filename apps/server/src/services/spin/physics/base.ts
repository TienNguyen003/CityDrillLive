export class PhysicsError extends Error {}

export interface PhysicsTopSnapshot {
  id: string;
  p: [number, number, number];
  v: [number, number, number];
  q: [number, number, number, number];
  av: [number, number, number];
  spin: number;
  tilt: number;
  out: boolean;
}

export interface PhysicsContact {
  a: string;
  b: string;
  force: number;
}

export interface PhysicsSnapshot {
  tops: PhysicsTopSnapshot[];
  contacts: PhysicsContact[];
}

export interface PhysicsTopInput {
  id: string;
  position: [number, number, number];
  radius: number;
  height: number;
  mass: number;
  spin: number;
  seek_force: number;
  friction: number;
  restitution: number;
}

/** Giao diện chung của mô phỏng vật lý (Rapier hoặc mô hình nhẹ dự phòng). */
export interface PhysicsWorld {
  readonly name: string;
  initArena(arena: Record<string, unknown>): void;
  addTop(top: PhysicsTopInput): void;
  removeTop(topId: string): void;
  applyImpulse(topId: string, impulse: [number, number, number]): void;
  boostSpin(topId: string, spin: number): void;
  tick(dt: number): PhysicsSnapshot;
  reset(): void;
  shutdown(): void;
}
