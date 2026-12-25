import * as THREE from "three";
import { MARBLE_TRACKS, marbleTrackPoint } from "@vlg/shared";
import type { MarbleRushSnapshot, MarbleTrackDef, TikplaySnapshot } from "@vlg/shared";
import type { ThreeGameRenderer } from "../index";
import type { ThreeStage } from "../ThreeStage";
import { clamp01, lerp } from "../interpolate";
import { LabelLayer, drawLabelText, roundedRectPath } from "../shared/labelLayer";
import { ParticlePool } from "../shared/ParticlePool";
import { disposeMaterial, disposeObject3D } from "../shared/dispose";
import { addToyLighting } from "../shared/lights";
import { clearAssetCache, cloneObject3D, enableShadows, loadGltf } from "../shared/assets";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * MARBLE RUSH 3D (khung dọc 9:16) — đua bi trên đảo nổi, dùng bộ kit gốc Kenney Marble
 * (public/assets/tikplay/marble/glb, colormap gốc) cho trụ đỡ, cổng banner, hầm, cây,
 * máng/đường ray trang trí; đường đua bám sát `marbleTrackPoint` và camera bám người dẫn đầu.
 */

const WORLD_W = 607.5;
const CX = WORLD_W / 2;
/** Tỉ lệ ngang/dọc của đảo nổi (đơn vị world). */
const SCALE_X = 0.027;
const TRACK_LEN = 48;
const TRACK_Y = 0.42;
const HALF_W = 2.15;
const ISLAND_TOP = -2.45;
const ISLAND_RX = 16.8;
const ISLAND_RZ = 26.8;
const ISLAND_Z = -1.2;
const MARBLE_R = 1.05;
const MAX_MARBLES = 80;
const MAX_LANES = 1.0;

const toX = (wx: number): number => (wx - CX) * SCALE_X;
const toZ = (normY: number): number => (normY - 0.5) * TRACK_LEN;

interface TrackPt {
  x: number;
  z: number;
  angle: number;
  nx: number;
  nz: number;
}

const trackPointWorld = (trackIndex: number, t: number): TrackPt => {
  const p = marbleTrackPoint(trackIndex, t);
  const a = marbleTrackPoint(trackIndex, Math.max(0, t - 0.004));
  const b = marbleTrackPoint(trackIndex, Math.min(1, t + 0.004));
  const dx = (b.x - a.x) * WORLD_W * SCALE_X;
  const dz = (b.y - a.y) * TRACK_LEN;
  const angle = Math.abs(dx) + Math.abs(dz) > 1e-6 ? Math.atan2(dz, dx) : p.angle;
  return {
    x: toX(p.x * WORLD_W),
    z: toZ(p.y),
    angle,
    nx: -Math.sin(angle),
    nz: Math.cos(angle),
  };
};

/** Yaw để trục X cục bộ của mô hình nằm ngang đường đua. */
const acrossYaw = (angle: number): number => -(angle + Math.PI / 2);

interface ThemeColors {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fog: string;
  cloud: string;
  cloudGlow: string;
  sun: string;
  hemiSky: string;
  hemiGround: string;
  sunLight: string;
  mountainFar: string;
  mountainNear: string;
  rail: string;
  railDark: string;
  accent: string;
}

const THEMES: Record<string, ThemeColors> = {
  sunset: {
    skyTop: "#4f7fe0",
    skyMid: "#ff9e70",
    skyHorizon: "#ffe2a6",
    fog: "#ffd2a2",
    cloud: "#fff6ea",
    cloudGlow: "#ffbe8f",
    sun: "#fff3c2",
    hemiSky: "#fff2df",
    hemiGround: "#d08a5a",
    sunLight: "#fff0c4",
    mountainFar: "#d98aa8",
    mountainNear: "#8a6ad6",
    rail: "#9c74e6",
    railDark: "#6040b0",
    accent: "#fbbf24",
  },
  storm: {
    skyTop: "#121a4a",
    skyMid: "#4a3a9e",
    skyHorizon: "#b98cff",
    fog: "#8f7be0",
    cloud: "#d9d2ff",
    cloudGlow: "#7c6bd6",
    sun: "#e6dcff",
    hemiSky: "#d8d2ff",
    hemiGround: "#5b4b9a",
    sunLight: "#e9e2ff",
    mountainFar: "#6f5cc4",
    mountainNear: "#4a3a94",
    rail: "#a5b4fc",
    railDark: "#4f46a8",
    accent: "#c4b5fd",
  },
  candy: {
    skyTop: "#6c5ce7",
    skyMid: "#f47fc4",
    skyHorizon: "#ffe1f1",
    fog: "#ffd0ea",
    cloud: "#ffffff",
    cloudGlow: "#ffb4dc",
    sun: "#fff0fa",
    hemiSky: "#fff0fa",
    hemiGround: "#c77ab8",
    sunLight: "#fff2fa",
    mountainFar: "#e58fc8",
    mountainNear: "#a070e0",
    rail: "#f1a6dc",
    railDark: "#a54a9e",
    accent: "#fde047",
  },
};

const hexColor = (hex: string): THREE.Color => new THREE.Color(hex);
const disposeQuiet = (obj: THREE.Object3D | null | undefined): void => {
  if (!obj) return;
  obj.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) (m as THREE.Material | undefined)?.dispose?.();
    }
  });
  obj.removeFromParent();
  obj.clear();
};

const truncate = (name: string, max: number): string => (name.length > max ? `${name.slice(0, max - 1)}…` : name);
const hash01 = (id: string): number => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
};

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

const makeTrackTexture = (): THREE.CanvasTexture => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#f9c47a");
  g.addColorStop(0.5, "#f4b166");
  g.addColorStop(1, "#f0a85d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // soft plank seams across the lane
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = "rgba(150,80,30,0.22)";
    ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = "rgba(255,235,190,0.28)";
    ctx.fillRect(0, y + 2, 256, 2);
  }
  // wood/sand grain
  let seed = 1337;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const len = 8 + rnd() * 26;
    ctx.fillStyle = rnd() > 0.5 ? "rgba(255,240,205,0.22)" : "rgba(150,82,35,0.16)";
    ctx.fillRect(x, y, 1.5 + rnd() * 1.5, len);
  }
  // brighter center lane
  const lane = ctx.createLinearGradient(0, 0, 256, 0);
  lane.addColorStop(0, "rgba(255,240,210,0)");
  lane.addColorStop(0.5, "rgba(255,244,215,0.25)");
  lane.addColorStop(1, "rgba(255,240,210,0)");
  ctx.fillStyle = lane;
  ctx.fillRect(48, 0, 160, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
};

const makeGrassTexture = (): THREE.CanvasTexture => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#7fca62";
  ctx.fillRect(0, 0, 256, 256);
  let seed = 91;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const t = rnd();
    ctx.fillStyle = t > 0.66 ? "rgba(166,226,120,0.55)" : t > 0.33 ? "rgba(80,158,70,0.45)" : "rgba(240,232,140,0.35)";
    ctx.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 5);
  }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = "rgba(255,240,170,0.5)";
    ctx.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
};

const makeWaterTexture = (): THREE.CanvasTexture => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#bff3ff");
  g.addColorStop(0.35, "#7fdcff");
  g.addColorStop(0.8, "#5cc4f5");
  g.addColorStop(1, "#d9f8ff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.55)" : "rgba(160,230,255,0.4)";
    ctx.fillRect(4 + ((i * 17) % 40), i * 16 + 2, 3, 26);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
};

const makeEnvMap = (): THREE.Texture => {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, "#eef8ff");
  g.addColorStop(0.42, "#a9dcff");
  g.addColorStop(0.55, "#ffe0b0");
  g.addColorStop(1, "#b0643f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.ellipse(8 + i * 17, 16 + (i % 3) * 6, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

// ---------------------------------------------------------------------------
// GLB template helpers
// ---------------------------------------------------------------------------

interface MeshTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Kích thước sau khi chuẩn hoá gốc toạ độ về đáy-giữa. */
  size: THREE.Vector3;
}

/** Lấy mesh đầu tiên của GLTF, bake transform, đưa gốc về chính giữa đáy. */
const templateFromGltf = (gltf: GLTF, opts: { tint?: number; emissive?: number; emissiveIntensity?: number } = {}): MeshTemplate | null => {
  gltf.scene.updateMatrixWorld(true);
  let found: THREE.Mesh | null = null;
  gltf.scene.traverse((node) => {
    if (!found && (node as THREE.Mesh).isMesh) found = node as THREE.Mesh;
  });
  if (!found) return null;
  const src = found as THREE.Mesh;
  const geometry = src.geometry.clone();
  geometry.applyMatrix4(src.matrixWorld);
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox!;
  const size = bb.getSize(new THREE.Vector3());
  const center = bb.getCenter(new THREE.Vector3());
  geometry.translate(-center.x, -bb.min.y, -center.z);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material = (Array.isArray(src.material) ? src.material[0]! : src.material).clone();
  const std = material as THREE.MeshStandardMaterial;
  if (opts.tint !== undefined && std.color) std.color.setHex(opts.tint);
  if (opts.emissive !== undefined && std.emissive) {
    std.emissive.setHex(opts.emissive);
    std.emissiveIntensity = opts.emissiveIntensity ?? 0.35;
  }
  return { geometry, material, size };
};

interface MarbleState {
  id: string;
  name: string;
  color: string;
  color2: string;
  progress: number;
  target: number;
  rank: number;
  finished: boolean;
  boost: boolean;
  spin: number;
  lane: number;
  x: number;
  z: number;
  angle: number;
}

type EventVis = { id: string; kind: string; x: number; z: number; trackT: number; until: number; bornAt: number; ownerName: string; group: THREE.Group };

export const createMarbleRush3D = (stage: ThreeStage): ThreeGameRenderer => {
  const { scene, camera } = stage;
  const labelParent = stage.canvas.parentElement;
  if (!labelParent) throw new Error("Three renderer: missing canvas parent");
  const labelLayer = new LabelLayer(labelParent);
  const particles = new ParticlePool();
  scene.add(particles.group);

  scene.background = new THREE.Color(0x4f7fe0);
  scene.fog = new THREE.Fog(0xffd2a2, 78, 250);
  camera.fov = 44;
  camera.near = 0.1;
  camera.far = 460;
  camera.position.set(0, 20.5, -55);
  camera.lookAt(0, 0.5, -28);
  camera.updateProjectionMatrix();

  const lighting = addToyLighting(scene, {
    hemisphereSky: 0xfff2df,
    hemisphereGround: 0xd08a5a,
    hemisphereIntensity: 1.15,
    sunColor: 0xfff0c4,
    sunIntensity: 2.35,
    sunOffset: [26, 44, 20],
    shadowBounds: 44,
    shadowMapSize: 1024,
    shadowRadius: 2.4,
  });

  const ownedMats: THREE.Material[] = [];
  const ownedGeoms: THREE.BufferGeometry[] = [];
  const ownedTex: THREE.Texture[] = [];
  const trackMats: THREE.Material[] = [];
  const trackGeoms: THREE.BufferGeometry[] = [];
  let disposed = false;

  // =========================================================== SKY & BACKDROP
  const skyGeo = new THREE.SphereGeometry(200, 28, 18);
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  ownedGeoms.push(skyGeo);
  ownedMats.push(skyMat);

  const applySky = (theme: ThemeColors) => {
    const pos = skyGeo.getAttribute("position");
    const colors = new Float32Array(pos.count * 3);
    const top = hexColor(theme.skyTop);
    const mid = hexColor(theme.skyMid);
    const hor = hexColor(theme.skyHorizon);
    const low = hexColor(theme.fog);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 200;
      if (y > 0.42) c.copy(top);
      else if (y > 0.1) c.copy(top).lerp(mid, 1 - (y - 0.1) / 0.32);
      else if (y > -0.04) c.copy(mid).lerp(hor, 1 - (y + 0.04) / 0.14);
      else c.copy(hor).lerp(low, clamp01(-y * 3));
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    skyGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    skyMat.needsUpdate = true;
  };
  applySky(THEMES.sunset!);
  scene.background = new THREE.Color(THEMES.sunset!.skyTop);

  // Sun + glow (visual sun sits low over the far mountains)
  const sunDir = new THREE.Vector3(0.1, -0.235, 0.967).normalize();
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(9, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff3c2, fog: false, toneMapped: false }),
  );
  sunCore.position.copy(sunDir).multiplyScalar(175);
  scene.add(sunCore);
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(21, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.22, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }),
  );
  sunHalo.position.copy(sunCore.position);
  scene.add(sunHalo);
  ownedGeoms.push(sunCore.geometry as THREE.BufferGeometry, sunHalo.geometry as THREE.BufferGeometry);
  ownedMats.push(sunCore.material as THREE.Material, sunHalo.material as THREE.Material);

  // Far mountain layers (instanced low-poly cones)
  const mountainGeo = new THREE.ConeGeometry(1, 1, 5);
  ownedGeoms.push(mountainGeo);
  const farMat = new THREE.MeshStandardMaterial({ color: 0xd98aa8, roughness: 1, flatShading: true });
  const nearMat = new THREE.MeshStandardMaterial({ color: 0x8a6ad6, roughness: 1, flatShading: true });
  ownedMats.push(farMat, nearMat);
  const farMountains = new THREE.InstancedMesh(mountainGeo, farMat, 20);
  const nearMountains = new THREE.InstancedMesh(mountainGeo, nearMat, 16);
  scene.add(farMountains, nearMountains);
  {
    const d = new THREE.Object3D();
    let seed = 4242;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + rnd() * 0.18;
      const r = 122 + rnd() * 46;
      const h = 30 + rnd() * 16;
      const w = 18 + rnd() * 14;
      d.position.set(Math.cos(a) * r, -60 + h / 2, Math.sin(a) * r);
      d.rotation.set(0, rnd() * Math.PI, 0);
      d.scale.set(w, h, w * (0.7 + rnd() * 0.5));
      d.updateMatrix();
      farMountains.setMatrixAt(i, d.matrix);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2 + rnd() * 0.16;
      const r = 84 + rnd() * 14;
      const h = 20 + rnd() * 11;
      const w = 11 + rnd() * 8;
      d.position.set(Math.cos(a) * r, -44 + h / 2, Math.sin(a) * r + 6);
      d.rotation.set(0, rnd() * Math.PI, 0);
      d.scale.set(w, h, w * (0.8 + rnd() * 0.4));
      d.updateMatrix();
      nearMountains.setMatrixAt(i, d.matrix);
    }
    farMountains.instanceMatrix.needsUpdate = true;
    nearMountains.instanceMatrix.needsUpdate = true;
    farMountains.frustumCulled = false;
    nearMountains.frustumCulled = false;
  }

  // Clouds (one instanced mesh of soft puffs)
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 1, metalness: 0, flatShading: true, emissive: 0xffbe8f, emissiveIntensity: 0.22, fog: false });
  const cloudGeo = new THREE.SphereGeometry(1, 10, 7);
  ownedMats.push(cloudMat);
  ownedGeoms.push(cloudGeo);
  const CLOUD_COUNT = 42;
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, CLOUD_COUNT);
  clouds.frustumCulled = false;
  scene.add(clouds);
  const cloudInstances: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; speed: number; phase: number; baseX: number }> = [];
  {
    let seed = 77;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let idx = 0;
    for (let c = 0; c < 14; c++) {
      const a = -1.15 + (c / 13) * 2.3 + (rnd() - 0.5) * 0.2;
      const r = 108 + rnd() * 48;
      const cx = Math.sin(a) * r * 0.85;
      const cz = Math.cos(a) * r;
      const cy = 20.5 - 0.19 * (cz + 48) + (rnd() - 0.5) * 11;
      const s = 0.52 + rnd() * 0.5;
      const puffs: Array<[number, number, number, number, number, number]> = [
        [0, 0, 0, 9 * s, 3.6 * s, 6 * s],
        [8 * s, -0.4 * s, 0.5 * s, 6.4 * s, 3.0 * s, 5 * s],
        [-8 * s, -0.5 * s, -0.4 * s, 6 * s, 2.6 * s, 4.6 * s],
        [2.5 * s, 2.2 * s, 0, 5.4 * s, 3.2 * s, 4.6 * s],
      ];
      for (const [ox, oy, oz, sx, sy, sz] of puffs) {
        if (idx >= CLOUD_COUNT) break;
        cloudInstances.push({ x: cx + ox, baseX: cx + ox, y: cy + oy, z: cz + oz, sx, sy, sz, speed: 0.25 + rnd() * 0.3, phase: rnd() * Math.PI * 2 });
        idx++;
      }
    }
    clouds.count = cloudInstances.length;
  }

  // =========================================================== ISLAND
  const grassTex = makeGrassTexture();
  const waterTex = makeWaterTexture();
  ownedTex.push(grassTex, waterTex);
  const island = new THREE.Group();
  scene.add(island);

  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, color: 0xffffff, roughness: 0.96, metalness: 0 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0xb07a55, roughness: 1, flatShading: true });
  const dirtDarkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a45, roughness: 1, flatShading: true });
  const dirtDeepMat = new THREE.MeshStandardMaterial({ color: 0x6f463c, roughness: 1, flatShading: true });
  ownedMats.push(grassMat, dirtMat, dirtDarkMat, dirtDeepMat);

  // Đảo cỏ hình elip: phần thân/mỏm đá dùng khối trụ tròn rồi scale theo tỉ lệ đảo.
  const land = new THREE.Group();
  land.position.set(0, 0, ISLAND_Z);
  land.scale.set(ISLAND_RX / 24, 1, ISLAND_RZ / 24);
  island.add(land);

  const grassTopGeo = new THREE.CylinderGeometry(24, 23.1, 2.4, 48);
  const grassTop = new THREE.Mesh(grassTopGeo, grassMat);
  grassTop.position.y = ISLAND_TOP - 1.2;
  grassTop.receiveShadow = true;
  land.add(grassTop);

  const rimGeo = new THREE.CylinderGeometry(24.3, 24.05, 1.6, 48, 1, true);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a6b4d, roughness: 1, side: THREE.DoubleSide, flatShading: true });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.y = ISLAND_TOP - 0.72;
  land.add(rim);

  const dirtGeo1 = new THREE.CylinderGeometry(23.1, 17.2, 8, 28);
  const dirt1 = new THREE.Mesh(dirtGeo1, dirtMat);
  dirt1.position.y = ISLAND_TOP - 2.4 - 4;
  land.add(dirt1);
  const dirtGeo2 = new THREE.CylinderGeometry(17.2, 8.6, 10.5, 20);
  const dirt2 = new THREE.Mesh(dirtGeo2, dirtDarkMat);
  dirt2.position.y = ISLAND_TOP - 10.4 - 5.25;
  land.add(dirt2);
  const dirtGeo3 = new THREE.ConeGeometry(8.6, 11.5, 14);
  const dirt3 = new THREE.Mesh(dirtGeo3, dirtDeepMat);
  dirt3.rotation.x = Math.PI;
  dirt3.position.y = ISLAND_TOP - 20.9 - 5.75;
  land.add(dirt3);
  ownedGeoms.push(grassTopGeo, rimGeo, dirtGeo1, dirtGeo2, dirtGeo3);
  ownedMats.push(rimMat);

  // rocks around the rim (instanced)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x9d8fb8, roughness: 0.95, flatShading: true });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const ROCK_COUNT = 34;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  island.add(rocks);
  ownedMats.push(rockMat);
  ownedGeoms.push(rockGeo);
  {
    const d = new THREE.Object3D();
    let seed = 555;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < ROCK_COUNT; i++) {
      const a = (i / ROCK_COUNT) * Math.PI * 2 + rnd() * 0.1;
      const k = 0.985 + rnd() * 0.025;
      const s = 0.65 + rnd() * 1.15;
      d.position.set(Math.cos(a) * ISLAND_RX * k, ISLAND_TOP - 0.7 - rnd() * 0.9, ISLAND_Z + Math.sin(a) * ISLAND_RZ * k);
      d.rotation.set(rnd() * 2, rnd() * 2, rnd() * 2);
      d.scale.set(s * (1 + rnd() * 0.5), s * (0.7 + rnd() * 0.5), s);
      d.updateMatrix();
      rocks.setMatrixAt(i, d.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.frustumCulled = false;
  }

  // Pond + river + waterfall on the front-right edge of the island
  const waterMat = new THREE.MeshBasicMaterial({ map: waterTex, transparent: true, opacity: 0.94, toneMapped: false, side: THREE.DoubleSide });
  ownedMats.push(waterMat);
  const pondGeo = new THREE.CircleGeometry(1, 30);
  const pond = new THREE.Mesh(pondGeo, new THREE.MeshStandardMaterial({ color: 0x58cdf7, roughness: 0.12, metalness: 0.15, emissive: 0x1b7fb0, emissiveIntensity: 0.35 }));
  pond.rotation.x = -Math.PI / 2;
  pond.scale.set(4.0, 5.3, 1);
  pond.position.set(9.3, ISLAND_TOP + 0.04, 10.0);
  island.add(pond);
  ownedGeoms.push(pondGeo);
  ownedMats.push(pond.material as THREE.Material);
  // bờ cát quanh hồ
  const shoreGeo = new THREE.RingGeometry(1, 1.14, 30);
  const shore = new THREE.Mesh(shoreGeo, new THREE.MeshStandardMaterial({ color: 0xe9cf94, roughness: 1 }));
  shore.rotation.x = -Math.PI / 2;
  shore.scale.set(4.0, 5.3, 1);
  shore.position.set(9.3, ISLAND_TOP + 0.025, 10.0);
  island.add(shore);
  ownedGeoms.push(shoreGeo);
  ownedMats.push(shore.material as THREE.Material);

  // river ribbon from pond to island edge
  const FALL_X = 12.4;
  const FALL_Z = 17.5;
  {
    const from = new THREE.Vector2(10.1, 13.8);
    const to = new THREE.Vector2(FALL_X, FALL_Z + 0.2);
    const dir = to.clone().sub(from);
    const nrm = new THREE.Vector2(-dir.y, dir.x).normalize().multiplyScalar(0.82);
    const pos = new Float32Array([
      from.x - nrm.x, ISLAND_TOP + 0.06, from.y - nrm.y,
      from.x + nrm.x, ISLAND_TOP + 0.06, from.y + nrm.y,
      to.x - nrm.x, ISLAND_TOP + 0.06, to.y - nrm.y,
      to.x + nrm.x, ISLAND_TOP + 0.06, to.y + nrm.y,
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 2.2, 1, 2.2]), 2));
    geo.setIndex([0, 2, 1, 1, 2, 3]);
    geo.computeVertexNormals();
    const river = new THREE.Mesh(geo, waterMat);
    island.add(river);
    ownedGeoms.push(geo);
  }

  // waterfall ribbon (curved fall from edge into mist)
  const FALL_DROP = 22;
  {
    const segs = 16;
    const w = 1.55;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      pts.push(new THREE.Vector3(FALL_X + Math.sin(u * 1.1) * 2.0 + u * 0.4, ISLAND_TOP + 0.05 - u * FALL_DROP, FALL_Z + u * 2.2 + Math.sin(u * 1.1) * 0.8));
    }
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const p = pts[i]!;
      const width = w * (0.86 + 0.34 * Math.sin((i / segs) * Math.PI));
      positions.push(p.x - width, p.y, p.z, p.x + width, p.y, p.z);
      uvs.push(0, i / segs, 1, i / segs);
      if (i < segs) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const fall = new THREE.Mesh(geo, waterMat);
    fall.renderOrder = 1;
    island.add(fall);
    ownedGeoms.push(geo);

    // mist puffs at base
    const mistMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    const mistGeo = new THREE.SphereGeometry(1, 10, 8);
    ownedMats.push(mistMat);
    ownedGeoms.push(mistGeo);
    const mist = new THREE.InstancedMesh(mistGeo, mistMat, 10);
    const d = new THREE.Object3D();
    for (let i = 0; i < 10; i++) {
      const a = i * 2.1;
      const r = 1.2 + (i % 4) * 0.9;
      d.position.set(FALL_X + 2.2 + Math.cos(a) * r, ISLAND_TOP + 0.2 - FALL_DROP + (i % 3) * 0.55, FALL_Z + 2.2 + Math.sin(a) * r * 0.7);
      const s = 1.0 + (i % 3) * 0.55;
      d.scale.set(s * 1.5, s * 0.8, s * 1.2);
      d.updateMatrix();
      mist.setMatrixAt(i, d.matrix);
    }
    mist.instanceMatrix.needsUpdate = true;
    mist.frustumCulled = false;
    island.add(mist);
  }

  // =========================================================== MARBLES (instanced)
  const envTex = makeEnvMap();
  ownedTex.push(envTex);
  const marbleGeo = new THREE.SphereGeometry(MARBLE_R, 26, 20);
  const marbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMap: envTex,
    envMapIntensity: 0.5,
    reflectivity: 0.85,
  });
  const marblesMesh = new THREE.InstancedMesh(marbleGeo, marbleMat, MAX_MARBLES);
  marblesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marblesMesh.castShadow = true;
  marblesMesh.receiveShadow = true;
  marblesMesh.count = 0;
  marblesMesh.frustumCulled = false;
  scene.add(marblesMesh);

  const bandGeo = new THREE.TorusGeometry(MARBLE_R * 0.85, MARBLE_R * 0.175, 8, 30);
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.06 });
  const bandA = new THREE.InstancedMesh(bandGeo, bandMat, MAX_MARBLES);
  const bandB = new THREE.InstancedMesh(bandGeo, bandMat, MAX_MARBLES);
  bandA.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bandB.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bandA.count = 0;
  bandB.count = 0;
  bandA.frustumCulled = false;
  bandB.frustumCulled = false;
  scene.add(bandA, bandB);

  const shadowGeo = new THREE.CircleGeometry(MARBLE_R * 1.08, 18);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x2a1238, transparent: true, opacity: 0.3, depthWrite: false });
  const shadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, MAX_MARBLES);
  shadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shadowMesh.count = 0;
  shadowMesh.frustumCulled = false;
  shadowMesh.renderOrder = 1;
  scene.add(shadowMesh);
  ownedGeoms.push(marbleGeo, bandGeo, shadowGeo);
  ownedMats.push(marbleMat, bandMat, shadowMat);

  // leader halo + crown
  const haloGeo = new THREE.RingGeometry(MARBLE_R * 1.3, MARBLE_R * 1.72, 40);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.visible = false;
  halo.renderOrder = 2;
  scene.add(halo);
  const crown = new THREE.Group();
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.3, metalness: 0.35, emissive: 0xf59e0b, emissiveIntensity: 0.55 });
  const crownBaseGeo = new THREE.CylinderGeometry(0.42, 0.34, 0.3, 6);
  const crownBase = new THREE.Mesh(crownBaseGeo, crownMat);
  crown.add(crownBase);
  const spikeGeo = new THREE.ConeGeometry(0.16, 0.42, 4);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(spikeGeo, crownMat);
    spike.position.set(Math.cos(a) * 0.32, 0.32, Math.sin(a) * 0.32);
    crown.add(spike);
  }
  crown.visible = false;
  scene.add(crown);
  ownedGeoms.push(haloGeo, crownBaseGeo, spikeGeo);
  ownedMats.push(haloMat, crownMat);

  // =========================================================== TRACK
  let trackGroup: THREE.Group | null = null;
  let builtTrackIndex = -1;
  let buildToken = 0;
  let currentTheme: ThemeColors = THEMES.sunset!;
  let trackSolidPts: Array<{ x: number; z: number }> = [];

  const disposeTrack = () => {
    if (!trackGroup) return;
    trackGroup.removeFromParent();
    disposeQuiet(trackGroup);
    for (const m of trackMats) disposeMaterial(m);
    for (const g of trackGeoms) g.dispose();
    trackMats.length = 0;
    trackGeoms.length = 0;
    trackGroup = null;
  };

  const buildRibbon = (trackIndex: number, theme: ThemeColors): { top: THREE.Mesh; sides: THREE.Mesh } => {
    const N = 240;
    const samples: TrackPt[] = [];
    for (let i = 0; i <= N; i++) samples.push(trackPointWorld(trackIndex, i / N));
    trackSolidPts = samples.map((s) => ({ x: s.x, z: s.z }));

    // top surface: 4 vertices across for soft edge shading
    const topPos: number[] = [];
    const topUv: number[] = [];
    const topCol: number[] = [];
    const topIdx: number[] = [];
    const us = [0, 0.09, 0.91, 1];
    const shade = [0.76, 1, 1, 0.76];
    for (let i = 0; i <= N; i++) {
      const s = samples[i]!;
      for (let k = 0; k < 4; k++) {
        const off = (us[k]! * 2 - 1) * HALF_W;
        topPos.push(s.x + s.nx * off, TRACK_Y, s.z + s.nz * off);
        topUv.push(us[k]!, (i / N) * 16);
        topCol.push(shade[k]!, shade[k]!, shade[k]!);
      }
      if (i < N) {
        const b = i * 4;
        const n = b + 4;
        for (let k = 0; k < 3; k++) {
          topIdx.push(b + k, b + k + 1, n + k, b + k + 1, n + k + 1, n + k);
        }
      }
    }
    const topGeo = new THREE.BufferGeometry();
    topGeo.setAttribute("position", new THREE.Float32BufferAttribute(topPos, 3));
    topGeo.setAttribute("uv", new THREE.Float32BufferAttribute(topUv, 2));
    topGeo.setAttribute("color", new THREE.Float32BufferAttribute(topCol, 3));
    topGeo.setIndex(topIdx);
    topGeo.computeVertexNormals();
    const trackTex = makeTrackTexture();
    ownedTex.push(trackTex);
    const topMat = new THREE.MeshStandardMaterial({ map: trackTex, vertexColors: true, roughness: 0.62, metalness: 0.02 });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    trackGeoms.push(topGeo);
    trackMats.push(topMat);

    // purple trough walls on both sides (vertex colored)
    const wallPos: number[] = [];
    const wallCol: number[] = [];
    const wallIdx: number[] = [];
    const lip = hexColor(theme.rail).lerp(new THREE.Color("#ffffff"), 0.25);
    const lipOuter = hexColor(theme.rail);
    const mid = hexColor(theme.rail).lerp(hexColor(theme.railDark), 0.35);
    const bottom = hexColor(theme.railDark);
    const rows: Array<{ off: number; y: number; c: THREE.Color }> = [
      { off: HALF_W - 0.2, y: TRACK_Y + 0.07, c: lip },
      { off: HALF_W + 0.14, y: TRACK_Y + 0.07, c: lipOuter },
      { off: HALF_W + 0.22, y: TRACK_Y - 0.16, c: mid },
      { off: HALF_W + 0.06, y: TRACK_Y - 0.58, c: bottom },
    ];
    let baseVertex = 0;
    for (const side of [-1, 1] as const) {
      for (let i = 0; i <= N; i++) {
        const s = samples[i]!;
        for (const r of rows) {
          wallPos.push(s.x + s.nx * r.off * side, r.y, s.z + s.nz * r.off * side);
          wallCol.push(r.c.r, r.c.g, r.c.b);
        }
        if (i < N) {
          const b = baseVertex + i * rows.length;
          const n = b + rows.length;
          for (let k = 0; k < rows.length - 1; k++) {
            if (side === -1) wallIdx.push(b + k, n + k, b + k + 1, b + k + 1, n + k, n + k + 1);
            else wallIdx.push(b + k, b + k + 1, n + k, b + k + 1, n + k + 1, n + k);
          }
        }
      }
      baseVertex += (N + 1) * rows.length;
    }
    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3));
    wallGeo.setAttribute("color", new THREE.Float32BufferAttribute(wallCol, 3));
    wallGeo.setIndex(wallIdx);
    wallGeo.computeVertexNormals();
    const wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.04, side: THREE.DoubleSide });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    trackGeoms.push(wallGeo);
    trackMats.push(wallMat);

    return { top: topMesh, sides: wallMesh };
  };

  const buildTrack = (trackIndex: number, force = false) => {
    if (!force && builtTrackIndex === trackIndex && trackGroup) return;
    disposeTrack();
    builtTrackIndex = trackIndex;
    const token = ++buildToken;
    const def: MarbleTrackDef = MARBLE_TRACKS[trackIndex] ?? MARBLE_TRACKS[0]!;
    currentTheme = THEMES[def.theme] ?? THEMES.sunset!;
    const theme = currentTheme;
    applySky(theme);
    scene.background = new THREE.Color(theme.skyTop);
    if (scene.fog instanceof THREE.Fog) scene.fog.color.set(theme.fog);
    lighting.hemisphere.color.set(theme.hemiSky);
    lighting.hemisphere.groundColor.set(theme.hemiGround);
    lighting.sun.color.set(theme.sunLight);
    farMat.color.set(theme.mountainFar);
    nearMat.color.set(theme.mountainNear);
    cloudMat.color.set(theme.cloud);
    cloudMat.emissive.set(theme.cloudGlow);
    (sunCore.material as THREE.MeshBasicMaterial).color.set(theme.sun);
    (sunHalo.material as THREE.MeshBasicMaterial).color.set(theme.sun);
    haloMat.color.set(theme.accent);

    const g = new THREE.Group();
    g.name = "marble-track";
    trackGroup = g;
    scene.add(g);

    const { top, sides } = buildRibbon(trackIndex, theme);
    g.add(top, sides);
    scene.fog = new THREE.Fog(theme.fog, 62, 230);

    // ---- Load kit GLBs, then decorate the track
    void (async () => {
      try {
        const [
          supportG,
          bannerG,
          tunnelG,
          endG,
          treeTallG,
          treeLargeG,
          treeG,
          helixG,
          funnelLongG,
          funnelG,
          rampG,
          bumpG,
          flagG,
        ] = await Promise.all([
          loadGltf("marble/glb/support-two-top.glb").catch(() => null),
          loadGltf("marble/glb/banner-double-high.glb").catch(() => null),
          loadGltf("marble/glb/tunnel.glb").catch(() => null),
          loadGltf("marble/glb/end-rounded.glb").catch(() => null),
          loadGltf("marble/glb/tree-tall-large.glb").catch(() => null),
          loadGltf("marble/glb/tree-large.glb").catch(() => null),
          loadGltf("marble/glb/tree.glb").catch(() => null),
          loadGltf("marble/glb/helix-large-left.glb").catch(() => null),
          loadGltf("marble/glb/funnel-long.glb").catch(() => null),
          loadGltf("marble/glb/funnel.glb").catch(() => null),
          loadGltf("marble/glb/ramp-long-solid-b.glb").catch(() => null),
          loadGltf("marble/glb/bump-a.glb").catch(() => null),
          loadGltf("marble/glb/banner.glb").catch(() => null),
        ]);
        if (disposed || token !== buildToken || builtTrackIndex !== trackIndex) return;

        // ---------- Supports under the track (instanced GLB)
        if (supportG) {
          const tpl = templateFromGltf(supportG);
          if (tpl) {
            const step = 13;
            const count = Math.floor(240 / step);
            const sup = new THREE.InstancedMesh(tpl.geometry, tpl.material, count);
            sup.castShadow = true;
            sup.receiveShadow = true;
            const d = new THREE.Object3D();
            const height = TRACK_Y - 0.32 - ISLAND_TOP;
            const sy = height / Math.max(0.001, tpl.size.y);
            const sx = 4.25 / Math.max(0.001, tpl.size.x);
            const sz = 0.95 / Math.max(0.001, tpl.size.z);
            let n = 0;
            for (let i = 6; i < 240; i += step) {
              const s = trackPointWorld(trackIndex, i / 240);
              d.position.set(s.x, ISLAND_TOP, s.z);
              d.rotation.set(0, acrossYaw(s.angle), 0);
              d.scale.set(sx, sy, sz);
              d.updateMatrix();
              sup.setMatrixAt(n++, d.matrix);
            }
            sup.count = n;
            sup.instanceMatrix.needsUpdate = true;
            sup.frustumCulled = false;
            g.add(sup);
            trackGeoms.push(tpl.geometry);
          }
        }

        // ---------- place helpers
        const placeTrackGlb = (
          gltf: GLTF | null,
          t: number,
          size: number,
          mode: "width" | "height" | "depth",
          lateral = 0,
          yOffset = 0,
          yawExtra = 0,
          tint?: number,
        ): THREE.Object3D | null => {
          if (!gltf) return null;
          const obj = cloneObject3D(gltf.scene);
          if (tint !== undefined) {
            obj.traverse((node) => {
              const mesh = node as THREE.Mesh;
              if (!mesh.isMesh) return;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                if (std.color) std.color.setHex(tint);
              }
            });
          }
          const box = new THREE.Box3().setFromObject(obj);
          const sz = box.getSize(new THREE.Vector3());
          const cur = mode === "width" ? sz.x : mode === "height" ? sz.y : sz.z;
          const k = size / Math.max(0.001, cur);
          obj.scale.setScalar(k);
          const p = trackPointWorld(trackIndex, t);
          obj.position.set(p.x + p.nx * lateral, TRACK_Y + yOffset - box.min.y * k, p.z + p.nz * lateral);
          obj.rotation.y = acrossYaw(p.angle) + yawExtra;
          enableShadows(obj, true, true);
          g.add(obj);
          return obj;
        };

        const placeIslandGlb = (
          gltf: GLTF | null,
          x: number,
          z: number,
          size: number,
          mode: "width" | "height" | "depth",
          yaw = 0,
          tint?: number,
          emissive?: number,
          emissiveIntensity = 0.3,
        ): THREE.Object3D | null => {
          if (!gltf) return null;
          const obj = cloneObject3D(gltf.scene);
          if (tint !== undefined || emissive !== undefined) {
            obj.traverse((node) => {
              const mesh = node as THREE.Mesh;
              if (!mesh.isMesh) return;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                if (tint !== undefined && std.color) std.color.setHex(tint);
                if (emissive !== undefined && std.emissive) {
                  std.emissive.setHex(emissive);
                  std.emissiveIntensity = emissiveIntensity;
                }
              }
            });
          }
          const box = new THREE.Box3().setFromObject(obj);
          const sz = box.getSize(new THREE.Vector3());
          const cur = mode === "width" ? sz.x : mode === "height" ? sz.y : sz.z;
          const k = size / Math.max(0.001, cur);
          obj.scale.setScalar(k);
          const cx = (box.min.x + box.max.x) / 2;
          const cz = (box.min.z + box.max.z) / 2;
          obj.position.set(x - cx * k, ISLAND_TOP - box.min.y * k, z - cz * k);
          obj.rotation.y = yaw;
          enableShadows(obj, true, true);
          island.add(obj);
          return obj;
        };

        // ---------- Track features from the real kit
        if (endG) {
          placeTrackGlb(endG, 0.004, 4.7, "width", 0, -0.02);
          placeTrackGlb(endG, 0.996, 4.7, "width", 0, -0.02);
        }
        if (tunnelG) placeTrackGlb(tunnelG, 0.265, 4.55, "width", 0, -0.02);
        if (bannerG) {
          placeTrackGlb(bannerG, 0.045, 5.1, "width", 0, -0.06);
          placeTrackGlb(bannerG, 0.5, 4.95, "width", 0, -0.06);
          placeTrackGlb(bannerG, 0.958, 5.1, "width", 0, -0.06);
        }
        if (flagG) {
          // finish flag poles on both sides
          for (const side of [-1, 1] as const) {
            const p = trackPointWorld(trackIndex, 0.978);
            const obj = cloneObject3D(flagG.scene);
            const box = new THREE.Box3().setFromObject(obj);
            const sz = box.getSize(new THREE.Vector3());
            const k = 4.0 / Math.max(0.001, sz.y);
            obj.scale.setScalar(k);
            obj.position.set(p.x + p.nx * side * (HALF_W + 0.75), TRACK_Y - box.min.y * k, p.z + p.nz * side * (HALF_W + 0.75));
            obj.rotation.y = acrossYaw(p.angle);
            enableShadows(obj, true, true);
            g.add(obj);
          }
        }

        // ---------- Decorative kit pieces on the island (off the track corridor)
        placeIslandGlb(helixG, -11.6, 5.0, 8.0, "width", 0.6);
        placeIslandGlb(rampG, -11.0, 14.0, 5.6, "height", 2.2);
        placeIslandGlb(funnelLongG, 12.5, -2.0, 3.6, "width", -0.5);
        placeIslandGlb(funnelG, -12.8, -9.5, 3.8, "width", 1.1);
        placeIslandGlb(bumpG, -8.4, 20.2, 4.2, "width", 0.9);
        placeIslandGlb(rampG, 12.8, -15.0, 5.0, "height", -1.4);

        // ---------- Trees (instanced GLB) around the island; skip track corridor
        const treeVariants: Array<{ gltf: GLTF | null; tall: boolean; tint: number; emissive: number; count: number }> = [
          { gltf: treeTallG, tall: true, tint: 0xa9e58a, emissive: 0x1f6a36, count: 16 },
          { gltf: treeLargeG, tall: false, tint: 0x8fd97f, emissive: 0x1c5e30, count: 12 },
          { gltf: treeTallG, tall: true, tint: 0xffd38a, emissive: 0x8a4a12, count: 10 },
          { gltf: treeLargeG, tall: false, tint: 0xd9c2ff, emissive: 0x4a2a8a, count: 8 },
          { gltf: treeG, tall: false, tint: 0x9fe08a, emissive: 0x1f6a36, count: 14 },
        ];
        const insideIsland = (x: number, z: number, margin: number): boolean =>
          (x / Math.max(0.01, ISLAND_RX - margin)) ** 2 + ((z - ISLAND_Z) / Math.max(0.01, ISLAND_RZ - margin)) ** 2 <= 1;
        const isClearOfTrack = (x: number, z: number, margin: number): boolean => {
          for (const p of trackSolidPts) {
            const dx = p.x - x;
            const dz = p.z - z;
            if (dx * dx + dz * dz < margin * margin) return false;
          }
          // keep clear of pond / waterfall / hero decor
          if (((x - 9.3) / 5.6) ** 2 + ((z - 10.0) / 7) ** 2 < 1) return false;
          if (x > 6.5 && z > 10.0 && x < 17 && z < 27) return false;
          const decor: Array<[number, number, number]> = [
            [-11.6, 5.0, 4.8],
            [-11.0, 14.0, 4.0],
            [12.5, -2.0, 3.4],
            [-12.8, -9.5, 3.2],
            [-8.4, 20.2, 3.4],
            [12.8, -15.0, 3.6],
          ];
          for (const [dx0, dz0, r] of decor) {
            if ((x - dx0) ** 2 + (z - dz0) ** 2 < r * r) return false;
          }
          return true;
        };
        let treeSeed = 20260421;
        const trnd = () => {
          treeSeed = (Math.imul(treeSeed, 1664525) + 1013904223) >>> 0;
          return treeSeed / 4294967296;
        };
        const d = new THREE.Object3D();
        for (const variant of treeVariants) {
          if (!variant.gltf) continue;
          const tpl = templateFromGltf(variant.gltf, { tint: variant.tint, emissive: variant.emissive, emissiveIntensity: 0.42 });
          if (!tpl) continue;
          const mesh = new THREE.InstancedMesh(tpl.geometry, tpl.material, variant.count);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          let placed = 0;
          let tries = 0;
          while (placed < variant.count && tries < variant.count * 40) {
            tries++;
            const a = trnd() * Math.PI * 2;
            const rr = Math.sqrt(trnd()) * 0.97;
            const x = Math.cos(a) * rr * (ISLAND_RX - 2.4);
            const z = ISLAND_Z + Math.sin(a) * rr * (ISLAND_RZ - 2.6);
            if (!isClearOfTrack(x, z, 4.0)) continue;
            const height = variant.tall ? 3.6 + trnd() * 1.6 : 2.4 + trnd() * 1.5;
            const s = height / Math.max(0.001, tpl.size.y);
            d.position.set(x, ISLAND_TOP - 0.05, z);
            d.rotation.set(0, trnd() * Math.PI * 2, 0);
            d.scale.setScalar(s);
            d.updateMatrix();
            mesh.setMatrixAt(placed++, d.matrix);
          }
          mesh.count = placed;
          mesh.instanceMatrix.needsUpdate = true;
          mesh.frustumCulled = false;
          island.add(mesh);
          ownedGeoms.push(tpl.geometry);
          ownedMats.push(tpl.material);
        }

        // ---------- Flowers (instanced)
        const flowerGeo = new THREE.IcosahedronGeometry(0.2, 0);
        const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.12 });
        const FLOWER_COUNT = 110;
        const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, FLOWER_COUNT);
        const flowerColors = [0xfff59d, 0xffb3d9, 0xffffff, 0xffc078, 0xc4b5fd];
        const col = new THREE.Color();
        let fn = 0;
        let ftries = 0;
        while (fn < FLOWER_COUNT && ftries < 1400) {
          ftries++;
          const a = trnd() * Math.PI * 2;
          const rr = Math.sqrt(trnd()) * 0.97;
          const x = Math.cos(a) * rr * (ISLAND_RX - 1.2);
          const z = ISLAND_Z + Math.sin(a) * rr * (ISLAND_RZ - 1.4);
          if (!isClearOfTrack(x, z, 2.9)) continue;
          if (!insideIsland(x, z, 1.0)) continue;
          d.position.set(x, ISLAND_TOP + 0.13, z);
          d.rotation.set(trnd(), trnd() * 3, 0);
          d.scale.setScalar(0.65 + trnd() * 0.7);
          d.updateMatrix();
          flowers.setMatrixAt(fn, d.matrix);
          col.setHex(flowerColors[fn % flowerColors.length]!);
          flowers.setColorAt(fn, col);
          fn++;
        }
        flowers.count = fn;
        flowers.instanceMatrix.needsUpdate = true;
        if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
        flowers.frustumCulled = false;
        island.add(flowers);
        ownedGeoms.push(flowerGeo);
        ownedMats.push(flowerMat);
      } catch {
        /* optional decor */
      }
    })();
  };

  // =========================================================== EVENTS
  const eventVis = new Map<string, EventVis>();
  const eventMats: THREE.Material[] = [];
  const eventGeoms: THREE.BufferGeometry[] = [];
  const sharedEventMat = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.08, flatShading: true, ...opts });
    eventMats.push(m);
    return m;
  };
  const makeEventMesh = (kind: string): THREE.Group => {
    const g = new THREE.Group();
    if (kind === "bomb") {
      const geo = new THREE.CylinderGeometry(0.62, 0.7, 1.15, 10);
      const barrel = new THREE.Mesh(geo, sharedEventMat(0x3f6b3a));
      barrel.position.y = 0.68;
      barrel.castShadow = true;
      g.add(barrel);
      eventGeoms.push(geo);
      const bandGeo = new THREE.TorusGeometry(0.68, 0.08, 6, 16);
      const band = new THREE.Mesh(bandGeo, sharedEventMat(0xffd166, { metalness: 0.35, roughness: 0.35 }));
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.92;
      g.add(band);
      eventGeoms.push(bandGeo);
      const fuseGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.34, 6);
      const fuse = new THREE.Mesh(fuseGeo, sharedEventMat(0xf3e5c0));
      fuse.position.y = 1.42;
      g.add(fuse);
      eventGeoms.push(fuseGeo);
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff59d, toneMapped: false }));
      spark.position.y = 1.66;
      g.add(spark);
      eventGeoms.push(spark.geometry as THREE.BufferGeometry);
      eventMats.push(spark.material as THREE.Material);
    } else if (kind === "banana") {
      const peelGeo = new THREE.TorusGeometry(0.62, 0.17, 7, 14, Math.PI);
      const peelMat = sharedEventMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.35 });
      const p1 = new THREE.Mesh(peelGeo, peelMat);
      p1.rotation.x = Math.PI / 2;
      p1.rotation.z = 0.5;
      p1.position.y = 0.32;
      const p2 = p1.clone();
      p2.rotation.z = 0.5 + Math.PI * 0.66;
      p2.position.y = 0.26;
      const p3 = p1.clone();
      p3.rotation.z = 0.5 + Math.PI * 1.33;
      p3.position.y = 0.28;
      p1.castShadow = p2.castShadow = p3.castShadow = true;
      g.add(p1, p2, p3);
      eventGeoms.push(peelGeo);
    } else if (kind === "lightning") {
      const boltGeo = new THREE.CylinderGeometry(0.09, 0.34, 4.6, 5);
      const bolt = new THREE.Mesh(boltGeo, sharedEventMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 1.4, roughness: 0.3 }));
      bolt.position.y = 2.4;
      g.add(bolt);
      eventGeoms.push(boltGeo);
      const bolt2Geo = new THREE.CylinderGeometry(0.05, 0.18, 2.4, 5);
      const bolt2 = new THREE.Mesh(bolt2Geo, sharedEventMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.2 }));
      bolt2.position.set(0.34, 1.7, 0.1);
      bolt2.rotation.z = 0.42;
      g.add(bolt2);
      eventGeoms.push(bolt2Geo);
    } else {
      const cloudGeo = new THREE.SphereGeometry(1.15, 10, 8);
      const cloudMat = sharedEventMat(0xc4b5fd, { emissive: 0x7c3aed, emissiveIntensity: 0.55, transparent: true, opacity: 0.92 });
      for (const [cx, cy, cs] of [[0, 0, 1], [0.95, -0.2, 0.75], [-0.95, -0.15, 0.72], [0.2, 1.45, 0.55]] as Array<[number, number, number]>) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        puff.position.set(cx, 3.0 + cy, 0);
        puff.scale.setScalar(cs);
        g.add(puff);
      }
      eventGeoms.push(cloudGeo);
      const ringGeo = new THREE.TorusGeometry(1.9, 0.11, 8, 24);
      const ring = new THREE.Mesh(ringGeo, sharedEventMat(0xa78bfa, { emissive: 0x8b5cf6, emissiveIntensity: 0.8 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.3;
      g.add(ring);
      eventGeoms.push(ringGeo);
    }
    return g;
  };
  const disposeEventGroup = (group: THREE.Object3D) => {
    // shared event geoms/mats are disposed once at the end; just detach
    group.removeFromParent();
    group.clear();
  };

  // =========================================================== STATES
  const states = new Map<string, MarbleState>();
  let lastSnap: MarbleRushSnapshot | null = null;
  let simTime = 0;
  let shakeUntil = 0;
  let shakeMag = 0;
  const dummyM = new THREE.Object3D();
  const dummyBand = new THREE.Object3D();
  const color = new THREE.Color();
  const camPos = new THREE.Vector3(0, 20.5, -55);
  const camLook = new THREE.Vector3(0, 0.5, -28);
  const tmpVec = new THREE.Vector3();

  const triggerShake = (mag: number, ms: number) => {
    shakeMag = Math.max(shakeMag, mag);
    shakeUntil = Math.max(shakeUntil, performance.now() + ms);
  };

  const sync = (snap: MarbleRushSnapshot) => {
    const seen = new Set<string>();
    for (const m of snap.data.marbles) {
      seen.add(m.id);
      let st = states.get(m.id);
      if (!st) {
        const lane = (hash01(m.id) - 0.5) * 2 * MAX_LANES;
        st = {
          id: m.id,
          name: m.name,
          color: m.color,
          color2: m.color2,
          progress: m.progress,
          target: m.progress,
          rank: m.rank,
          finished: m.finished,
          boost: m.boost,
          spin: m.spin,
          lane,
          x: 0,
          z: 0,
          angle: 0,
        };
        states.set(m.id, st);
      }
      st.name = m.name;
      st.color = m.color;
      st.color2 = m.color2;
      st.target = m.progress;
      st.rank = m.rank;
      st.finished = m.finished;
      st.boost = m.boost;
      st.spin = m.spin;
      if (Math.abs(st.progress - m.progress) > 0.2) st.progress = m.progress;
    }
    for (const [id] of states) if (!seen.has(id)) states.delete(id);
  };

  const syncEvents = (snap: MarbleRushSnapshot) => {
    const seen = new Set<string>();
    for (const ev of snap.data.events) {
      seen.add(ev.id);
      if (eventVis.has(ev.id)) continue;
      const t = clamp01(ev.x > 0 && ev.x <= 1 ? ev.x : ev.y > 0 && ev.y <= 1 ? ev.y : 0.5);
      const p = trackPointWorld(snap.data.trackIndex, t);
      const group = makeEventMesh(ev.kind);
      group.position.set(p.x, TRACK_Y, p.z);
      scene.add(group);
      const ownerName = snap.data.marbles.find((m) => m.id === ev.targetId)?.name || "";
      eventVis.set(ev.id, { id: ev.id, kind: ev.kind, x: p.x, z: p.z, trackT: t, until: ev.until, bornAt: ev.bornAt, ownerName, group });
      const fxColor = ev.kind === "banana" ? 0xfde047 : ev.kind === "lightning" ? 0xfef08a : ev.kind === "storm" ? 0xc4b5fd : 0xfb7185;
      particles.emitBurst({ x: p.x, y: TRACK_Y + 1.2, z: p.z, count: ev.kind === "storm" ? 22 : 16, speed: 4.4, up: 3.2, life: 0.7, size: 0.34, color: fxColor, endColor: 0xffffff, gravity: -4, radius: 1.2 });
      triggerShake(ev.kind === "bomb" ? 0.4 : 0.22, 220);
    }
    for (const [id, ev] of eventVis) {
      if (seen.has(id)) continue;
      disposeEventGroup(ev.group);
      eventVis.delete(id);
    }
  };

  // =========================================================== UPDATE
  const update = (raw: TikplaySnapshot, nowMs: number, dtSec: number): void => {
    if (disposed || raw.game !== "marble-rush") return;
    const snap = raw as MarbleRushSnapshot;
    if (snap !== lastSnap) {
      lastSnap = snap;
      buildTrack(snap.data.trackIndex);
      sync(snap);
      syncEvents(snap);
    }

    simTime += dtSec;
    particles.update(dtSec, camera, stage.getBufferHeight());

    // clouds drift
    {
      const cd = new THREE.Object3D();
      for (let i = 0; i < cloudInstances.length; i++) {
        const c = cloudInstances[i]!;
        const x = c.baseX + Math.sin(simTime * 0.05 * c.speed + c.phase) * 6 + simTime * c.speed * 0.35;
        cd.position.set(x, c.y + Math.sin(simTime * 0.4 + c.phase) * 0.4, c.z);
        cd.rotation.set(0, 0, 0);
        cd.scale.set(c.sx, c.sy, c.sz);
        cd.updateMatrix();
        clouds.setMatrixAt(i, cd.matrix);
      }
      clouds.instanceMatrix.needsUpdate = true;
    }
    // waterfall scroll
    waterTex.offset.y = -((simTime * 1.4) % 1);
    // crown / halo float
    crown.rotation.y += dtSec * 1.8;

    const list = Array.from(states.values());
    for (const st of list) {
      st.progress = lerp(st.progress, st.target, 1 - Math.exp(-dtSec * 5.2));
      const p = trackPointWorld(snap.data.trackIndex, Math.min(0.998, clamp01(st.progress)));
      const baseLane = (hash01(st.id) - 0.5) * 2 * MAX_LANES;
      st.lane = lerp(st.lane, baseLane, 1 - Math.exp(-dtSec * 2.6));
      st.x = p.x + p.nx * st.lane;
      st.z = p.z + p.nz * st.lane;
      st.angle = p.angle;
    }
    // marble-marble separation (keeps the pack readable)
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        const d2 = dx * dx + dz * dz;
        const minD = MARBLE_R * 2.02;
        if (d2 < minD * minD && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 0.38;
          const nx = dx / d;
          const nz = dz / d;
          a.x += nx * push;
          a.z += nz * push;
          b.x -= nx * push;
          b.z -= nz * push;
        }
      }
    }
    // giữ bi không tràn ra ngoài thành máng
    const maxLat = HALF_W - MARBLE_R * 0.8;
    for (const st of list) {
      const p = trackPointWorld(snap.data.trackIndex, Math.min(0.998, clamp01(st.progress)));
      const lat = (st.x - p.x) * p.nx + (st.z - p.z) * p.nz;
      if (Math.abs(lat) > maxLat) {
        const fix = lat - Math.sign(lat) * maxLat;
        st.x -= p.nx * fix;
        st.z -= p.nz * fix;
      }
    }

    const sorted = [...list].sort((a, b) => a.rank - b.rank);
    const leader = sorted[0] ?? null;

    // ---------------- camera follows the leader along the track
    if (leader) {
      // Góc nhìn cố định hướng dọc đường đua (trục +Z), chỉ trượt theo người dẫn đầu
      // để giữ người dẫn đầu ở ~62% chiều cao khung và thấy trọn đoạn đường phía trước.
      const D = 33.5;
      const H = 20.5;
      const LOOK_AHEAD = 11;
      const LOOK_Y = 0.5;
      const easePos = 1 - Math.exp(-dtSec * 3.6);
      const easeLook = 1 - Math.exp(-dtSec * 4.6);
      camPos.lerp(tmpVec.set(leader.x * 0.88, H, leader.z - D), easePos);
      camLook.lerp(tmpVec.set(leader.x, LOOK_Y, leader.z + LOOK_AHEAD), easeLook);
      let sx = 0;
      let sy = 0;
      const now = performance.now();
      if (now < shakeUntil) {
        const m = shakeMag * ((shakeUntil - now) / 220);
        sx = (Math.random() - 0.5) * m;
        sy = (Math.random() - 0.5) * m;
      }
      camera.position.set(camPos.x + sx, camPos.y + Math.abs(sy) * 0.4, camPos.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(camLook.x + sx * 0.5, camLook.y, camLook.z);
      camera.fov = lerp(camera.fov, leader.boost ? 47 : 44, 1 - Math.exp(-dtSec * 2.5));
      camera.updateProjectionMatrix();
    }

    // ---------------- marble instances
    const n = Math.min(MAX_MARBLES, sorted.length);
    marblesMesh.count = n;
    bandA.count = n;
    bandB.count = n;
    shadowMesh.count = n;
    for (let i = 0; i < n; i++) {
      const st = sorted[i]!;
      const isLeader = leader !== null && st.id === leader.id;
      const bob = st.boost ? Math.sin(simTime * 15 + i) * 0.08 : Math.sin(simTime * 4 + i) * 0.02;
      const cy = TRACK_Y + MARBLE_R + 0.04 + bob;

      dummyM.position.set(st.x, cy, st.z);
      dummyM.rotation.set(0, 0, 0);
      dummyM.scale.setScalar(st.boost ? 1.06 : 1);
      dummyM.updateMatrix();
      marblesMesh.setMatrixAt(i, dummyM.matrix);
      color.set(st.color).offsetHSL(0, 0.16, -0.13);
      if (isLeader) color.offsetHSL(0, 0.08, -0.02);
      marblesMesh.setColorAt(i, color);

      const spin = simTime * (st.boost ? 4.6 : 2.2) + st.spin + i;
      dummyBand.position.set(st.x, cy, st.z);
      dummyBand.rotation.set(spin * 0.9, -st.angle + spin * 0.4, Math.PI / 2 + Math.sin(st.spin) * 0.6);
      dummyBand.scale.setScalar(st.boost ? 1.06 : 1);
      dummyBand.updateMatrix();
      bandA.setMatrixAt(i, dummyBand.matrix);
      color.set(st.color2).offsetHSL(0, 0, isLeader ? 0.02 : -0.06);
      bandA.setColorAt(i, color);

      dummyBand.position.set(st.x, cy, st.z);
      dummyBand.rotation.set(Math.PI / 2 - 0.5, spin * 0.7, spin * 0.5 + 0.4);
      dummyBand.scale.setScalar(st.boost ? 1.06 : 1);
      dummyBand.updateMatrix();
      bandB.setMatrixAt(i, dummyBand.matrix);
      color.set(st.color).offsetHSL(0.015, 0.08, -0.3);
      bandB.setColorAt(i, color);

      dummyM.position.set(st.x, TRACK_Y + 0.035, st.z);
      dummyM.rotation.set(-Math.PI / 2, 0, 0);
      dummyM.scale.set(1, 1, 1);
      dummyM.updateMatrix();
      shadowMesh.setMatrixAt(i, dummyM.matrix);

      // trails & sparkles
      if (st.boost && Math.random() < 0.5) {
        particles.emit({
          x: st.x - Math.cos(st.angle) * 1.1,
          y: TRACK_Y + 0.7 + Math.random() * 0.8,
          z: st.z - Math.sin(st.angle) * 1.1,
          vx: (Math.random() - 0.5) * 1.2 - Math.cos(st.angle) * 2.2,
          vy: 0.6 + Math.random() * 1.2,
          vz: (Math.random() - 0.5) * 1.2 - Math.sin(st.angle) * 2.2,
          life: 0.42,
          size: 0.32,
          color: 0xfde047,
          endColor: 0xfb923c,
          soft: false,
          gravity: -2,
          drag: 1.2,
        });
      }
      if (isLeader && Math.random() < 0.7) {
        particles.emit({
          x: st.x + (Math.random() - 0.5) * 1.6,
          y: TRACK_Y + 0.6 + Math.random() * 0.8,
          z: st.z + (Math.random() - 0.5) * 1.6,
          vx: (Math.random() - 0.5) * 0.8,
          vy: 0.9 + Math.random() * 1.1,
          vz: (Math.random() - 0.5) * 0.8,
          life: 0.5,
          size: 0.3,
          color: 0xfff1a8,
          endColor: 0xfb923c,
          soft: false,
          gravity: -1.5,
        });
      }
      if (st.finished && Math.random() < 0.12) {
        particles.emit({
          x: st.x + (Math.random() - 0.5) * 2,
          y: TRACK_Y + 2.4,
          z: st.z + (Math.random() - 0.5) * 2,
          vx: (Math.random() - 0.5) * 2.4,
          vy: 2 + Math.random() * 2.4,
          vz: (Math.random() - 0.5) * 2.4,
          life: 1.0,
          size: 0.26,
          color: 0xfde047,
          endColor: 0xf472b6,
          soft: false,
          gravity: -3,
        });
      }
    }
    marblesMesh.instanceMatrix.needsUpdate = true;
    bandA.instanceMatrix.needsUpdate = true;
    bandB.instanceMatrix.needsUpdate = true;
    shadowMesh.instanceMatrix.needsUpdate = true;
    if (marblesMesh.instanceColor) marblesMesh.instanceColor.needsUpdate = true;
    if (bandA.instanceColor) bandA.instanceColor.needsUpdate = true;
    if (bandB.instanceColor) bandB.instanceColor.needsUpdate = true;

    if (leader) {
      halo.visible = true;
      halo.position.set(leader.x, TRACK_Y + 0.05, leader.z);
      halo.scale.setScalar(1 + Math.sin(simTime * 3.4) * 0.06);
      haloMat.opacity = 0.72 + Math.sin(simTime * 4.2) * 0.2;
      crown.visible = true;
      crown.position.set(leader.x, TRACK_Y + MARBLE_R * 2 + 0.06 + Math.sin(simTime * 3.2) * 0.07, leader.z);
      crown.scale.setScalar(0.82 + Math.sin(simTime * 3.2 + 1) * 0.04);
    } else {
      halo.visible = false;
      crown.visible = false;
    }

    // ---------------- events animation
    for (const [id, ev] of eventVis) {
      const age = (nowMs - ev.bornAt) / Math.max(1, ev.until - ev.bornAt);
      if (ev.kind === "bomb") {
        ev.group.position.y = TRACK_Y + Math.abs(Math.sin(age * Math.PI)) * 0.5;
        ev.group.rotation.y += dtSec * 2.4;
        if (Math.random() < 0.25) particles.emit({ x: ev.x + (Math.random() - 0.5) * 0.2, y: TRACK_Y + 2.3, z: ev.z, vx: (Math.random() - 0.5), vy: 1.6, vz: (Math.random() - 0.5), life: 0.3, size: 0.2, color: 0xfff59d, endColor: 0xf97316, gravity: -2, soft: false });
      } else if (ev.kind === "banana") {
        ev.group.rotation.y += dtSec * 1.6;
        ev.group.position.y = TRACK_Y;
      } else if (ev.kind === "lightning") {
        ev.group.visible = Math.floor(nowMs / 80) % 2 === 0;
        if (Math.random() < 0.4) particles.emit({ x: ev.x + (Math.random() - 0.5) * 1.6, y: TRACK_Y + 1 + Math.random() * 2.5, z: ev.z + (Math.random() - 0.5) * 1.6, vx: (Math.random() - 0.5) * 2, vy: 1.5, vz: (Math.random() - 0.5) * 2, life: 0.25, size: 0.24, color: 0xfef08a, endColor: 0xffffff, soft: false });
      } else {
        ev.group.position.y = TRACK_Y + Math.sin(simTime * 2.2) * 0.2;
        ev.group.rotation.y += dtSec * 0.8;
        const ring = ev.group.children[3] as THREE.Mesh | undefined;
        if (ring?.isMesh) ring.scale.setScalar(1 + Math.sin(simTime * 3 + ev.z) * 0.12);
        if (Math.random() < 0.35) particles.emit({ x: ev.x + (Math.random() - 0.5) * 3, y: TRACK_Y + 2.2, z: ev.z + (Math.random() - 0.5) * 3, vx: (Math.random() - 0.5) * 1.2, vy: -1 - Math.random() * 2, vz: (Math.random() - 0.5) * 1.2, life: 0.5, size: 0.2, color: 0xc4b5fd, endColor: 0x7c3aed, soft: false });
      }
      if (nowMs > ev.until + 400) {
        disposeEventGroup(ev.group);
        eventVis.delete(id);
      }
    }

    // storm ambient rain
    if (snap.data.storm && trackSolidPts.length > 0) {
      for (let k = 0; k < 3; k++) {
        const p = trackSolidPts[Math.floor(Math.random() * trackSolidPts.length)]!;
        particles.emit({
          x: p.x + (Math.random() - 0.5) * 8,
          y: 7 + Math.random() * 3,
          z: p.z + (Math.random() - 0.5) * 8,
          vx: -1.5,
          vy: -9,
          vz: 0.5,
          life: 0.55,
          size: 0.16,
          color: 0xc4b5fd,
          endColor: 0xffffff,
          soft: false,
        });
      }
    }

    // ---------------- finish confetti
    if (snap.round.status === "finished" && leader && Math.random() < 0.35) {
      particles.emitBurst({ x: leader.x, y: TRACK_Y + 2, z: leader.z, count: 5, speed: 3.5, up: 3.5, life: 1.1, size: 0.26, color: 0xfde047, endColor: 0xf472b6, gravity: -4, radius: 1.6 });
    }

    // ---------------- labels
    const ctx = labelLayer.begin();
    if (ctx) {
      camera.updateMatrixWorld(true);
      const W = labelLayer.width;
      const H = labelLayer.height;
      const k = W / WORLD_W; // CSS px per design px (1 at 1920x1080)
      const TOP_LIMIT = 108 * k;
      const BOTTOM_LIMIT = H - 206 * k;
      type Rect = { x0: number; y0: number; x1: number; y1: number };
      const placed: Rect[] = [];
      const hits = (x0: number, y0: number, x1: number, y1: number): boolean => {
        if (y0 < TOP_LIMIT || y1 > BOTTOM_LIMIT) return true;
        // bảng xếp hạng góc trên-trái
        if (x0 < 286 * k && y0 < 272 * k) return true;
        for (const r of placed) {
          if (x0 < r.x1 + 3 && x1 > r.x0 - 3 && y0 < r.y1 + 3 && y1 > r.y0 - 3) return true;
        }
        return false;
      };

      /** Tìm vị trí đặt nhãn gần mốc neo, ưu tiên phía trên, né HUD và nhãn khác. `force` = luôn trả về một vị trí (cho người dẫn đầu). */
      const place = (ax: number, ay: number, pw: number, ph: number, force: boolean): Rect | null => {
        const minX = 6;
        const maxX = Math.max(minX, W - pw - 6);
        const candidates: Array<[number, number]> = [];
        const baseY = ay - ph - 8;
        const push = (dx: number, dy: number) => candidates.push([ax - pw / 2 + dx, baseY + dy]);
        push(0, 0);
        push(-pw * 0.5, 0);
        push(pw * 0.5, 0);
        push(-pw * 0.85, 3);
        push(pw * 0.85, 3);
        const upRows = force ? 3 : 1;
        for (let step = 1; step <= upRows; step++) {
          const up = -step * (ph + 5);
          push(0, up);
          push(-pw * 0.5, up + 2);
          push(pw * 0.5, up + 2);
          if (force) {
            push(-pw * 0.9, up + 4);
            push(pw * 0.9, up + 4);
          }
        }
        if (force) {
          for (let step = 1; step <= 3; step++) push(0, ph + 12 + step * (ph + 5));
          for (let step = 1; step <= 6; step++) push(0, -step * (ph + 5));
        }
        let fallback: Rect | null = null;
        for (const [cx, cy] of candidates) {
          const px = Math.min(maxX, Math.max(minX, cx));
          const py = Math.min(BOTTOM_LIMIT - ph, Math.max(TOP_LIMIT, cy));
          if (!hits(px, py, px + pw, py + ph)) return { x0: px, y0: py, x1: px + pw, y1: py + ph };
          if (force && !fallback) fallback = { x0: px, y0: py, x1: px + pw, y1: py + ph };
        }
        return fallback;
      };

      const drawRankLabel = (st: MarbleState, isLeader: boolean, rect: Rect) => {
        const { x0: px, y0: py, x1, y1 } = rect;
        const pw = x1 - px;
        const ph = y1 - py;
        const name = truncate(st.name, isLeader ? 12 : 9);
        const font = `${isLeader ? 700 : 600} ${isLeader ? 15 : 12}px Oswald, "Be Vietnam Pro", sans-serif`;
        const rankW = isLeader ? 30 : 24;
        const cy = py + ph / 2;
        ctx.save();
        roundedRectPath(ctx, px, py, pw, ph, ph / 2);
        ctx.fillStyle = isLeader ? "rgba(24,12,48,0.95)" : "rgba(18,10,38,0.88)";
        ctx.fill();
        ctx.strokeStyle = isLeader ? "#fde047" : st.color;
        ctx.lineWidth = isLeader ? 2.5 : 1.75;
        ctx.stroke();
        // bong bóng hạng
        ctx.beginPath();
        ctx.arc(px + rankW / 2 + 1, cy, (rankW - 6) / 2, 0, Math.PI * 2);
        ctx.fillStyle = st.color;
        ctx.fill();
        ctx.fillStyle = "#1b1030";
        ctx.font = `700 ${isLeader ? 12 : 10}px Oswald, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(st.rank), px + rankW / 2 + 1, cy + 0.6);
        drawLabelText(ctx, name, px + rankW + (pw - rankW) / 2 + 1, cy + 0.5, {
          font,
          color: isLeader ? "#fff7d6" : "#ffffff",
          stroke: "rgba(0,0,0,0.55)",
          strokeWidth: 2.5,
        });
        if (isLeader) drawLabelText(ctx, "👑", px - 9, cy + 1, { font: "17px sans-serif", stroke: "none" });
        ctx.restore();
      };

      const measureRankLabel = (name: string, isLeader: boolean): { pw: number; ph: number } => {
        const font = `${isLeader ? 700 : 600} ${isLeader ? 15 : 12}px Oswald, "Be Vietnam Pro", sans-serif`;
        ctx.font = font;
        const nameW = ctx.measureText(truncate(name, isLeader ? 12 : 9)).width;
        const rankW = isLeader ? 30 : 24;
        return { pw: Math.ceil(rankW + nameW + (isLeader ? 26 : 18)), ph: isLeader ? 30 : 24 };
      };

      // 1) Người dẫn đầu luôn được gắn nhãn (ưu tiên cao nhất)
      if (leader) {
        const sp = labelLayer.project(leader.x, TRACK_Y + MARBLE_R * 2 + 1.25, leader.z, camera);
        if (sp.visible) {
          const { pw, ph } = measureRankLabel(leader.name, true);
          const rect = place(sp.x, sp.y, pw, ph, true);
          if (rect) {
            placed.push(rect);
            drawRankLabel(leader, true, rect);
          }
        }
      }

      // 2) Huy hiệu sự kiện (bom, chuối, sét, bão) — né nhãn người dẫn đầu
      for (const ev of eventVis.values()) {
        const sp = labelLayer.project(ev.x, TRACK_Y + 3.6, ev.z, camera);
        if (!sp.visible) continue;
        const label = `${ev.kind.toUpperCase()}${ev.ownerName ? " · " + truncate(ev.ownerName, 8) : ""}`;
        const font = "700 11px Oswald, \"Be Vietnam Pro\", sans-serif";
        ctx.font = font;
        const pw = Math.ceil(ctx.measureText(label).width + 18);
        const ph = 20;
        const rect = place(sp.x, sp.y + ph / 2, pw, ph, false);
        if (!rect) continue;
        placed.push(rect);
        const accent = ev.kind === "banana" ? "#fde047" : ev.kind === "lightning" ? "#fef08a" : ev.kind === "storm" ? "#c4b5fd" : "#fb7185";
        ctx.save();
        roundedRectPath(ctx, rect.x0, rect.y0, pw, ph, 10);
        ctx.fillStyle = "rgba(18,10,38,0.88)";
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        drawLabelText(ctx, label, rect.x0 + pw / 2, rect.y0 + ph / 2 + 0.5, { font, color: "#ffffff", stroke: "rgba(0,0,0,0.55)", strokeWidth: 2.5 });
        ctx.restore();
      }

      // 3) Nhóm dẫn đầu (hạng 2..6)
      const chasers = sorted.slice(1, 6).reverse();
      for (const st of chasers) {
        const sp = labelLayer.project(st.x, TRACK_Y + MARBLE_R * 2 + 0.55, st.z, camera);
        if (!sp.visible) continue;
        if (sp.x < -20 || sp.x > W + 20) continue;
        const { pw, ph } = measureRankLabel(st.name, false);
        const rect = place(sp.x, sp.y, pw, ph, false);
        if (!rect) continue;
        placed.push(rect);
        drawRankLabel(st, false, rect);
      }
    }
  };

  // =========================================================== DISPOSE
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    buildToken++;
    for (const ev of eventVis.values()) disposeEventGroup(ev.group);
    eventVis.clear();
    for (const m of eventMats) m.dispose();
    for (const g of eventGeoms) g.dispose();
    states.clear();
    disposeTrack();
    for (const obj of [sky, sunCore, sunHalo, farMountains, nearMountains, clouds, island, marblesMesh, bandA, bandB, shadowMesh, halo, crown, particles.group]) {
      obj.removeFromParent();
    }
    // dispose non-owned meshes in island (pond etc.)
    for (const m of ownedMats) disposeMaterial(m);
    for (const g of ownedGeoms) g.dispose();
    for (const t of ownedTex) t.dispose();
    particles.dispose();
    lighting.dispose();
    labelLayer.dispose();
    void clearAssetCache();
  };

  return { update, dispose, getParticleCount: () => particles.liveCount };
};
