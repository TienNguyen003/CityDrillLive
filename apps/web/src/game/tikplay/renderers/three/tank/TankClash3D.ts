import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type {
  TankBoomView,
  TankClashSnapshot,
  TankClashTankView,
  TankShellView,
  TikplayFx,
  TikplaySnapshot,
} from "@vlg/shared";
import type { ThreeGameRenderer } from "../index";
import type { ThreeStage } from "../ThreeStage";
import { SnapshotTimeline, clamp01, lerp, lerpAngle } from "../interpolate";
import { InstancedPool } from "../shared/InstancedPool";
import { ParticlePool } from "../shared/ParticlePool";
import { addToyLighting } from "../shared/lights";
import { disposeMaterial } from "../shared/dispose";
import { LabelLayer, drawLabelText, roundedRectPath } from "../shared/labelLayer";
import { buildStadium, type StadiumBuild } from "./field";
import { buildTankModel, type TankModel } from "./tankModel";
import { createGlowTexture, createVoidTexture } from "./textures";
import {
  BOOM_DURATION_MS,
  BOOM_EXCITEMENT,
  CAMERA_FOV,
  CAMERA_POSITION,
  CAMERA_TARGET,
  SHELL_TELEPORT_DISTANCE,
  TANK_SCALE,
  TANK_TELEPORT_DISTANCE,
  WORLD_CENTER_X,
  WORLD_TO_THREE,
  worldToX,
  worldToZ,
} from "./constants";

/**
 * Tank Clash 3D - renderer chính (bước 3).
 *
 * Kiến trúc:
 * - `SnapshotTimeline` nội suy snapshot server (~8Hz) lên 60fps bằng `renderAt` (server ms - 160ms);
 *   teleport/hồi sinh/đổi vòng snap thẳng, không nội suy xuyên vòng.
 * - Sân: `football/soccer_field.fbx` (hoặc procedural) + khán giả InstancedMesh nhảy theo `excitement`
 *   (suy ra client-side từ boom/fx/đồng hồ vòng, không cần đổi contract snapshot).
 * - Xe tăng: 2 InstancedMesh (thân + tháp pháo, `ArmTank.gltf`), khiên lục giác InstancedMesh.
 * - Đạn: InstancedMesh shell + missile; phi trường airstrike + bom server; hố đen (lõi + 3 vòng xoáy).
 * - FX 3 lớp: (1) ring xung kích + flash billboard additive, (2) ParticlePool (lửa/khói/tia lửa/bụi),
 *   (3) LabelLayer 2D (tên + HP + leader + hồi sinh, chữ nổi fx, nhãn hố đen/không kích).
 * - Dispose sạch mọi geometry/material/texture/pool; asset lỗi riêng lẻ fallback trong 3D.
 */

const MAX_TANKS = 110;
const SHELL_CAPACITY = 192;
const MISSILE_CAPACITY = 64;
const RING_CAPACITY = 96;
const FLASH_CAPACITY = 96;
const HOLE_CAPACITY = 12;
const HOLE_RING_CAPACITY = 36;
const PLANE_CAPACITY = 4;

const MAX_LABELS = 28;
const MAX_LABEL_ALIVE = 24;
const HOLE_DURATION_MS = 6000;
const AIRSTRIKE_DURATION_MS = 2600;
const LABEL_FONT = 'Oswald, "Be Vietnam Pro", system-ui, sans-serif';

const FX_EXCITEMENT: Record<string, number> = {
  heal: 0.03,
  shield: 0.04,
  power: 0.12,
  crazy: 0.1,
  missiles: 0.08,
  blackhole: 0.14,
  airstrike: 0.18,
  shield_break: 0.05,
};

const GOLD_COLOR = new THREE.Color(0xffc93c);
const WARM_COLOR = new THREE.Color(0xffe2a0);
const HOLE_RING_RGB: ReadonlyArray<readonly [number, number, number]> = [
  [1.0, 0.42, 0.98],
  [0.72, 0.34, 1.0],
  [0.48, 0.24, 0.98],
];

interface LabelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const rectsOverlap = (a: LabelRect, b: LabelRect, pad: number): boolean =>
  a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;

// ---------------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------------

/** Parse màu CSS (kể cả `hsl(210 90% 60%)` server dùng cho đạn crazy) sang THREE.Color. */
const parseColor = (input: string, out: THREE.Color): THREE.Color => {
  if (input.startsWith("hsl(")) {
    const nums = input.match(/-?\d*\.?\d+/g);
    if (nums && nums.length >= 3) {
      const h = Number.parseFloat(nums[0] ?? "0");
      const s = Number.parseFloat(nums[1] ?? "100") / 100;
      const l = Number.parseFloat(nums[2] ?? "50") / 100;
      return out.setHSL(((((h % 360) + 360) % 360) / 360), clamp01(s), clamp01(l));
    }
  }
  try {
    return out.set(input);
  } catch {
    return out.set(0xffffff);
  }
};

const hexToCss = (color: THREE.Color): string => `#${color.getHexString()}`;

const easeOutCubic = (t: number): number => {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
};

const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp01(t) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
};

const hashHue = (id: string): number => {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 360) / 360;
};

const truncateName = (name: string, max = 12): string => (name.length > max ? `${name.slice(0, max - 1)}…` : name);

const colorize = (geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const color = new THREE.Color(hex);
  const count = geometry.getAttribute("position")?.count ?? 0;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
};

/** Máy bay cường kích toy-like (mũi hướng +Z) với màu theo đỉnh - 1 draw call qua InstancedMesh. */
const buildPlaneGeometry = (): THREE.BufferGeometry | null => {
  const parts: THREE.BufferGeometry[] = [];
  const add = (geom: THREE.BufferGeometry, hex: number, x = 0, y = 0, z = 0): void => {
    geom.translate(x, y, z);
    parts.push(colorize(geom, hex));
  };
  add(new THREE.BoxGeometry(0.36, 0.22, 1.5), 0xdbe4f0);
  const nose = new THREE.ConeGeometry(0.19, 0.5, 10);
  nose.rotateX(Math.PI / 2);
  add(nose, 0xef4444, 0, 0, 0.98);
  add(new THREE.BoxGeometry(2.4, 0.07, 0.5), 0xe2e8f0, 0, 0.05, -0.05);
  add(new THREE.BoxGeometry(2.42, 0.08, 0.14), 0xef4444, 0, 0.055, -0.21);
  add(new THREE.BoxGeometry(0.98, 0.06, 0.3), 0xe2e8f0, 0, 0.06, -0.62);
  add(new THREE.BoxGeometry(0.07, 0.42, 0.34), 0xef4444, 0, 0.26, -0.58);
  const cockpit = new THREE.SphereGeometry(0.14, 8, 6);
  cockpit.scale(0.8, 0.7, 1.7);
  add(cockpit, 0x38bdf8, 0, 0.14, 0.2);
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (merged) {
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
  }
  return merged;
};

interface TankState {
  color: THREE.Color;
  baseCss: string;
  spawn: number;
  powerMix: number;
  hue: number;
  wasAlive: boolean;
}

interface RenderTank {
  id: string;
  name: string;
  kills: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnIn: number;
  X: number;
  Z: number;
  powerMix: number;
  shield: boolean;
  cssColor: string;
  pillCss: string;
}

interface PendingBurst {
  at: number;
  kind: "boom" | "fx";
  boom?: TankBoomView;
  fx?: TikplayFx;
}

interface AliveLabelPlan {
  tank: RenderTank;
  isLeader: boolean;
  fontPx: number;
  padX: number;
  pillH: number;
  pillW: number;
  px: number;
  py: number;
  barH: number;
  barY: number;
  rect: LabelRect;
  nameText: string;
  killsText: string;
  starW: number;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export const createTankClashThreeRenderer = async (stage: ThreeStage): Promise<ThreeGameRenderer> => {
  const scene = stage.scene;
  const camera = stage.camera;

  camera.fov = CAMERA_FOV;
  camera.position.set(CAMERA_POSITION.x, CAMERA_POSITION.y, CAMERA_POSITION.z);
  camera.lookAt(CAMERA_TARGET.x, CAMERA_TARGET.y, CAMERA_TARGET.z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  scene.background = new THREE.Color(0x0a1220);

  const labelParent = stage.canvas.parentElement;
  if (!labelParent) throw new Error("TankClash3D: thiếu host chứa canvas");

  const lighting = addToyLighting(scene, {
    hemisphereSky: 0xcfe8ff,
    hemisphereGround: 0xffb46b,
    hemisphereIntensity: 1.05,
    sunColor: 0xfff1d0,
    sunIntensity: 2.3,
    sunOffset: [16, 40, 22],
    target: [0, 0, 0],
    shadowBounds: 36,
    shadowMapSize: 1024,
    shadowBias: -0.0005,
    shadowNormalBias: 0.04,
    shadowRadius: 2,
  });

  const labelLayer = new LabelLayer(labelParent);
  const particles = new ParticlePool();
  scene.add(particles.group);

  const extraPools: InstancedPool[] = [];
  const extraGeometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];

  let stadium: StadiumBuild | null = null;
  let tankModel: TankModel | null = null;
  let disposed = false;

  const cleanup = (): void => {
    if (disposed) return;
    disposed = true;
    labelLayer.dispose();
    for (const pool of extraPools) pool.dispose();
    extraPools.length = 0;
    for (const geometry of extraGeometries) geometry.dispose();
    extraGeometries.length = 0;
    for (const material of extraMaterials) disposeMaterial(material);
    extraMaterials.length = 0;
    for (const texture of extraTextures) texture.dispose();
    extraTextures.length = 0;
    tankModel?.dispose();
    tankModel = null;
    stadium?.dispose();
    stadium = null;
    particles.dispose();
    lighting.dispose();
    scene.background = new THREE.Color(0x0a1220);
    scene.fog = null;
  };

  // ------------------------------------------------------------ Tài nguyên tĩnh
  const makePool = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    capacity: number,
    options: { useColor?: boolean; castShadow?: boolean; receiveShadow?: boolean; name: string },
  ): InstancedPool => {
    extraGeometries.push(geometry);
    extraMaterials.push(material);
    const pool = new InstancedPool({
      geometry,
      material,
      capacity,
      useColor: options.useColor ?? false,
      castShadow: options.castShadow ?? false,
      receiveShadow: options.receiveShadow ?? false,
      ownsResources: false,
      name: options.name,
    });
    extraPools.push(pool);
    scene.add(pool.mesh);
    return pool;
  };

  let builtStadium: StadiumBuild | null = null;
  let builtTank: TankModel | null = null;
  try {
    const results = await Promise.allSettled([buildStadium(stage), buildTankModel(scene, MAX_TANKS)]);
    const stadiumResult = results[0];
    const tankResult = results[1];
    if (stadiumResult.status === "fulfilled") builtStadium = stadiumResult.value;
    if (tankResult.status === "fulfilled") builtTank = tankResult.value;
    if (stage.isDisposed || !builtStadium || !builtTank) {
      builtStadium?.dispose();
      builtTank?.dispose();
      throw new Error("TankClash3D: stage đã huỷ hoặc thiếu tài nguyên");
    }
  } catch (error) {
    cleanup();
    throw error;
  }
  stadium = builtStadium;
  tankModel = builtTank;

  const glowTexture = createGlowTexture();
  extraTextures.push(glowTexture);
  const voidTexture = createVoidTexture();
  extraTextures.push(voidTexture);

  const shieldPool = makePool(
    new THREE.CylinderGeometry(1, 1, 1, 6, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: true,
    }),
    MAX_TANKS,
    { useColor: true, name: "tank-shields" },
  );
  shieldPool.mesh.renderOrder = 2;

  const shellGeometry = new THREE.CapsuleGeometry(0.14, 0.4, 3, 8);
  shellGeometry.rotateX(Math.PI / 2);
  const shellPool = makePool(
    shellGeometry,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.08, flatShading: true, emissive: 0x161616 }),
    SHELL_CAPACITY,
    { useColor: true, name: "tank-shells" },
  );

  const missileGeometry = new THREE.CapsuleGeometry(0.17, 0.5, 3, 8);
  missileGeometry.rotateX(Math.PI / 2);
  const missilePool = makePool(
    missileGeometry,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.08, flatShading: true, emissive: 0x161616 }),
    MISSILE_CAPACITY,
    { useColor: true, name: "tank-missiles" },
  );

  const ringGeometry = new THREE.RingGeometry(0.78, 1, 56);
  ringGeometry.rotateX(-Math.PI / 2);
  const ringPool = makePool(
    ringGeometry,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: true,
    }),
    RING_CAPACITY,
    { useColor: true, name: "fx-rings" },
  );
  ringPool.mesh.renderOrder = 2;

  const flashPool = makePool(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: glowTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
    }),
    FLASH_CAPACITY,
    { useColor: true, name: "fx-flashes" },
  );
  flashPool.mesh.renderOrder = 2;

  const holeCorePool = makePool(
    new THREE.SphereGeometry(1, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0x04010c }),
    HOLE_CAPACITY,
    { name: "hole-cores" },
  );

  const holeDiscGeometry = new THREE.PlaneGeometry(1, 1);
  holeDiscGeometry.rotateX(-Math.PI / 2);
  const holeDiscPool = makePool(
    holeDiscGeometry,
    new THREE.MeshBasicMaterial({
      map: voidTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: true,
    }),
    HOLE_CAPACITY,
    { name: "hole-voids" },
  );
  // Vẽ đĩa tối (normal blend) trước hạt/halo/vòng additive để "khoét" nền cỏ.
  holeDiscPool.mesh.renderOrder = 0;

  const holeRingPool = makePool(
    new THREE.TorusGeometry(1, 0.05, 6, 40),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: true,
    }),
    HOLE_RING_CAPACITY,
    { useColor: true, name: "hole-rings" },
  );
  holeRingPool.mesh.renderOrder = 2;

  let planePool: InstancedPool | null = null;
  const planeGeometry = buildPlaneGeometry();
  if (planeGeometry) {
    planePool = makePool(
      planeGeometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, flatShading: true }),
      PLANE_CAPACITY,
      { name: "strike-planes" },
    );
  }

  // ------------------------------------------------------------ Trạng thái động
  const timeline = new SnapshotTimeline<TankClashSnapshot>({ delayMs: 160 });
  let lastSnapshot: TankClashSnapshot | null = null;
  let lastRound: number | null = null;
  let seeded = false;
  let simTime = 0;
  let excitementBase = 0.08;
  let excitementImpulse = 0;
  let shake = 0;

  const seenFx = new Map<string, number>();
  const seenBooms = new Map<string, number>();
  const pendingBursts: PendingBurst[] = [];
  const tankStates = new Map<string, TankState>();
  const renderTanks: RenderTank[] = [];
  const missileTrail = new Map<string, number>();
  const holeSwirl = new Map<string, number>();
  const planeTrail = new Map<string, number>();

  const dummy = new THREE.Object3D();
  const scratchColor = new THREE.Color();
  const scratchColor2 = new THREE.Color();
  const scratchEuler = new THREE.Euler();

  const resetRoundVisuals = (): void => {
    seenFx.clear();
    seenBooms.clear();
    pendingBursts.length = 0;
    tankStates.clear();
    missileTrail.clear();
    holeSwirl.clear();
    planeTrail.clear();
    particles.clear();
    seeded = false;
    excitementImpulse = 0;
    shake = 0;
  };

  // ------------------------------------------------------------ Phát hạt theo sự kiện
  const emitFxBurst = (fx: TikplayFx): void => {
    const X = worldToX(fx.x);
    const Z = worldToZ(fx.y);
    switch (fx.kind) {
      case "heal":
        particles.emitBurst({
          x: X, y: 0.8, z: Z, count: 9, speed: 2.4, up: 3.4, radius: 0.7, life: 0.75, size: 0.42, endSize: 0.12,
          color: 0xbbf7d0, endColor: 0x22c55e, gravity: -1.2, drag: 1.4,
        });
        break;
      case "shield":
        particles.emitBurst({
          x: X, y: 0.8, z: Z, count: 12, speed: 4.6, up: 1.4, radius: 0.4, life: 0.55, size: 0.44, endSize: 0.1,
          color: 0xbae6fd, endColor: 0x0ea5e9, drag: 2.2,
        });
        break;
      case "power":
        particles.emitBurst({
          x: X, y: 0.9, z: Z, count: 18, speed: 5.6, up: 3.2, radius: 0.5, life: 0.7, size: 0.55, endSize: 0.12,
          color: 0xfff7c2, endColor: 0xf59e0b, gravity: 3, drag: 1.6,
        });
        break;
      case "crazy":
        particles.emitBurst({
          x: X, y: 0.9, z: Z, count: 16, speed: 5.2, up: 3, radius: 0.5, life: 0.65, size: 0.5, endSize: 0.14,
          color: 0xf0abfc, endColor: 0xfacc15, drag: 1.8,
        });
        break;
      case "missiles":
        particles.emitBurst({
          x: X, y: 0.8, z: Z, count: 10, speed: 5.5, up: 2, radius: 0.3, life: 0.45, size: 0.4, endSize: 0.08,
          color: 0xffe0a3, endColor: 0xf97316, drag: 2,
        });
        break;
      case "blackhole":
        particles.emitBurst({
          x: X, y: 0.8, z: Z, count: 16, speed: 6, up: 2, radius: 0.8, life: 0.65, size: 0.55, endSize: 0.12,
          color: 0xf3e8ff, endColor: 0x7c3aed, drag: 1.4,
        });
        break;
      case "airstrike":
        particles.emitBurst({
          x: X, y: 0.8, z: Z, count: 10, speed: 5, up: 2.4, radius: 0.6, life: 0.5, size: 0.45, endSize: 0.1,
          color: 0xffe4b5, endColor: 0xf97316, drag: 1.8,
        });
        break;
      case "shield_hit":
        particles.emitBurst({
          x: X, y: 0.9, z: Z, count: 5, speed: 3.6, up: 1, radius: 0.5, life: 0.32, size: 0.34, endSize: 0.08,
          color: 0xe0f2fe, endColor: 0x38bdf8, drag: 2.4,
        });
        break;
      case "shield_break":
        particles.emitBurst({
          x: X, y: 0.9, z: Z, count: 16, speed: 6.4, up: 1.8, radius: 0.6, life: 0.55, size: 0.46, endSize: 0.08,
          color: 0xe0f2fe, endColor: 0x0284c7, gravity: 4, drag: 1.5,
        });
        break;
      default:
        break;
    }
  };

  const emitBoomBurst = (boom: TankBoomView): void => {
    const X = worldToX(boom.x);
    const Z = worldToZ(boom.y);
    const baseHex = parseColor(boom.color, scratchColor).getHex();
    if (boom.kind === "hit") {
      particles.emitBurst({
        x: X, y: 0.55, z: Z, count: 6, speed: 5.4, up: 1.8, radius: 0.22, life: 0.34, size: 0.5, endSize: 0.08,
        color: 0xfff3b0, endColor: 0xff7a1f, gravity: 9, drag: 1.4,
      });
      particles.emitBurst({
        x: X, y: 0.5, z: Z, count: 2, speed: 1.2, up: 1.4, radius: 0.3, life: 0.5, size: 0.6, endSize: 1.3,
        color: 0x9aa3b8, soft: true, alpha: 0.45, drag: 2,
      });
      return;
    }
    if (boom.kind === "explosion") {
      particles.emitBurst({
        x: X, y: 0.6, z: Z, count: 18, speed: 7.2, up: 1.5, radius: 0.4, life: 0.55, size: 1.0, endSize: 0.2,
        color: 0xfff4b8, endColor: 0xff4a1f, gravity: 6, drag: 1.6,
      });
      particles.emitBurst({
        x: X, y: 0.6, z: Z, count: 9, speed: 8.6, up: 1.2, radius: 0.35, life: 0.62, size: 0.7, endSize: 0.15,
        color: baseHex, endColor: 0xffb020, gravity: 5, drag: 1.8,
      });
      particles.emitBurst({
        x: X, y: 0.7, z: Z, count: 10, speed: 10.5, up: 2, radius: 0.3, life: 0.5, size: 0.26, endSize: 0.04,
        color: 0xffe08a, endColor: 0xff5a1f, gravity: 13, drag: 0.6,
      });
      particles.emitBurst({
        x: X, y: 0.8, z: Z, count: 9, speed: 2.8, up: 3.2, radius: 0.6, life: 1.05, size: 1.0, endSize: 2.6,
        color: 0x7b849c, endColor: 0x3f4658, gravity: -0.8, drag: 1.5, soft: true, alpha: 0.55,
      });
      return;
    }
    if (boom.kind === "airstrike") {
      particles.emitBurst({
        x: X, y: 0.7, z: Z, count: 26, speed: 8.4, up: 1.6, radius: 0.5, life: 0.6, size: 1.25, endSize: 0.22,
        color: 0xfff8cc, endColor: 0xff4a1f, gravity: 6, drag: 1.5,
      });
      particles.emitBurst({
        x: X, y: 0.7, z: Z, count: 10, speed: 10.5, up: 2, radius: 0.4, life: 0.55, size: 0.3, endSize: 0.05,
        color: 0xfff0a8, endColor: 0xff6a1f, gravity: 13, drag: 0.6,
      });
      particles.emitBurst({
        x: X, y: 0.9, z: Z, count: 14, speed: 3.4, up: 3.8, radius: 0.8, life: 1.2, size: 1.2, endSize: 3.2,
        color: 0x868ea3, endColor: 0x3a4152, gravity: -0.9, drag: 1.5, soft: true, alpha: 0.55,
      });
      return;
    }
    // blackhole
    particles.emitBurst({
      x: X, y: 0.7, z: Z, count: 14, speed: 6.4, up: 1.6, radius: 0.5, life: 0.55, size: 0.62, endSize: 0.1,
      color: 0xf3e8ff, endColor: 0x7c3aed, gravity: 2, drag: 1.8,
    });
    particles.emitBurst({
      x: X, y: 0.6, z: Z, count: 7, speed: 8, up: 1.2, radius: 0.3, life: 0.45, size: 0.3, endSize: 0.05,
      color: baseHex, endColor: 0xc084fc, gravity: 6, drag: 1,
    });
  };

  // ------------------------------------------------------------ Nhãn 2D
  const drawLabels = (ctx: CanvasRenderingContext2D, to: TankClashSnapshot, renderAt: number, leaderId: string | null): void => {
    const w = labelLayer.width;
    const h = labelLayer.height;
    const ui = clamp01(w / 1500);
    const scale = 0.52 + ui * 0.7; // 0.82 (canvas 640) .. 1.22 (1920)
    const small = w < 900;

    const occupied: LabelRect[] = [];
    const gap = Math.max(1.5, 2 * scale);
    const fits = (rect: LabelRect, pad = gap): boolean => {
      for (const other of occupied) if (rectsOverlap(rect, other, pad)) return false;
      return true;
    };

    const total = renderTanks.length;

    // ---- Nhãn cảnh báo (hố đen / không kích): ưu tiên cao nhất — vẽ & giữ chỗ TRƯỚC
    //      khi xếp nhãn xe, kẹp trong lòng sân để không đè LED / khán đài / HUD.
    const fieldTop = h * 0.372;
    const fieldBottom = h * 0.775;
    const hazardMinX = w * 0.205;
    const hazardMaxX = w * 0.795;
    const pushHazard = (
      text: string,
      worldX: number,
      worldY: number,
      hover3d: number,
      fontPx: number,
      color: string,
      stroke: string,
      strokeWidth: number,
      alpha: number,
    ): void => {
      const pt = labelLayer.project(worldToX(worldX), hover3d, worldToZ(worldY), camera);
      if (!pt.visible) return;
      const font = `italic 900 ${fontPx}px ${LABEL_FONT}`;
      ctx.font = font;
      const halfW = ctx.measureText(text).width / 2 + 4;
      const lx = Math.min(hazardMaxX - halfW, Math.max(hazardMinX + halfW, pt.x));
      const ly = Math.min(fieldBottom, Math.max(fieldTop, pt.y));
      const rect: LabelRect = { x: lx - halfW, y: ly - fontPx * 0.64, w: halfW * 2, h: fontPx * 1.28 };
      drawLabelText(ctx, text, lx, ly, { font, color, stroke, strokeWidth, alpha });
      occupied.push(rect);
    };

    for (const hole of to.data.blackHoles) {
      const remaining = hole.until - renderAt;
      if (remaining <= 0) continue;
      pushHazard(
        `HỐ ĐEN · ${truncateName(hole.ownerName.toUpperCase(), 16)}`,
        hole.x,
        hole.y,
        4.3,
        Math.max(10, 15.5 * scale),
        "#f5d0fe",
        "rgba(30,8,60,0.95)",
        Math.max(3, 4.5 * scale),
        clamp01(remaining / 500),
      );
    }
    for (const strike of to.data.airstrikes) {
      const remaining = strike.until - renderAt;
      if (remaining <= 0) continue;
      const pulse = 0.8 + 0.2 * Math.sin(simTime * 12);
      pushHazard(
        `KHÔNG KÍCH · ${truncateName(strike.ownerName.toUpperCase(), 16)}`,
        strike.x,
        strike.y,
        4.9,
        Math.max(10.5, 17 * scale),
        "#fdba74",
        "rgba(40,12,2,0.95)",
        Math.max(3.4, 5 * scale),
        pulse,
      );
    }

    // ---- Lên kế hoạch nhãn xe còn sống (ưu tiên leader → kills → máu) để
    //      các nhãn khác né chỗ, và canvas nhỏ chỉ giữ các nhãn không đè nhau.
    const aliveCandidates: RenderTank[] = [];
    for (const tank of renderTanks) if (tank.alive) aliveCandidates.push(tank);
    if (total > MAX_LABELS) {
      aliveCandidates.sort(
        (a, b) =>
          b.kills - a.kills ||
          b.hp / Math.max(1, b.maxHp) - a.hp / Math.max(1, a.maxHp) ||
          b.powerMix - a.powerMix,
      );
      aliveCandidates.length = Math.min(aliveCandidates.length, MAX_LABEL_ALIVE);
    }
    aliveCandidates.sort(
      (a, b) =>
        Number(b.id === leaderId) - Number(a.id === leaderId) ||
        b.kills - a.kills ||
        b.hp / Math.max(1, b.maxHp) - a.hp / Math.max(1, a.maxHp) ||
        b.powerMix - a.powerMix,
    );

    const tankFont = Math.max(8.6, 13.6 * scale);
    const aliveFont = `italic 800 ${tankFont}px ${LABEL_FONT}`;
    const pillH = Math.round(tankFont * 1.46);
    const padX = Math.max(4.5, Math.round(tankFont * 0.52));
    const barH = Math.max(2.8, 4.4 * scale);
    const plans: AliveLabelPlan[] = [];
    const maxPlans = small ? 12 : MAX_LABEL_ALIVE;
    for (const tank of aliveCandidates) {
      if (plans.length >= maxPlans) break;
      const hover = 2.3 + 0.35 * tank.powerMix;
      const pt = labelLayer.project(tank.X, hover, tank.Z, camera);
      if (!pt.visible) continue;
      const x = pt.x;
      const y = pt.y;
      if (x < 20 || x > w - 20 || y < 12 || y > h + 40) continue;

      const isLeader = tank.id === leaderId;
      const nameText = truncateName(tank.name, small ? 9 : 12);
      const killsText = tank.kills > 0 ? `${tank.kills}` : "";
      ctx.font = aliveFont;
      const starW = isLeader ? tankFont * 0.95 : 0;
      const nameW = ctx.measureText(nameText).width;
      const killsW = killsText ? ctx.measureText(killsText).width : 0;
      const killsGap = killsText ? tankFont * 0.68 : 0;
      const planW = Math.ceil(Math.max(tankFont * 3.2, padX * 2 + starW + nameW + killsGap + killsW));
      const px = Math.round(Math.min(w - 4 - planW, Math.max(4, x - planW / 2)));
      const py = Math.round(y - pillH - 3 * scale);
      const barY = py + pillH + Math.max(1.4, 2.4 * scale);
      const rect: LabelRect = { x: px - 1, y: py - 1, w: planW + 2, h: barY + barH - py + 2 };
      if (!fits(rect, gap)) continue;
      occupied.push(rect);
      plans.push({
        tank,
        isLeader,
        fontPx: tankFont,
        padX,
        pillH,
        pillW: planW,
        px,
        py,
        barH,
        barY,
        rect,
        nameText,
        killsText,
        starW,
      });
    }

    // ---- Chữ nổi từ snapshot.fx: bắt đầu phía trên nhãn tên, đụng chỗ thì đẩy lên.
    //      Bỏ nhãn trùng với hazard (blackhole / airstrike đã có nhãn cảnh báo riêng).
    for (const fx of to.fx) {
      if (!fx.label) continue;
      if (fx.kind === "blackhole" || fx.kind === "airstrike") continue;
      const age = renderAt - fx.bornAt;
      if (age < 0 || age >= fx.ttl) continue;
      const p = age / fx.ttl;
      const pt = labelLayer.project(worldToX(fx.x), 3.55, worldToZ(fx.y), camera);
      if (!pt.visible) continue;
      const rise = (4 + 30 * easeOutCubic(p)) * scale;
      const pop = 0.7 + 0.3 * Math.min(1, p * 7);
      const alpha = p > 0.68 ? clamp01((1 - p) / 0.32) : 1;
      if (alpha <= 0.01) continue;
      const size = Math.max(10, 20 * scale * pop);
      const font = `italic 900 ${size}px ${LABEL_FONT}`;
      ctx.font = font;
      const halfW = ctx.measureText(fx.label).width / 2 + 4;
      const halfH = size * 0.56;
      const lx = Math.min(w - halfW - 4, Math.max(halfW + 4, pt.x));
      let ly = pt.y - rise;
      let rect: LabelRect = { x: lx - halfW, y: ly - halfH, w: halfW * 2, h: halfH * 2 };
      for (let attempt = 0; attempt < 4 && !fits(rect, 1.5); attempt += 1) {
        ly -= size * 1.12;
        rect = { x: lx - halfW, y: ly - halfH, w: halfW * 2, h: halfH * 2 };
      }
      occupied.push(rect);
      drawLabelText(ctx, fx.label, lx, ly, {
        font,
        color: fx.color,
        stroke: "rgba(10,8,22,0.95)",
        strokeWidth: Math.max(3.5, 5.5 * scale),
        alpha,
      });
    }

    // ---- Nhãn tên + HP xe còn sống (vẽ từ ít ưu tiên → leader nằm trên cùng).
    const drawOrder = plans.slice().sort(
      (a, b) =>
        Number(a.isLeader) - Number(b.isLeader) ||
        a.tank.kills - b.tank.kills ||
        a.tank.hp / Math.max(1, a.tank.maxHp) - b.tank.hp / Math.max(1, b.tank.maxHp),
    );
    for (const plan of drawOrder) {
      const {
        tank,
        isLeader,
        px,
        py,
        pillW,
        pillH: pHeight,
        padX: pPad,
        barY,
        barH: bHeight,
        nameText,
        killsText,
        starW,
        fontPx,
      } = plan;
      ctx.save();
      // Nền pill.
      roundedRectPath(ctx, px, py, pillW, pHeight, pHeight / 2);
      ctx.fillStyle = tank.pillCss;
      ctx.fill();
      // Highlight cạnh trên cho cảm giác khối đồ chơi.
      roundedRectPath(ctx, px + 2, py + 1.5, pillW - 4, Math.max(2, pHeight * 0.36), pHeight * 0.3);
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fill();
      // Viền (leader: vàng sao).
      roundedRectPath(ctx, px, py, pillW, pHeight, pHeight / 2);
      if (isLeader) {
        ctx.strokeStyle = "#ffd23f";
        ctx.lineWidth = Math.max(1.8, 2.6 * scale);
      } else {
        ctx.strokeStyle = "rgba(6,10,22,0.8)";
        ctx.lineWidth = Math.max(1.2, 1.9 * scale);
      }
      ctx.stroke();

      const cy = py + pHeight / 2 + 1;
      const textOutlined = (text: string, tx: number, align: CanvasTextAlign, fill: string): void => {
        ctx.textAlign = align;
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(2, fontPx * 0.22);
        ctx.strokeStyle = "rgba(8,10,20,0.62)";
        ctx.strokeText(text, tx, cy);
        ctx.fillStyle = fill;
        ctx.fillText(text, tx, cy);
      };
      let cursor = px + pPad;
      if (isLeader) {
        textOutlined("★", cursor + starW * 0.45, "center", "#ffe066");
        cursor += starW;
      }
      textOutlined(nameText, cursor, "left", "#ffffff");
      if (killsText) textOutlined(killsText, px + pillW - pPad, "right", "#ffe066");

      // Thanh máu.
      roundedRectPath(ctx, px, barY, pillW, bHeight, bHeight / 2);
      ctx.fillStyle = "rgba(6,10,22,0.8)";
      ctx.fill();
      const ratio = clamp01(tank.hp / Math.max(1, tank.maxHp));
      if (ratio > 0.002) {
        const innerW = Math.max(bHeight - 2, (pillW - 2) * ratio);
        roundedRectPath(ctx, px + 1, barY + 1, innerW, bHeight - 2, (bHeight - 2) / 2);
        ctx.fillStyle = ratio > 0.5 ? "#4ade80" : ratio > 0.25 ? "#facc15" : "#f87171";
        ctx.fill();
      }
      roundedRectPath(ctx, px, barY, pillW, bHeight, bHeight / 2);
      ctx.strokeStyle = "rgba(255,255,255,0.42)";
      ctx.lineWidth = Math.max(1, 1.1 * scale);
      ctx.stroke();
      ctx.restore();
    }

    // ---- Nhãn xe đã chết: chỉ vẽ nếu không đè nhãn nào khác (tránh dồn "HỒI SINH").
    const deadFont = Math.max(8.4, 12.6 * scale);
    const deadPillH = Math.round(deadFont * 1.42);
    const deadPad = Math.max(4.5, deadFont * 0.6);
    for (const tank of renderTanks) {
      if (tank.alive) continue;
      if (small && total > 12) continue;
      const pt = labelLayer.project(tank.X, 1.9, tank.Z, camera);
      if (!pt.visible) continue;
      const text = `HỒI SINH ${Math.max(0, tank.respawnIn)}s`;
      ctx.font = `italic 800 ${deadFont}px ${LABEL_FONT}`;
      const pillW = Math.ceil(ctx.measureText(text).width + deadPad * 2);
      const px = Math.round(pt.x - pillW / 2);
      const py = Math.round(pt.y - deadPillH - 2);
      if (px < 6 || px + pillW > w - 6 || py < 4 || py + deadPillH > h - 6) continue;
      const rect: LabelRect = { x: px, y: py, w: pillW, h: deadPillH };
      if (!fits(rect, 2)) continue;
      occupied.push(rect);
      const blink = 0.62 + 0.22 * Math.sin(simTime * 6 + tank.X * 0.7);
      ctx.save();
      ctx.globalAlpha = blink;
      roundedRectPath(ctx, px, py, pillW, deadPillH, deadPillH / 2);
      ctx.fillStyle = "rgba(9,13,26,0.82)";
      ctx.fill();
      ctx.strokeStyle = tank.cssColor;
      ctx.lineWidth = Math.max(1.2, 1.8 * scale);
      ctx.stroke();
      ctx.fillStyle = "#fde68a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, px + pillW / 2, py + deadPillH / 2 + 0.5);
      ctx.restore();
    }
  };

  // ------------------------------------------------------------ Vòng cập nhật
  const update = (raw: TikplaySnapshot, nowMs: number, dtSec: number): void => {
    if (disposed || raw.game !== "tank-clash") return;
    const snap = raw as TankClashSnapshot;
    if (snap !== lastSnapshot) {
      lastSnapshot = snap;
      timeline.push(snap, nowMs);
    }
    const dt = Math.min(0.1, Math.max(0, dtSec));
    simTime += dt;

    const sample = timeline.sample(nowMs);
    if (!sample || !stadium || !tankModel) {
      labelLayer.begin();
      stadium?.update(dt, simTime, excitementBase);
      return;
    }
    const { from, to, t, renderAt } = sample;
    const kPos = Math.min(1.8, Math.max(0, t));
    const kAlpha = clamp01(t);
    const usingPrev = t < 1;
    const effects = to.config.effects;
    const groundY = stadium.groundY;

    // ---- Đổi vòng: dọn sạch hiệu ứng cũ, bung hype cho vòng mới.
    const roundNumber = to.round.number;
    if (lastRound !== null && roundNumber !== lastRound) {
      resetRoundVisuals();
      excitementImpulse = 0.3;
    }
    lastRound = roundNumber;

    // ---- Phát hiện boom/fx mới để phát hạt + cộng excitement (lần đầu chỉ seed, không nổ).
    for (const boom of to.data.booms) {
      if (seenBooms.has(boom.id)) continue;
      seenBooms.set(boom.id, boom.bornAt);
      if (!seeded) continue;
      pendingBursts.push({ at: boom.bornAt, kind: "boom", boom });
      excitementImpulse = Math.min(1.4, excitementImpulse + (BOOM_EXCITEMENT[boom.kind] ?? 0.1));
      if (boom.kind === "explosion") shake = Math.min(1, shake + (effects.screenShake ? 0.32 : 0.12));
      else if (boom.kind === "airstrike") shake = Math.min(1, shake + (effects.screenShake ? 0.46 : 0.16));
      else if (boom.kind === "blackhole") shake = Math.min(1, shake + (effects.screenShake ? 0.34 : 0.1));
      else if (effects.screenShake) shake = Math.min(1, shake + 0.035);
    }
    for (const fx of to.fx) {
      if (seenFx.has(fx.id)) continue;
      seenFx.set(fx.id, fx.bornAt);
      if (!seeded) continue;
      pendingBursts.push({ at: fx.bornAt, kind: "fx", fx });
      const weight = FX_EXCITEMENT[fx.kind] ?? 0;
      if (weight > 0) excitementImpulse = Math.min(1.4, excitementImpulse + weight);
    }
    seeded = true;
    // Dọn id cũ để set không phình theo thời gian.
    if (seenBooms.size > 256) {
      for (const [id, bornAt] of seenBooms) if (renderAt - bornAt > 8000) seenBooms.delete(id);
    }
    if (seenFx.size > 256) {
      for (const [id, bornAt] of seenFx) if (renderAt - bornAt > 8000) seenFx.delete(id);
    }

    // ---- Bung hạt đúng thời điểm server (renderAt) để khớp vòng/flash.
    if (pendingBursts.length > 0) {
      let write = 0;
      for (let i = 0; i < pendingBursts.length; i += 1) {
        const item = pendingBursts[i];
        if (!item) continue;
        if (renderAt + 10 >= item.at) {
          if (renderAt - item.at <= 900) {
            if (item.kind === "boom" && item.boom) emitBoomBurst(item.boom);
            else if (item.kind === "fx" && item.fx) emitFxBurst(item.fx);
          }
        } else {
          pendingBursts[write] = item;
          write += 1;
        }
      }
      pendingBursts.length = write;
    }

    // ---- Excitement (suy ra client-side) + rung camera.
    const remainingSec = to.round.remainingSec;
    const baseline = to.round.status === "running" ? 0.08 : 0.14;
    const late =
      to.round.status === "running" && remainingSec <= 15 ? (1 - Math.max(0, remainingSec) / 15) * 0.42 : 0;
    const targetBase = clamp01(baseline + late);
    excitementBase += (targetBase - excitementBase) * (1 - Math.exp(-dt * 3.5));
    excitementImpulse *= Math.exp(-dt / 1.5);
    if (excitementImpulse < 0.002) excitementImpulse = 0;
    const excitement = clamp01(excitementBase + excitementImpulse * 0.85);
    shake *= Math.exp(-dt * 6.5);
    if (shake < 0.002) shake = 0;
    stadium.update(dt, simTime, excitement);

    camera.position.set(CAMERA_POSITION.x, CAMERA_POSITION.y, CAMERA_POSITION.z);
    if (shake > 0) {
      camera.position.x += Math.sin(simTime * 91) * shake * 0.34;
      camera.position.y += Math.cos(simTime * 77) * shake * 0.26;
      camera.position.z += Math.sin(simTime * 67 + 1.3) * shake * 0.22;
    }
    camera.lookAt(CAMERA_TARGET.x, CAMERA_TARGET.y, CAMERA_TARGET.z);
    camera.updateMatrixWorld();

    // ---- Xe tăng.
    const { hullPool, turretPool } = tankModel;
    hullPool.begin();
    turretPool.begin();
    shieldPool.begin();

    const prevTanks = new Map<string, TankClashTankView>();
    for (const tank of from.data.tanks) prevTanks.set(tank.id, tank);
    const seenTankIds = new Set<string>();
    let leaderId: string | null = null;
    let leaderKills = 0;
    for (const tank of to.data.tanks) {
      if (tank.alive && tank.kills > leaderKills) {
        leaderKills = tank.kills;
        leaderId = tank.id;
      }
    }
    if (leaderKills <= 0) leaderId = null;

    renderTanks.length = 0;
    let renderCount = 0;
    for (const tank of to.data.tanks) {
      seenTankIds.add(tank.id);
      const prev = prevTanks.get(tank.id) ?? null;
      const discrete = usingPrev && prev ? prev : tank;

      let state = tankStates.get(tank.id);
      if (!state) {
        const color = parseColor(tank.color, new THREE.Color());
        state = { color, baseCss: hexToCss(color), spawn: 0, powerMix: 0, hue: hashHue(tank.id), wasAlive: false };
        tankStates.set(tank.id, state);
      }
      const aliveNow = discrete.alive;
      if (aliveNow && !state.wasAlive) state.spawn = 0;
      state.wasAlive = aliveNow;
      if (state.spawn < 1) state.spawn = Math.min(1, state.spawn + dt / 0.26);
      const powerTarget = aliveNow && discrete.power ? 1 : 0;
      state.powerMix += (powerTarget - state.powerMix) * (1 - Math.exp(-dt * 12));
      if (Math.abs(powerTarget - state.powerMix) < 0.002) state.powerMix = powerTarget;

      let x = tank.x;
      let y = tank.y;
      let angle = tank.angle;
      let turret = tank.turret;
      if (prev) {
        const dx = tank.x - prev.x;
        const dy = tank.y - prev.y;
        const teleported = dx * dx + dy * dy > TANK_TELEPORT_DISTANCE * TANK_TELEPORT_DISTANCE;
        const aliveEdge = prev.alive !== tank.alive;
        if (teleported || aliveEdge) {
          // Teleport / hồi sinh / vừa chết: giữ trạng thái `from` tới khi renderAt vượt snapshot `to`.
          if (usingPrev) {
            x = prev.x;
            y = prev.y;
            angle = prev.angle;
            turret = prev.turret;
          }
        } else {
          x = lerp(prev.x, tank.x, kPos);
          y = lerp(prev.y, tank.y, kPos);
          angle = lerpAngle(prev.angle, tank.angle, kAlpha);
          turret = lerpAngle(prev.turret, tank.turret, kAlpha);
        }
      }
      const X = worldToX(x);
      const Z = worldToZ(y);
      const hp = prev ? lerp(prev.hp, tank.hp, kAlpha) : tank.hp;
      const maxHp = Math.max(1, discrete.maxHp);
      const kills = discrete.kills;
      const crazy = aliveNow && discrete.crazy;
      const shield = aliveNow && discrete.shieldHp > 0 && discrete.shieldUntil > renderAt;

      // Màu thân: màu người chơi → vàng khi power → rainbow khi crazy.
      const color = scratchColor.copy(state.color);
      if (state.powerMix > 0.001) color.lerp(GOLD_COLOR, state.powerMix);
      if (crazy) color.setHSL((simTime * 0.22 + state.hue) % 1, 0.92, 0.56);

      if (aliveNow) {
        const pop = 0.55 + 0.45 * easeOutBack(clamp01(state.spawn));
        const scale = TANK_SCALE * (1 + 0.22 * state.powerMix) * pop;

        dummy.position.set(X, groundY, Z);
        dummy.rotation.set(0, Math.PI / 2 - angle, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        hullPool.pushMatrix(dummy.matrix, color);

        dummy.rotation.set(0, Math.PI / 2 - turret, 0);
        dummy.updateMatrix();
        turretPool.pushMatrix(dummy.matrix, color);

        if (shield) {
          const pulse = 0.55 + 0.25 * Math.sin(simTime * 8 + state.hue * 6.283);
          const r = 1.55 * (1 + 0.22 * state.powerMix) * pop;
          scratchColor2.setRGB(0.12 * pulse, 0.5 * pulse, 0.86 * pulse);
          dummy.position.set(X, groundY + 0.66 * (1 + 0.22 * state.powerMix), Z);
          dummy.rotation.set(0, simTime * 0.9 + state.hue * 6.283, 0);
          dummy.scale.set(r, 1.3, r);
          dummy.updateMatrix();
          shieldPool.pushMatrix(dummy.matrix, scratchColor2);
        }
      }

      let pillCss = state.baseCss;
      if (aliveNow) {
        if (crazy) pillCss = `hsl(${Math.round(((simTime * 0.22 + state.hue) % 1) * 360)} 92% 56%)`;
        else if (state.powerMix > 0.5) pillCss = "#b45309";
      }

      let record = renderTanks[renderCount];
      if (!record) {
        record = {
          id: "",
          name: "",
          kills: 0,
          hp: 0,
          maxHp: 1,
          alive: true,
          respawnIn: 0,
          X: 0,
          Z: 0,
          powerMix: 0,
          shield: false,
          cssColor: "#ffffff",
          pillCss: "#ffffff",
        };
        renderTanks[renderCount] = record;
      }
      record.id = tank.id;
      record.name = discrete.name;
      record.kills = kills;
      record.hp = hp;
      record.maxHp = maxHp;
      record.alive = aliveNow;
      record.respawnIn = discrete.respawnIn;
      record.X = X;
      record.Z = Z;
      record.powerMix = state.powerMix;
      record.shield = shield;
      record.cssColor = state.baseCss;
      record.pillCss = pillCss;
      renderCount += 1;
    }
    renderTanks.length = renderCount;
    hullPool.end();
    turretPool.end();
    shieldPool.end();
    if (tankStates.size > seenTankIds.size) {
      for (const id of tankStates.keys()) if (!seenTankIds.has(id)) tankStates.delete(id);
    }

    // ---- Đạn (shell + missile).
    shellPool.begin();
    missilePool.begin();
    const prevShells = new Map<string, TankShellView>();
    for (const shell of from.data.shells) prevShells.set(shell.id, shell);
    const seenShellIds = new Set<string>();
    for (const shell of to.data.shells) {
      seenShellIds.add(shell.id);
      const prev = prevShells.get(shell.id);
      let x = shell.x;
      let y = shell.y;
      let ang = shell.angle;
      if (prev) {
        const dx = shell.x - prev.x;
        const dy = shell.y - prev.y;
        if (dx * dx + dy * dy <= SHELL_TELEPORT_DISTANCE * SHELL_TELEPORT_DISTANCE) {
          x = lerp(prev.x, shell.x, kPos);
          y = lerp(prev.y, shell.y, kPos);
          ang = lerpAngle(prev.angle, shell.angle, kAlpha);
        }
      }
      parseColor(shell.color, scratchColor);
      const X = worldToX(x);
      const Z = worldToZ(y);
      const isMissile = shell.kind === "missile";
      dummy.position.set(X, groundY + (isMissile ? 0.85 : 0.55), Z);
      dummy.rotation.set(0, Math.PI / 2 - ang, 0);
      dummy.scale.setScalar(isMissile ? 1.15 : 1);
      dummy.updateMatrix();
      if (isMissile) {
        missilePool.pushMatrix(dummy.matrix, scratchColor);
        let next = missileTrail.get(shell.id);
        if (next === undefined) next = 0.02 + Math.random() * 0.03;
        next -= dt;
        if (next <= 0) {
          next = 0.055;
          const fx = Math.cos(ang);
          const fz = Math.sin(ang);
          particles.emit({
            x: X - fx * 0.45, y: 0.82, z: Z - fz * 0.45, vx: -fx * 2.4, vy: 0.7, vz: -fz * 2.4,
            life: 0.36, size: 0.32, endSize: 0.9, color: 0xffd9a3, endColor: 0x9aa3b8, alpha: 0.5, soft: true, drag: 1.5,
          });
        }
        missileTrail.set(shell.id, next);
      } else {
        shellPool.pushMatrix(dummy.matrix, scratchColor);
      }
    }
    shellPool.end();
    missilePool.end();
    for (const id of missileTrail.keys()) if (!seenShellIds.has(id)) missileTrail.delete(id);

    // ---- FX lớp 1: vòng xung kích + flash (additive, gom chung 1 lượt push).
    ringPool.begin();
    flashPool.begin();
    holeCorePool.begin();
    holeDiscPool.begin();
    holeRingPool.begin();
    planePool?.begin();

    // Nổ.
    for (const boom of to.data.booms) {
      const age = renderAt - boom.bornAt;
      if (age < 0) continue;
      const duration = BOOM_DURATION_MS[boom.kind] ?? 700;
      if (age >= duration) continue;
      const p = age / duration;
      const r = boom.radius * WORLD_TO_THREE;
      parseColor(boom.color, scratchColor);
      const bx = worldToX(boom.x);
      const bz = worldToZ(boom.y);

      // Vòng xung kích mặt đất.
      const ringScale = r * (0.55 + 1.75 * easeOutCubic(p));
      const fade = Math.pow(1 - p, 1.6);
      scratchColor2.copy(scratchColor).lerp(WARM_COLOR, 0.45 * (1 - p)).multiplyScalar(fade * 2.4);
      dummy.position.set(bx, groundY + 0.03, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(ringScale, 1, ringScale);
      dummy.updateMatrix();
      ringPool.pushMatrix(dummy.matrix, scratchColor2);
      if (r >= 1.9) {
        // Vòng echo phía trong cho nổ lớn.
        const p2 = clamp01(p + 0.16);
        const f2 = Math.pow(1 - p2, 1.8);
        const s2 = r * (0.35 + 1.05 * easeOutCubic(clamp01(p * 1.4)));
        scratchColor2.copy(scratchColor).lerp(WARM_COLOR, 0.7).multiplyScalar(f2 * 1.8);
        dummy.scale.set(s2, 1, s2);
        dummy.updateMatrix();
        ringPool.pushMatrix(dummy.matrix, scratchColor2);
      }

      // Flash billboard ở tâm.
      const fp = clamp01(p / 0.5);
      const flashSize = r * (1.5 + 1.8 * easeOutCubic(fp));
      scratchColor2.copy(WARM_COLOR).lerp(scratchColor, 0.55 * fp).multiplyScalar(Math.pow(1 - fp, 2.2) * 1.85);
      dummy.position.set(bx, groundY + 0.5 + r * 0.18, bz);
      dummy.quaternion.copy(camera.quaternion);
      dummy.scale.set(flashSize, flashSize, 1);
      dummy.updateMatrix();
      flashPool.pushMatrix(dummy.matrix, scratchColor2);
    }

    // Hố đen.
    for (const hole of to.data.blackHoles) {
      const remaining = hole.until - renderAt;
      if (remaining <= -40) continue;
      const progress = clamp01(1 - remaining / HOLE_DURATION_MS);
      const grow = easeOutCubic(clamp01(progress * 3));
      const endFade = clamp01(remaining / 320);
      const r = 1.7 * grow * (0.4 + 0.6 * endFade) * (0.55 + 0.45 * easeOutCubic(clamp01(progress * 4)));
      const hx = worldToX(hole.x);
      const hz = worldToZ(hole.y);

      // Đĩa tối (void) phủ lên cỏ để các vòng tím additive nổi rõ.
      const discScale = r * 5.0;
      dummy.position.set(hx, groundY + 0.025, hz);
      dummy.rotation.set(0, simTime * 0.55, 0);
      dummy.scale.set(discScale, 1, discScale);
      dummy.updateMatrix();
      holeDiscPool.pushMatrix(dummy.matrix);

      // Lõi đen.
      dummy.position.set(hx, groundY + 0.5, hz);
      dummy.rotation.set(0, simTime * 0.6, 0);
      dummy.scale.set(r * 0.74, r * 0.62, r * 0.74);
      dummy.updateMatrix();
      holeCorePool.pushMatrix(dummy.matrix);

      // Quầng tím (billboard additive, gọn trong đĩa tối).
      const glowSize = r * 5.8;
      scratchColor2.setRGB(0.55, 0.24, 1.0).multiplyScalar(0.4 * grow * endFade);
      dummy.position.set(hx, groundY + 0.85, hz);
      dummy.quaternion.copy(camera.quaternion);
      dummy.scale.set(glowSize, glowSize, 1);
      dummy.updateMatrix();
      flashPool.pushMatrix(dummy.matrix, scratchColor2);

      // 3 vòng xoáy nghiêng quay quanh hõm.
      for (let i = 0; i < 3; i += 1) {
        const ringR = r * (1.12 + i * 0.44);
        const tilt = Math.PI / 2 + Math.sin(simTime * 1.8 + i * 1.7) * 0.22;
        const spin = simTime * (1.4 + i * 0.55) * (i % 2 === 0 ? 1 : -1);
        dummy.position.set(hx, groundY + 0.8 + Math.sin(simTime * 2 + i) * 0.08, hz);
        dummy.quaternion.setFromEuler(scratchEuler.set(tilt, spin, 0, "YXZ"));
        dummy.scale.setScalar(ringR);
        dummy.updateMatrix();
        const rgb = HOLE_RING_RGB[i] ?? HOLE_RING_RGB[0] ?? [1, 0.42, 0.98];
        const bright =
          (i === 0 ? 1.0 : i === 1 ? 0.86 : 0.7) *
          (0.75 + 0.25 * Math.sin(simTime * 6 - i * 1.4)) *
          grow *
          endFade;
        scratchColor2.setRGB(rgb[0] * bright, rgb[1] * bright, rgb[2] * bright);
        holeRingPool.pushMatrix(dummy.matrix, scratchColor2);
      }

      // Hạt xoáy bị hút vào tâm.
      let next = holeSwirl.get(hole.id) ?? 0;
      next -= dt;
      if (next <= 0 && grow > 0.3 && endFade > 0.2) {
        next = 0.038;
        const a = Math.random() * Math.PI * 2;
        const rad = r * (1.45 + Math.random() * 1.05);
        particles.emit({
          x: hx + Math.cos(a) * rad,
          y: groundY + 0.2 + Math.random() * 0.85,
          z: hz + Math.sin(a) * rad,
          vx: -Math.sin(a) * 3.4 - Math.cos(a) * 2.4,
          vy: 0.2 + Math.random() * 0.28,
          vz: Math.cos(a) * 3.4 - Math.sin(a) * 2.4,
          life: 0.7,
          size: 0.28,
          endSize: 0.05,
          color: 0xf5d0fe,
          endColor: 0x7c3aed,
          drag: 0.35,
        });
      } else if (next < 0) {
        next = 0;
      }
      holeSwirl.set(hole.id, next);
    }
    if (holeSwirl.size > to.data.blackHoles.length) {
      const aliveHoles = new Set(to.data.blackHoles.map((hole) => hole.id));
      for (const id of holeSwirl.keys()) if (!aliveHoles.has(id)) holeSwirl.delete(id);
    }

    // Không kích: máy bay + vòng cảnh báo.
    const aliveStrikes = new Set<string>();
    for (const strike of to.data.airstrikes) {
      aliveStrikes.add(strike.id);
      const remaining = strike.until - renderAt;
      if (remaining <= -60) continue;
      const p = clamp01(1 - remaining / AIRSTRIKE_DURATION_MS);
      const dir: 1 | -1 = strike.x > WORLD_CENTER_X ? -1 : 1;
      const hx = worldToX(strike.x);
      const hz = worldToZ(strike.y);

      // Vòng cảnh báo nhấp nháy trên mặt đất.
      const pulse = 0.5 + 0.5 * Math.sin(simTime * 10);
      const ringScale = 3.3 + pulse * 0.55;
      scratchColor2.setRGB(1.0, 0.42, 0.08).multiplyScalar(0.65 + pulse * 0.55);
      dummy.position.set(hx, groundY + 0.035, hz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(ringScale, 1, ringScale);
      dummy.updateMatrix();
      ringPool.pushMatrix(dummy.matrix, scratchColor2);

      // Máy bay bay ngang phía trên mục tiêu (thấp & gần để đọc rõ, không khuất sau khán đài).
      if (planePool) {
        const pathSpan = 420;
        const planeWorldX = strike.x - dir * pathSpan + dir * p * pathSpan * 2;
        const planeWorldY = strike.y - 34 + Math.sin(p * Math.PI) * 12;
        const planeX = worldToX(planeWorldX);
        const planeZ = worldToZ(planeWorldY);
        const planeY = 9.4 + Math.sin(p * Math.PI) * 1.3;
        dummy.position.set(planeX, planeY, planeZ);
        dummy.rotation.set(0, dir * (Math.PI / 2), dir * 0.22);
        dummy.scale.setScalar(2.3);
        dummy.updateMatrix();
        planePool.pushMatrix(dummy.matrix);

        // Vệt khói sau đuôi.
        let next = planeTrail.get(strike.id);
        if (next === undefined) next = 0;
        next -= dt;
        if (next <= 0 && p > 0.03 && p < 0.97) {
          next = 0.05;
          particles.emit({
            x: planeX - dir * 0.9, y: planeY - 0.1, z: planeZ, vx: -dir * 1.5, vy: 0.4, vz: 0,
            life: 0.45, size: 0.55, endSize: 1.5, color: 0xe8edf5, endColor: 0x8f98ab, alpha: 0.38, soft: true, drag: 1.2,
          });
        } else if (next < 0) {
          next = 0;
        }
        planeTrail.set(strike.id, next);
      }
    }
    for (const id of planeTrail.keys()) if (!aliveStrikes.has(id)) planeTrail.delete(id);

    ringPool.end();
    flashPool.end();
    holeCorePool.end();
    holeDiscPool.end();
    holeRingPool.end();
    planePool?.end();

    // ---- FX lớp 2: cập nhật hạt (gọi trước khi stage.render()).
    particles.update(dt, camera, stage.getBufferHeight());

    // ---- FX lớp 3: nhãn 2D.
    const labelCtx = labelLayer.begin();
    if (labelCtx) drawLabels(labelCtx, to, renderAt, leaderId);
  };

  return {
    update,
    dispose: cleanup,
    getParticleCount: () => particles.liveCount,
  };
};
