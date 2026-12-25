import RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsContact, PhysicsSnapshot, PhysicsTopInput, PhysicsWorld } from "./base.js";

interface BodyRecord {
  rb: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  radius: number;
  mass: number;
  inertia: number;
  spin: number;
  spin0: number;
  seekForce: number;
  wobble: number;
}

const FIXED_DT = 1 / 60;
const SUBSTEPS_MAX = 5;

const rotateVec = (q: RAPIER.Quaternion, v: { x: number; y: number; z: number }) => {
  const { x, y, z, w } = q;
  const ix = w * v.x + y * v.z - z * v.y;
  const iy = w * v.y + z * v.x - x * v.z;
  const iz = w * v.z + x * v.y - y * v.x;
  const iw = -x * v.x - y * v.y - z * v.z;
  return {
    x: ix * w + iw * -x + iy * -z - iz * -y,
    y: iy * w + iw * -y + iz * -x - ix * -z,
    z: iz * w + iw * -z + ix * -y - iy * -x,
  };
};

const cross = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

const normalize = (v: { x: number; y: number; z: number }) => {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
};

const quatFromYAngle = (angle: number) => ({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) });

/** Vật lý Rapier 3D chạy trực tiếp trong tiến trình máy chủ. */
export class RapierPhysics implements PhysicsWorld {
  public readonly name = "rapier";
  private static initialized = false;

  public static async create(arena: Record<string, unknown>): Promise<RapierPhysics> {
    if (!RapierPhysics.initialized) {
      await RAPIER.init();
      RapierPhysics.initialized = true;
    }
    const physics = new RapierPhysics();
    physics.initArena(arena);
    return physics;
  }

  private world!: RAPIER.World;
  private eventQueue!: RAPIER.EventQueue;
  private arena: Record<string, unknown> = {};
  private accumulator = 0;
  private topBodies = new Map<string, BodyRecord>();
  private colliderToTop = new Map<number, string>();

  private constructor() {}

  public initArena(cfg: Record<string, unknown>): void {
    this.arena = { ...(cfg ?? {}) };
    this.topBodies.clear();
    this.colliderToTop.clear();
    this.accumulator = 0;

    const gravity = Math.abs(Number(cfg.gravity ?? 22));
    this.world = new RAPIER.World({ x: 0, y: -gravity, z: 0 });
    this.world.integrationParameters.numSolverIterations = 8;
    this.eventQueue = new RAPIER.EventQueue(true);

    const radius = Number(cfg.radius ?? 6);
    const depth = Number(cfg.bowl_depth ?? 0.85);
    const segments = Math.min(160, Math.max(24, Number(cfg.segments ?? 96)));
    const rings = 12;

    const verts: number[] = [];
    const ringIndex: number[][] = [];
    for (let i = 0; i <= rings; i++) {
      const r = (i / rings) * radius;
      const y = -depth * (r / radius) ** 2;
      const ring: number[] = [];
      for (let j = 0; j < segments; j++) {
        const angle = (j / segments) * Math.PI * 2;
        ring.push(verts.length / 3);
        verts.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
      }
      ringIndex.push(ring);
    }
    const indices: number[] = [];
    const addTri = (i1: number, i2: number, i3: number) => {
      const ax = verts[i1 * 3]!, ay = verts[i1 * 3 + 1]!, az = verts[i1 * 3 + 2]!;
      const bx = verts[i2 * 3]!, by = verts[i2 * 3 + 1]!, bz = verts[i2 * 3 + 2]!;
      const cx = verts[i3 * 3]!, cy = verts[i3 * 3 + 1]!, cz = verts[i3 * 3 + 2]!;
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      const ny = uz * vx - ux * vz;
      if (ny < 0) indices.push(i1, i3, i2);
      else indices.push(i1, i2, i3);
    };
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < segments; j++) {
        const j2 = (j + 1) % segments;
        const a = ringIndex[i]![j]!;
        const b = ringIndex[i]![j2]!;
        const c = ringIndex[i + 1]![j2]!;
        const d = ringIndex[i + 1]![j]!;
        addTri(a, c, d);
        if (i > 0) addTri(a, b, c);
      }
    }
    const floorBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(verts), new Uint32Array(indices))
        .setFriction(Number(cfg.floor_friction ?? 0.9))
        .setRestitution(0.1),
      floorBody,
    );

    const thickness = Number(cfg.wall_thickness ?? 0.35);
    const wallHeight = Number(cfg.wall_height ?? 0.9);
    const wallSegs = 36;
    const wallRadius = radius + thickness / 2;
    const segLen = (2 * Math.PI * radius) / wallSegs;
    for (let i = 0; i < wallSegs; i++) {
      const angle = (i / wallSegs) * Math.PI * 2;
      const x = Math.cos(angle) * wallRadius;
      const z = Math.sin(angle) * wallRadius;
      const rb = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(x, wallHeight / 2 - depth, z)
          .setRotation(quatFromYAngle(Math.PI / 2 - angle)),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(segLen / 2 + 0.02, wallHeight / 2, thickness / 2)
          .setFriction(0.4)
          .setRestitution(0.35),
        rb,
      );
    }
  }

  public addTop(top: PhysicsTopInput): void {
    const id = String(top.id);
    if (this.topBodies.has(id)) this.removeTop(id);
    const radius = Math.max(0.12, Number(top.radius ?? 0.42));
    const height = Math.max(0.1, Number(top.height ?? 0.34));
    const mass = Math.max(0.2, Number(top.mass ?? 1));
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(top.position[0], top.position[1], top.position[2])
        .setLinearDamping(0.12)
        .setAngularDamping(0.04)
        .setCcdEnabled(true),
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(height / 2, radius)
        .setMass(mass)
        .setFriction(Number(top.friction ?? this.arena.top_friction ?? 0.55))
        .setRestitution(Number(top.restitution ?? this.arena.top_restitution ?? 0.45))
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(20),
      rb,
    );
    const spin = Number(top.spin ?? 30);
    rb.setAngvel({ x: 0, y: spin, z: 0 }, true);
    this.topBodies.set(id, {
      rb,
      collider,
      radius,
      mass,
      inertia: 0.5 * mass * radius * radius,
      spin,
      spin0: Math.max(1, spin),
      seekForce: Math.max(0, Number(top.seek_force ?? 16)),
      wobble: 0,
    });
    this.colliderToTop.set(collider.handle, id);
  }

  public removeTop(topId: string): void {
    const body = this.topBodies.get(topId);
    if (!body) return;
    this.colliderToTop.delete(body.collider.handle);
    this.world.removeRigidBody(body.rb);
    this.topBodies.delete(topId);
  }

  public applyImpulse(topId: string, impulse: [number, number, number]): void {
    const body = this.topBodies.get(topId);
    if (!body) return;
    body.rb.applyImpulse({ x: impulse[0], y: impulse[1], z: impulse[2] }, true);
  }

  public boostSpin(topId: string, spin: number): void {
    const body = this.topBodies.get(topId);
    if (!body) return;
    body.spin = Math.max(1, spin);
    body.spin0 = Math.max(body.spin0, body.spin);
    const up = rotateVec(body.rb.rotation(), { x: 0, y: 1, z: 0 });
    body.rb.setAngvel({ x: up.x * body.spin, y: up.y * body.spin, z: up.z * body.spin }, true);
  }

  public reset(): void {
    for (const topId of [...this.topBodies.keys()]) this.removeTop(topId);
    this.accumulator = 0;
  }

  public shutdown(): void {
    this.reset();
  }

  private stepPhysics(dt: number, contacts: Map<string, PhysicsContact>): void {
    const worldUp = { x: 0, y: 1, z: 0 };
    for (const [id, body] of this.topBodies) {
      const rb = body.rb;
      const q = rb.rotation();
      const up = rotateVec(q, worldUp);
      const av = rb.angvel();
      const spinComp = av.x * up.x + av.y * up.y + av.z * up.z;
      const delta = body.spin - spinComp;
      const inertia = body.inertia;
      rb.applyTorqueImpulse(
        { x: up.x * delta * inertia * 0.25, y: up.y * delta * inertia * 0.25, z: up.z * delta * inertia * 0.25 },
        true,
      );
      body.spin *= 0.985 ** dt;

      const dot = Math.max(-1, Math.min(1, up.y));
      const tilt = Math.acos(dot);
      if (tilt > 0.001) {
        const axis = normalize(cross(up, worldUp));
        const spinFactor = Math.max(0, Math.min(1, body.spin / body.spin0));
        const strength = Number(this.arena.balance_force ?? 3.2) * body.mass * Math.sin(tilt) * spinFactor;
        rb.applyTorqueImpulse(
          { x: axis.x * strength * dt, y: axis.y * strength * dt, z: axis.z * strength * dt },
          true,
        );
      }

      const pos = rb.translation();
      let nearest: { x: number; z: number } | null = null;
      let nearestDist = Infinity;
      for (const [otherId, other] of this.topBodies) {
        if (otherId === id) continue;
        const t = other.rb.translation();
        const dx = t.x - pos.x;
        const dz = t.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = { x: dx / (d || 1), z: dz / (d || 1) };
        }
      }
      if (nearest) {
        const lv = rb.linvel();
        const speed = Math.hypot(lv.x, lv.z);
        const throttle = Math.max(0.1, 1 - speed / 5.5);
        const seek = body.seekForce * throttle;
        const swirlFactor = nearestDist < 1.6 ? 0.05 : 0.2;
        const swirl = seek * swirlFactor;
        rb.applyImpulse(
          {
            x: (nearest.x * seek - nearest.z * swirl) * body.mass * dt,
            y: 0,
            z: (nearest.z * seek + nearest.x * swirl) * body.mass * dt,
          },
          true,
        );
      }

      const r = Math.hypot(pos.x, pos.z);
      const arenaRadius = Number(this.arena.radius ?? 6);
      if (r > arenaRadius * 0.2) {
        const rr = r / arenaRadius;
        const pull = Number(this.arena.center_force ?? 25) * rr * rr * body.mass;
        rb.applyImpulse({ x: -(pos.x / r) * pull * dt, y: 0, z: -(pos.z / r) * pull * dt }, true);
      }

      const spinFactor = Math.max(0, Math.min(1, body.spin / body.spin0));
      if (spinFactor < 0.45) {
        body.wobble += dt;
        const strength = (1 - spinFactor) * body.mass * 0.35;
        rb.applyTorqueImpulse(
          {
            x: Math.sin(body.wobble * 13.7) * strength * dt,
            y: 0,
            z: Math.cos(body.wobble * 11.3) * strength * dt,
          },
          true,
        );
      }
    }

    this.world.step(this.eventQueue);

    this.eventQueue.drainContactForceEvents((event) => {
      const t1 = this.colliderToTop.get(event.collider1());
      const t2 = this.colliderToTop.get(event.collider2());
      if (!t1 || !t2 || t1 === t2) return;
      const key = t1 < t2 ? `${t1}|${t2}` : `${t2}|${t1}`;
      const prev = contacts.get(key) ?? { a: t1, b: t2, force: 0 };
      prev.force = Math.max(prev.force, event.totalForceMagnitude());
      contacts.set(key, prev);
    });
  }

  public tick(rawDt: number): PhysicsSnapshot {
    const dt = Math.min(0.12, Math.max(0.001, Number(rawDt ?? FIXED_DT)));
    this.accumulator += dt;
    const contacts = new Map<string, PhysicsContact>();
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < SUBSTEPS_MAX) {
      this.stepPhysics(FIXED_DT, contacts);
      this.accumulator -= FIXED_DT;
      steps += 1;
    }
    if (steps === SUBSTEPS_MAX) this.accumulator = 0;

    const tops: PhysicsSnapshot["tops"] = [];
    for (const [id, body] of this.topBodies) {
      const t = body.rb.translation();
      const v = body.rb.linvel();
      const q = body.rb.rotation();
      const av = body.rb.angvel();
      const up = rotateVec(q, { x: 0, y: 1, z: 0 });
      const tilt = Math.acos(Math.max(-1, Math.min(1, up.y)));
      const r = Math.hypot(t.x, t.z);
      tops.push({
        id,
        p: [t.x, t.y, t.z],
        v: [v.x, v.y, v.z],
        q: [q.x, q.y, q.z, q.w],
        av: [av.x, av.y, av.z],
        spin: body.spin,
        tilt,
        out: t.y < -Number(this.arena.bowl_depth ?? 0.85) - 0.8 || r > Number(this.arena.radius ?? 6) + 0.6,
      });
    }
    return { tops, contacts: [...contacts.values()] };
  }
}
