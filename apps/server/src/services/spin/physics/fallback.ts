import type { PhysicsSnapshot, PhysicsTopInput, PhysicsWorld } from "./base.js";

interface FallbackTop {
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  mass: number;
  spin: number;
  spin0: number;
  halfHeight: number;
  seekForce: number;
  tilt: number;
  tiltAxis: [number, number];
  wobble: number;
}

/** Mô hình vật lý 3D rút gọn dự phòng khi Rapier không khả dụng. */
export class FallbackPhysics implements PhysicsWorld {
  public readonly name = "built-in";
  private arena: Record<string, unknown> = {};
  private tops = new Map<string, FallbackTop>();

  public initArena(arena: Record<string, unknown>): void {
    this.arena = { ...(arena ?? {}) };
    this.tops.clear();
  }

  public addTop(top: PhysicsTopInput): void {
    this.tops.set(top.id, {
      x: top.position[0],
      z: top.position[2],
      vx: 0,
      vz: 0,
      radius: top.radius,
      mass: top.mass,
      spin: top.spin,
      spin0: Math.max(1, top.spin),
      halfHeight: top.height / 2,
      seekForce: Math.max(0, top.seek_force),
      tilt: 0,
      tiltAxis: [1, 0],
      wobble: 0,
    });
  }

  public removeTop(topId: string): void {
    this.tops.delete(topId);
  }

  public applyImpulse(topId: string, impulse: [number, number, number]): void {
    const top = this.tops.get(topId);
    if (!top) return;
    top.vx += impulse[0] / top.mass;
    top.vz += impulse[2] / top.mass;
  }

  public boostSpin(topId: string, spin: number): void {
    const top = this.tops.get(topId);
    if (!top) return;
    top.spin = Math.max(1, spin);
    top.spin0 = Math.max(top.spin0, top.spin);
  }

  public reset(): void {
    this.tops.clear();
  }

  public shutdown(): void {
    this.tops.clear();
  }

  private floorY(distance: number): number {
    const radius = Math.max(0.001, Number(this.arena.radius ?? 6));
    const depth = Number(this.arena.bowl_depth ?? 0.85);
    return -depth * (distance / radius) ** 2;
  }

  public tick(rawDt: number): PhysicsSnapshot {
    const dt = Math.max(0.001, Math.min(0.1, rawDt));
    const radius = Number(this.arena.radius ?? 6);
    const depth = Number(this.arena.bowl_depth ?? 0.85);
    const gravity = Number(this.arena.gravity ?? 22);
    const restitution = Number(this.arena.top_restitution ?? 0.45);
    const centerForce = Number(this.arena.center_force ?? 25);
    const contacts: PhysicsSnapshot["contacts"] = [];

    for (const [topId, top] of this.tops) {
      let distance = Math.hypot(top.x, top.z) || 0.001;
      const slope = (2 * depth * distance) / (radius * radius);
      const inward = slope * gravity;
      top.vx -= (top.x / distance) * inward * dt;
      top.vz -= (top.z / distance) * inward * dt;

      let nearest: [number, number] | null = null;
      let nearestDist = Infinity;
      for (const [otherId, other] of this.tops) {
        if (otherId === topId) continue;
        const dx = other.x - top.x;
        const dz = other.z - top.z;
        const dist = Math.hypot(dx, dz);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = [dx / (dist || 1), dz / (dist || 1)];
        }
      }
      if (nearest) {
        const speed = Math.hypot(top.vx, top.vz);
        const throttle = Math.max(0.1, 1 - speed / 5.5);
        const seek = top.seekForce * throttle;
        const swirl = seek * (nearestDist < 1.6 ? 0.05 : 0.2);
        top.vx += (nearest[0] * seek - nearest[1] * swirl) * dt;
        top.vz += (nearest[1] * seek + nearest[0] * swirl) * dt;
      }

      if (distance > radius * 0.2) {
        const rr = distance / radius;
        const pull = centerForce * rr * rr;
        top.vx -= (top.x / distance) * pull * dt;
        top.vz -= (top.z / distance) * pull * dt;
      }

      const damping = Math.exp(-1.1 * dt);
      top.vx *= damping;
      top.vz *= damping;
      top.x += top.vx * dt;
      top.z += top.vz * dt;
      top.spin *= 0.985 ** (dt * 60);
      const spinRatio = Math.max(0, Math.min(1, top.spin / top.spin0));
      top.wobble += dt;
      const wobble = (1 - spinRatio) * 0.12 * Math.sin(top.wobble * 12);
      top.tilt = Math.max(0, Math.min(1.45, (1 - spinRatio) * 1.25 + wobble));
      top.tiltAxis = [-top.z / distance, top.x / distance];

      distance = Math.hypot(top.x, top.z);
      const limit = radius - top.radius * 0.5;
      if (distance > limit && distance > 0.001) {
        const nx = top.x / distance;
        const nz = top.z / distance;
        top.x = nx * limit;
        top.z = nz * limit;
        const vn = top.vx * nx + top.vz * nz;
        if (vn > 0) {
          top.vx -= (1 + restitution) * vn * nx;
          top.vz -= (1 + restitution) * vn * nz;
        }
      }
    }

    const ids = [...this.tops.keys()];
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = this.tops.get(ids[i]!)!;
        const b = this.tops.get(ids[j]!)!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = a.radius + b.radius;
        if (dist >= minDist || dist < 1e-6) continue;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        const totalInv = 1 / a.mass + 1 / b.mass;
        a.x -= (nx * overlap * (1 / a.mass)) / totalInv;
        a.z -= (nz * overlap * (1 / a.mass)) / totalInv;
        b.x += (nx * overlap * (1 / b.mass)) / totalInv;
        b.z += (nz * overlap * (1 / b.mass)) / totalInv;
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (rel > 0) {
          const impulse = ((1 + restitution) * rel) / totalInv;
          a.vx -= (nx * impulse) / a.mass;
          a.vz -= (nz * impulse) / a.mass;
          b.vx += (nx * impulse) / b.mass;
          b.vz += (nz * impulse) / b.mass;
          contacts.push({ a: ids[i]!, b: ids[j]!, force: impulse * 60 });
        }
      }
    }

    const tops: PhysicsSnapshot["tops"] = [];
    for (const [topId, top] of this.tops) {
      const distance = Math.hypot(top.x, top.z);
      const y = this.floorY(distance) + top.halfHeight;
      const half = top.tilt / 2;
      const [axisX, axisZ] = top.tiltAxis;
      tops.push({
        id: topId,
        p: [top.x, y, top.z],
        v: [top.vx, 0, top.vz],
        q: [axisX * Math.sin(half), 0, axisZ * Math.sin(half), Math.cos(half)],
        av: [0, top.spin, 0],
        spin: top.spin,
        tilt: top.tilt,
        out: distance > radius + 0.4 || y < -depth - 0.8,
      });
    }
    return { tops, contacts };
  }
}
