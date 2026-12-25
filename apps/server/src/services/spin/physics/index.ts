import type { PhysicsWorld } from "./base.js";
import { FallbackPhysics } from "./fallback.js";
import { RapierPhysics } from "./rapier.js";

/** Ưu tiên Rapier 3D; tự rơi về mô hình nhẹ nếu WASM không khởi tạo được. */
export const createPhysics = async (arena: Record<string, unknown>): Promise<PhysicsWorld> => {
  try {
    return await RapierPhysics.create(arena);
  } catch (error) {
    console.warn("[spin] Rapier không khả dụng, dùng vật lý dự phòng:", error);
    const fallback = new FallbackPhysics();
    fallback.initArena(arena);
    return fallback;
  }
};

export { PhysicsError } from "./base.js";
export type { PhysicsSnapshot, PhysicsTopInput, PhysicsWorld } from "./base.js";
