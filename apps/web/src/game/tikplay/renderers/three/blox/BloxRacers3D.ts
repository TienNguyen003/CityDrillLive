import * as THREE from "three";
import * as BufferGeometryUtils from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BLOX_TRACKS, bloxTrackPoint } from "@vlg/shared";
import type { BloxCarView, BloxProjectileView, BloxRacersSnapshot, TikplaySnapshot } from "@vlg/shared";
import type { ThreeGameRenderer } from "../index";
import type { ThreeStage } from "../ThreeStage";
import { clamp01, lerp } from "../interpolate";
import { LabelLayer, drawLabelText, roundedRectPath } from "../shared/labelLayer";
import { ParticlePool } from "../shared/ParticlePool";
import { clearAssetCache, loadGltf, loadTexture } from "../shared/assets";
import { disposeMaterial, disposeObject3D } from "../shared/dispose";
import { addToyLighting } from "../shared/lights";

/**
 * BLOX RACERS 3D — đua xe đồ chơi khối hộp trên đường nhựa sa mạc.
 *
 * - Toàn bộ xe dùng bộ kit gốc Kenney Toy Car (8 mẫu GLB + colormap gốc), gộp mọi phần
 *   (thân + 4 bánh) thành 1 geometry/mẫu rồi vẽ chung 1 InstancedMesh → tối ưu draw call.
 * - Mặt đường ribbon bám sát `bloxTrackPoint`, vạch kẻ + lề đỏ/trắng + con lươn cát,
 *   cổng xuất phát/đích + trụ + chuối từ GLB gộp thành 1 mesh tĩnh.
 * - Camera bay sau người dẫn đầu (không bám đám đông), tự lùi theo độ trải của đoàn đua.
 * - Nhãn tên + hạng vẽ trên LabelLayer, né HUD và né nhau; hiệu ứng rocket/laser/UFO/EMP
 *   dựng riêng bằng mesh + hạt; mọi tài nguyên được giải phóng trong `dispose()`.
 */

// ---------------------------------------------------------------------------
// Hằng số thế giới
// ---------------------------------------------------------------------------

const TRACK_W = 180;
const TRACK_LEN = 100;
const T_MIN = -0.07;
const T_MAX = 1.07;
const ROAD_HALF = 7.0;
const LANE = 2.25;
const CAR_TARGET_LEN = 2.9;
const MAX_CARS = 16;
const BOX_CAP = 24;
const GOLD_CAP = 32;
const BRONZE_CAP = 20;

/** Vùng design px (1920×1080) mà nhãn được phép nằm: né bảng xếp hạng, feed, top bar, ticker. */
const LABEL_MIN_X = 384;
const LABEL_MAX_X = 1500;
const LABEL_MIN_Y = 112;
const LABEL_MAX_Y = 940;

// ---------------------------------------------------------------------------
// Toạ độ đường đua
// ---------------------------------------------------------------------------

interface TrackPt {
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  yaw: number;
}

interface TrackSample extends TrackPt {
  t: number;
  dist: number;
}

/** Điểm trên đường đua (world XZ) + tiếp tuyến/đường pháp tuyến đã chuẩn hoá. */
const ptAt = (trackIndex: number, t: number): TrackPt => {
  const tc = Math.min(1, Math.max(0, t));
  const p = bloxTrackPoint(trackIndex, tc);
  const a = bloxTrackPoint(trackIndex, Math.max(0, tc - 0.004));
  const b = bloxTrackPoint(trackIndex, Math.min(1, tc + 0.004));
  let dx = (b.x - a.x) * TRACK_W;
  let dz = (b.y - a.y) * TRACK_LEN;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) {
    dx = 1;
    dz = 0;
  }
  const il = 1 / Math.hypot(dx, dz);
  const tx = dx * il;
  const tz = dz * il;
  return {
    x: (p.x - 0.5) * TRACK_W,
    z: (p.y - 0.5) * TRACK_LEN,
    tx,
    tz,
    nx: -tz,
    nz: tx,
    yaw: Math.atan2(-tx, -tz),
  };
};

const sampleTrack = (trackIndex: number, n: number, t0 = T_MIN, t1 = T_MAX): TrackSample[] => {
  const out: TrackSample[] = [];
  let dist = 0;
  let prev: TrackSample | null = null;
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * (i / n);
    const p = ptAt(trackIndex, t);
    const s: TrackSample = { ...p, t, dist: 0 };
    if (prev) {
      dist += Math.hypot(s.x - prev.x, s.z - prev.z);
      s.dist = dist;
    }
    out.push(s);
    prev = s;
  }
  return out;
};

// ---------------------------------------------------------------------------
// Tiện ích nhỏ
// ---------------------------------------------------------------------------

const truncate = (name: string, max: number): string => (name.length > max ? `${name.slice(0, max - 1)}…` : name);

const hash01 = (id: string): number => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
};

const makeRng = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

// ---------------------------------------------------------------------------
// Theme màu theo từng đường đua (desert / neon / ice / lava / cloud)
// ---------------------------------------------------------------------------

interface BloxTheme {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  skyBottom: string;
  fog: string;
  sun: string;
  sunGlow: string;
  hemiSky: string;
  hemiGround: string;
  ground: string;
  road: string;
  shoulder: string;
  line: string;
  lineAccent: string;
  curbA: string;
  curbB: string;
  dune: string[];
  mesa: string[];
  cactus: string[];
  rock: string[];
}

const DESERT_THEME: BloxTheme = {
  skyTop: "#2f7fe0",
  skyMid: "#86c6f7",
  skyHorizon: "#ffe2b0",
  skyBottom: "#f4bd82",
  fog: "#f8d6a4",
  sun: "#fff6cf",
  sunGlow: "#ffc861",
  hemiSky: "#e3f4ff",
  hemiGround: "#d59b66",
  ground: "#dd9d60",
  road: "#474e5c",
  shoulder: "#d3955b",
  line: "#f8fafc",
  lineAccent: "#fde047",
  curbA: "#ef4444",
  curbB: "#f8fafc",
  dune: ["#f3ad70", "#ea9558", "#f7c088", "#dd8250"],
  mesa: ["#c9653f", "#b55333", "#d87d57", "#a9472c"],
  cactus: ["#3f9f5c", "#57bd72", "#2f8149"],
  rock: ["#c98a5f", "#b8754c", "#e0a57a"],
};

const THEMES: Record<string, BloxTheme> = {
  desert: DESERT_THEME,
  neon: {
    skyTop: "#120e36",
    skyMid: "#37207a",
    skyHorizon: "#d126d6",
    skyBottom: "#1e1b4b",
    fog: "#4c1d95",
    sun: "#f5b8ff",
    sunGlow: "#a855f7",
    hemiSky: "#c4b5fd",
    hemiGround: "#312e81",
    ground: "#232a3d",
    road: "#2b2b31",
    shoulder: "#334155",
    line: "#22d3ee",
    lineAccent: "#f472b6",
    curbA: "#f472b6",
    curbB: "#22d3ee",
    dune: ["#312e81", "#4c1d95", "#1e1b4b", "#581c87"],
    mesa: ["#1e293b", "#312e81", "#4338ca", "#0f172a"],
    cactus: ["#06b6d4", "#22d3ee", "#0891b2"],
    rock: ["#475569", "#334155", "#64748b"],
  },
  ice: {
    skyTop: "#2f7fd8",
    skyMid: "#8fd0ff",
    skyHorizon: "#e6f5ff",
    skyBottom: "#f0f9ff",
    fog: "#e0f2fe",
    sun: "#ffffff",
    sunGlow: "#bae6fd",
    hemiSky: "#f0f9ff",
    hemiGround: "#93c5fd",
    ground: "#d3e8f8",
    road: "#64748b",
    shoulder: "#b6d4ea",
    line: "#ffffff",
    lineAccent: "#38bdf8",
    curbA: "#0ea5e9",
    curbB: "#f8fafc",
    dune: ["#e0f2fe", "#bae6fd", "#f0f9ff", "#93c5fd"],
    mesa: ["#93c5fd", "#60a5fa", "#bfdbfe", "#7dd3fc"],
    cactus: ["#38bdf8", "#7dd3fc", "#0ea5e9"],
    rock: ["#94a3b8", "#cbd5e1", "#64748b"],
  },
  lava: {
    skyTop: "#3b0a0a",
    skyMid: "#9a3412",
    skyHorizon: "#fdba74",
    skyBottom: "#7c2d12",
    fog: "#c2410c",
    sun: "#fef08a",
    sunGlow: "#f97316",
    hemiSky: "#fdba74",
    hemiGround: "#7f1d1d",
    ground: "#3b2a25",
    road: "#4b4b52",
    shoulder: "#5c4033",
    line: "#fde68a",
    lineAccent: "#f97316",
    curbA: "#ef4444",
    curbB: "#fde68a",
    dune: ["#7c2d12", "#9a3412", "#57534e", "#431407"],
    mesa: ["#7f1d1d", "#991b1b", "#44403c", "#b91c1c"],
    cactus: ["#a16207", "#ca8a04", "#713f12"],
    rock: ["#57534e", "#78716c", "#44403c"],
  },
  cloud: {
    skyTop: "#6fb6f5",
    skyMid: "#bfe3ff",
    skyHorizon: "#ffe1ef",
    skyBottom: "#fbcfe8",
    fog: "#e0f2fe",
    sun: "#ffffff",
    sunGlow: "#f9a8d4",
    hemiSky: "#fff1f2",
    hemiGround: "#ddd6fe",
    ground: "#e2e8f0",
    road: "#94a3b8",
    shoulder: "#cbd5e1",
    line: "#ffffff",
    lineAccent: "#f472b6",
    curbA: "#f472b6",
    curbB: "#ffffff",
    dune: ["#ffffff", "#fbcfe8", "#e0e7ff", "#f9a8d4"],
    mesa: ["#c4b5fd", "#a5b4fc", "#f0abfc", "#ddd6fe"],
    cactus: ["#f472b6", "#fb7185", "#e879f9"],
    rock: ["#cbd5e1", "#e2e8f0", "#94a3b8"],
  },
};

const themeForTrack = (trackIndex: number): BloxTheme => {
  const idx = Math.max(0, Math.min(BLOX_TRACKS.length - 1, Math.floor(trackIndex)));
  const def = BLOX_TRACKS[idx];
  return THEMES[def?.theme ?? "desert"] ?? DESERT_THEME;
};

// ---------------------------------------------------------------------------
// Texture canvas
// ---------------------------------------------------------------------------

/** Nhựa đường trung tính (xám sáng) để nhân màu theo theme — vân hạt + vệt lốp + nứt nhỏ. */
const makeAsphaltCanvas = (): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#cfd3db";
  ctx.fillRect(0, 0, 256, 256);
  // vệt bánh xe mờ dọc theo chiều dài đường
  for (const u of [0.2, 0.39, 0.61, 0.8]) {
    const g = ctx.createLinearGradient((u - 0.07) * 256, 0, (u + 0.07) * 256, 0);
    g.addColorStop(0, "rgba(70,78,92,0)");
    g.addColorStop(0.5, "rgba(70,78,92,0.16)");
    g.addColorStop(1, "rgba(70,78,92,0)");
    ctx.fillStyle = g;
    ctx.fillRect((u - 0.07) * 256, 0, 0.14 * 256, 256);
  }
  const rnd = makeRng(4711);
  for (let i = 0; i < 2200; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const t = rnd();
    if (t > 0.55) ctx.fillStyle = "rgba(255,255,255,0.42)";
    else if (t > 0.2) ctx.fillStyle = "rgba(84,92,108,0.34)";
    else ctx.fillStyle = "rgba(52,58,72,0.30)";
    const s = 1 + rnd() * 2.2;
    ctx.fillRect(x, y, s, s);
  }
  // vài vết nứt mảnh
  ctx.strokeStyle = "rgba(52,58,72,0.35)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    let x = rnd() * 256;
    let y = rnd() * 256;
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (rnd() - 0.5) * 26;
      y += 8 + rnd() * 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return c;
};

/** Vân cát trung tính (gần trắng) để material.color nhuộm theo theme. */
const makeSandCanvas = (): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f4f1ec";
  ctx.fillRect(0, 0, 256, 256);
  const rnd = makeRng(90210);
  // gợn cát lượn sóng
  for (let i = 0; i < 24; i++) {
    const y0 = rnd() * 256;
    const amp = 3 + rnd() * 6;
    const ph = rnd() * 6.28;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.55)" : "rgba(120,96,70,0.16)";
    ctx.lineWidth = 1.5 + rnd() * 2;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const y = y0 + Math.sin((x / 256) * Math.PI * 2 + ph) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.5)" : "rgba(110,88,66,0.20)";
    const s = 1 + rnd() * 2;
    ctx.fillRect(x, y, s, s);
  }
  return c;
};

/** Ô caro đen–trắng cho vạch xuất phát / đích. */
const makeCheckerCanvas = (): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext("2d")!;
  const cols = 12;
  const rows = 2;
  const cw = 256 / cols;
  const ch = 48 / rows;
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      ctx.fillStyle = (r + q) % 2 === 0 ? "#111827" : "#f8fafc";
      ctx.fillRect(q * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }
  return c;
};

/** Quầng sáng tròn mềm cho mặt trời. */
const makeHaloCanvas = (): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.28, "rgba(255,244,214,0.75)");
  g.addColorStop(0.6, "rgba(255,224,160,0.28)");
  g.addColorStop(1, "rgba(255,214,140,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
};

/** Nền trời gradient (đỉnh → chân trời → chân đất) vẽ lại theo theme. */
const drawSkyCanvas = (canvas: HTMLCanvasElement, theme: BloxTheme): void => {
  const ctx = canvas.getContext("2d")!;
  const h = canvas.height;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, theme.skyTop);
  g.addColorStop(0.24, theme.skyTop);
  g.addColorStop(0.4, theme.skyMid);
  g.addColorStop(0.474, theme.skyHorizon);
  g.addColorStop(0.5, theme.skyHorizon);
  g.addColorStop(0.56, theme.skyBottom);
  g.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, h);
};

// ---------------------------------------------------------------------------
// Hình học: dải ribbon theo đường đua
// ---------------------------------------------------------------------------

const buildRibbonGeometry = (
  samples: TrackSample[],
  offA: number,
  offB: number,
  y: number,
  tile: number,
): THREE.BufferGeometry => {
  const n = samples.length;
  const pos = new Float32Array(n * 2 * 3);
  const nor = new Float32Array(n * 2 * 3);
  const uv = new Float32Array(n * 2 * 2);
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = samples[i]!;
    pos[i * 6 + 0] = s.x + s.nx * offA;
    pos[i * 6 + 1] = y;
    pos[i * 6 + 2] = s.z + s.nz * offA;
    pos[i * 6 + 3] = s.x + s.nx * offB;
    pos[i * 6 + 4] = y;
    pos[i * 6 + 5] = s.z + s.nz * offB;
    nor[i * 6 + 1] = 1;
    nor[i * 6 + 4] = 1;
    const v = s.dist / tile;
    uv[i * 4 + 0] = 0;
    uv[i * 4 + 1] = v;
    uv[i * 4 + 2] = 1;
    uv[i * 4 + 3] = v;
    if (i < n - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
};

interface ColorMeshData {
  pos: number[];
  col: number[];
}

const pushQuad = (
  out: ColorMeshData,
  a: number[],
  b: number[],
  c: number[],
  d: number[],
  color: THREE.Color,
): void => {
  // a=A(i), b=B(i), c=A(i+1), d=B(i+1); A→B là chiều tăng offset (mặt hướng lên trên)
  for (const p of [a, b, c, b, d, c]) {
    out.pos.push(p[0]!, p[1]!, p[2]!);
    out.col.push(color.r, color.g, color.b);
  }
};

const appendStrip = (
  out: ColorMeshData,
  samples: TrackSample[],
  offA: number,
  offB: number,
  yA: number,
  yB: number,
  color: THREE.Color,
  accept?: (midDist: number) => boolean,
): void => {
  const lo = Math.min(offA, offB);
  const hi = Math.max(offA, offB);
  for (let i = 0; i < samples.length - 1; i++) {
    const s0 = samples[i]!;
    const s1 = samples[i + 1]!;
    const mid = (s0.dist + s1.dist) * 0.5;
    if (accept && !accept(mid)) continue;
    const a = [s0.x + s0.nx * lo, yA, s0.z + s0.nz * lo];
    const b = [s0.x + s0.nx * hi, yB, s0.z + s0.nz * hi];
    const c = [s1.x + s1.nx * lo, yA, s1.z + s1.nz * lo];
    const d = [s1.x + s1.nx * hi, yB, s1.z + s1.nz * hi];
    pushQuad(out, a, b, c, d, color);
  }
};

const finishColorGeometry = (out: ColorMeshData): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(out.col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
};

/** Vạch kẻ đường: viền trắng 2 bên, vạch đứt chia làn, vạch giữa màu nhấn của theme. */
const buildLinesGeometry = (samples: TrackSample[], theme: BloxTheme): THREE.BufferGeometry => {
  const out: ColorMeshData = { pos: [], col: [] };
  const white = new THREE.Color(theme.line);
  const accent = new THREE.Color(theme.lineAccent);
  const edge = ROAD_HALF - 0.32;
  // viền mép liên tục
  for (const sgn of [-1, 1]) {
    appendStrip(out, samples, sgn * (edge - 0.17), sgn * (edge + 0.17), 0.06, 0.06, white);
  }
  // vạch đứt chia làn
  for (const k of [-2, -1, 1, 2]) {
    const off = k * LANE;
    for (const sgn of [-1, 1]) {
      appendStrip(out, samples, off - 0.11, off + 0.11, 0.06, 0.06, white, (mid) => Math.floor(mid / 3.8) % 2 === 0);
    }
  }
  // vạch giữa (vàng cam) đứt thưa hơn
  appendStrip(out, samples, -0.15, 0.15, 0.06, 0.06, accent, (mid) => Math.floor(mid / 2.6) % 2 === 0);
  return finishColorGeometry(out);
};

/** Lề đường (curb) đỏ/trắng xen kẽ, mặt trên cao 0.28 + mặt vát ngoài. */
const buildCurbGeometry = (samples: TrackSample[], theme: BloxTheme): THREE.BufferGeometry => {
  const out: ColorMeshData = { pos: [], col: [] };
  const cA = new THREE.Color(theme.curbA);
  const cB = new THREE.Color(theme.curbB);
  const cDark = cA.clone().multiplyScalar(0.72);
  const cDark2 = cB.clone().multiplyScalar(0.8);
  const top = 0.28;
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < samples.length - 1; i++) {
      const s0 = samples[i]!;
      const s1 = samples[i + 1]!;
      const mid = (s0.dist + s1.dist) * 0.5;
      const even = Math.floor(mid / 2.6) % 2 === 0;
      const color = even ? cA : cB;
      const dark = even ? cDark : cDark2;
      const inner = ROAD_HALF + 0.02;
      const outer = ROAD_HALF + 0.72;
      const offA = sgn > 0 ? inner : outer;
      const offB = sgn > 0 ? outer : inner;
      const loA = [s0.x + s0.nx * sgn * offA, top, s0.z + s0.nz * sgn * offA];
      const hiA = [s0.x + s0.nx * sgn * offB, top, s0.z + s0.nz * sgn * offB];
      const loB = [s1.x + s1.nx * sgn * offA, top, s1.z + s1.nz * sgn * offA];
      const hiB = [s1.x + s1.nx * sgn * offB, top, s1.z + s1.nz * sgn * offB];
      pushQuad(out, loA, hiA, loB, hiB, color);
      // mặt vát ngoài: từ mép ngoài mặt trên xuống chân loe ra ngoài
      const topA = sgn > 0 ? hiA : loA;
      const topB = sgn > 0 ? hiB : loB;
      const baseA = [topA[0]! + s0.nx * sgn * 0.24, 0.0, topA[2]! + s0.nz * sgn * 0.24];
      const baseB = [topB[0]! + s1.nx * sgn * 0.24, 0.0, topB[2]! + s1.nz * sgn * 0.24];
      if (sgn > 0) pushQuad(out, topA, baseA, topB, baseB, dark);
      else pushQuad(out, baseA, topA, baseB, topB, dark);
    }
  }
  return finishColorGeometry(out);
};

// ---------------------------------------------------------------------------
// Hình học: gộp GLB giữ colormap + tô màu vertex
// ---------------------------------------------------------------------------

interface MergedGltf {
  geometry: THREE.BufferGeometry;
  size: THREE.Vector3;
}

const sanitizeGeometry = (raw: THREE.BufferGeometry, keepUV: boolean): THREE.BufferGeometry => {
  const src = raw.index ? raw.toNonIndexed() : raw.clone();
  const pos = src.getAttribute("position");
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", pos.clone());
  const nor = src.getAttribute("normal");
  if (nor) out.setAttribute("normal", nor.clone());
  else out.computeVertexNormals();
  if (keepUV) {
    const uv = src.getAttribute("uv");
    if (uv) out.setAttribute("uv", uv.clone());
    else out.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }
  src.dispose();
  return out;
};

/** Gộp toàn bộ mesh con của 1 GLB (bake matrixWorld), chỉ giữ position/normal/uv. */
const mergedGltfGeometry = (gltf: GLTF, opts: { keepUV: boolean; origin: "ground" | "center" }): MergedGltf | null => {
  gltf.scene.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  gltf.scene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const g = sanitizeGeometry(mesh.geometry, opts.keepUV);
    g.applyMatrix4(mesh.matrixWorld);
    parts.push(g);
  });
  if (parts.length === 0) return null;
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return null;
  merged.computeBoundingBox();
  const bb = merged.boundingBox!;
  const size = bb.getSize(new THREE.Vector3());
  const c = bb.getCenter(new THREE.Vector3());
  if (opts.origin === "ground") merged.translate(-c.x, -bb.min.y, -c.z);
  else merged.translate(-c.x, -c.y, -c.z);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return { geometry: merged, size };
};

/** Gán màu vertex đồng nhất cho geometry (chuyển non-indexed, bỏ uv) để gộp chung material. */
const paintGeometry = (geom: THREE.BufferGeometry, color: number): THREE.BufferGeometry => {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (g !== geom) geom.dispose();
  g.deleteAttribute("uv");
  g.deleteAttribute("uv1");
  g.deleteAttribute("uv2");
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  const count = g.getAttribute("position").count;
  const c = new THREE.Color(color);
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
};

/** Gộp các mảnh hình học (đã biến đổi) thành 1 geometry nhiều màu vertex. Tiêu thụ các mảnh đầu vào. */
const mergePainted = (parts: Array<{ g: THREE.BufferGeometry; color: number }>): THREE.BufferGeometry => {
  const painted = parts.map(({ g, color }) => paintGeometry(g, color));
  const merged = BufferGeometryUtils.mergeGeometries(painted, false);
  for (const p of painted) p.dispose();
  if (!merged) throw new Error("BloxRacers3D: mergePainted failed");
  merged.computeBoundingSphere();
  return merged;
};

/** Cánh chim lửa (phoenix): quạt lông hướng ra +X và quét về sau +Z, màu gradient vàng → cam. */
const makeWingGeometry = (): THREE.BufferGeometry => {
  const edge: Array<[number, number, number]> = [
    [0.5, 0, -0.25],
    [1.15, 0, -0.15],
    [1.62, 0, 0.22],
    [1.32, 0, 0.55],
    [1.5, 0, 0.95],
    [0.98, 0, 0.68],
    [0.86, 0, 1.18],
    [0.5, 0, 0.62],
  ];
  const cRoot = new THREE.Color(0xfff7c2);
  const cMid = new THREE.Color(0xfbbf24);
  const cTip = new THREE.Color(0xf97316);
  const pos: number[] = [];
  const col: number[] = [];
  const push = (p: [number, number, number], c: THREE.Color) => {
    pos.push(p[0], p[1], p[2]);
    col.push(c.r, c.g, c.b);
  };
  const root: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < edge.length; i++) {
    const a = edge[i]!;
    const b = edge[(i + 1) % edge.length]!;
    push(root, cRoot);
    push(a, cMid);
    push(b, cTip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
};

// ---------------------------------------------------------------------------
// Kiểu dữ liệu runtime
// ---------------------------------------------------------------------------

interface CarState {
  id: string;
  name: string;
  colorCss: string;
  color: THREE.Color;
  style: number;
  poolIdx: number;
  seed: number;
  rank: number;
  lap: number;
  lastRank: number;
  progress: number;
  target: number;
  lane: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  yaw: number;
  shield: boolean;
  giant: number;
  jetpack: boolean;
  phoenix: boolean;
  turbo: boolean;
  stunned: boolean;
  finished: boolean;
  topY: number;
  instScale: number;
}

interface CarPool {
  mesh: THREE.InstancedMesh;
  height: number;
  used: number;
}

interface PropTemplate {
  geometry: THREE.BufferGeometry;
  size: THREE.Vector3;
}

interface ItemSpot {
  x: number;
  z: number;
  phase: number;
}

interface RankDrop {
  name: string;
  drop: number;
  at: number;
}

type ProjKind = "rocket" | "laser" | "ufo" | "emp";

interface ProjectileRuntime {
  id: string;
  kind: ProjKind;
  group: THREE.Group;
  fromT: number;
  toT: number;
  bornAt: number;
  until: number;
  anchor: THREE.Vector3;
  exploded: boolean;
  seed: number;
  parts: Record<string, THREE.Object3D>;
  mats: Record<string, THREE.MeshBasicMaterial>;
}

export const createBloxRacers3D = (stage: ThreeStage): ThreeGameRenderer => {
  const { scene, camera } = stage;
  const labelParent = stage.canvas.parentElement;
  if (!labelParent) throw new Error("Three renderer: missing canvas parent");
  const labelLayer = new LabelLayer(labelParent);
  const particles = new ParticlePool();
  scene.add(particles.group);

  scene.background = new THREE.Color(DESERT_THEME.skyHorizon);
  scene.fog = new THREE.Fog(DESERT_THEME.fog, 110, 365);
  camera.fov = 45;
  camera.near = 0.1;
  camera.far = 660;
  camera.updateProjectionMatrix();

  const lighting = addToyLighting(scene, {
    hemisphereSky: 0xe3f4ff,
    hemisphereGround: 0xd59b66,
    hemisphereIntensity: 1.2,
    sunColor: 0xfff1c9,
    sunIntensity: 2.45,
    sunOffset: [26, 44, 20],
    shadowBounds: 46,
    shadowMapSize: 2048,
    shadowRadius: 2.4,
    shadowBias: -0.0005,
    shadowNormalBias: 0.04,
  });

  let disposed = false;
  let buildToken = 0;
  let simTime = 0;
  let assetsReady = false;
  let currentTheme: BloxTheme = DESERT_THEME;
  let builtTrackIndex = -1;
  let lastSnap: BloxRacersSnapshot | null = null;
  let pendingSnap: BloxRacersSnapshot | null = null;
  let pendingNow = 0;
  let lastRoundNumber = -1;

  const persistentMats = new Set<THREE.Material>();
  const ownedTex: THREE.Texture[] = [];
  const ownedGeoms: THREE.BufferGeometry[] = [];
  const ownedInstanced: THREE.InstancedMesh[] = [];

  const keepMat = <T extends THREE.Material>(m: T): T => {
    persistentMats.add(m);
    return m;
  };

  // ============================================================ TEXTURES
  const asphaltTex = new THREE.CanvasTexture(makeAsphaltCanvas());
  asphaltTex.wrapS = THREE.ClampToEdgeWrapping;
  asphaltTex.wrapT = THREE.RepeatWrapping;
  asphaltTex.colorSpace = THREE.SRGBColorSpace;
  asphaltTex.anisotropy = 8;
  asphaltTex.needsUpdate = true;
  ownedTex.push(asphaltTex);

  const groundTex = new THREE.CanvasTexture(makeSandCanvas());
  groundTex.wrapS = THREE.RepeatWrapping;
  groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(26, 20);
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.anisotropy = 4;
  groundTex.needsUpdate = true;
  ownedTex.push(groundTex);

  const checkerTex = new THREE.CanvasTexture(makeCheckerCanvas());
  checkerTex.wrapS = THREE.ClampToEdgeWrapping;
  checkerTex.wrapT = THREE.ClampToEdgeWrapping;
  checkerTex.colorSpace = THREE.SRGBColorSpace;
  checkerTex.magFilter = THREE.NearestFilter;
  checkerTex.minFilter = THREE.LinearFilter;
  checkerTex.generateMipmaps = false;
  checkerTex.needsUpdate = true;
  ownedTex.push(checkerTex);

  const haloTexture = new THREE.CanvasTexture(makeHaloCanvas());
  haloTexture.colorSpace = THREE.SRGBColorSpace;
  haloTexture.needsUpdate = true;
  ownedTex.push(haloTexture);

  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 32;
  skyCanvas.height = 512;
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.wrapS = THREE.ClampToEdgeWrapping;
  skyTex.wrapT = THREE.ClampToEdgeWrapping;
  ownedTex.push(skyTex);

  // ============================================================ SKY / SUN
  const skyRig = new THREE.Group();
  skyRig.name = "blox-sky";
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(380, 32, 20),
    keepMat(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })),
  );
  skyDome.renderOrder = -10;
  skyDome.frustumCulled = false;
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(17, 40),
    keepMat(new THREE.MeshBasicMaterial({ color: 0xfff6cf, fog: false, depthWrite: false, toneMapped: false })),
  );
  sunDisc.position.set(300, 146, 58);
  sunDisc.lookAt(0, 36, 0);
  const sunHalo = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    keepMat(
      new THREE.MeshBasicMaterial({
        map: haloTexture,
        color: 0xffc861,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    ),
  );
  sunHalo.position.copy(sunDisc.position);
  sunHalo.lookAt(0, 36, 0);
  sunHalo.scale.setScalar(105);
  sunHalo.renderOrder = -9;
  skyRig.add(skyDome, sunDisc, sunHalo);
  scene.add(skyRig);
  ownedGeoms.push(skyDome.geometry, sunDisc.geometry, sunHalo.geometry);

  // ============================================================ GROUND
  const groundMat = keepMat(
    new THREE.MeshStandardMaterial({ map: groundTex, color: 0xdd9d60, roughness: 1, metalness: 0 }),
  );
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(820, 640), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(40, -0.06, 0);
  ground.receiveShadow = true;
  scene.add(ground);
  ownedGeoms.push(ground.geometry);

  // ============================================================ DECOR (instanced)
  const duneGeo = new THREE.SphereGeometry(1, 18, 10);
  const mesaGeo = new THREE.CylinderGeometry(0.68, 1.0, 1, 7, 1);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  ownedGeoms.push(duneGeo, mesaGeo, rockGeo);

  const cactusParts: Array<{ g: THREE.BufferGeometry; color: number }> = [];
  {
    const trunk = new THREE.CylinderGeometry(0.24, 0.3, 2.4, 8);
    trunk.translate(0, 1.2, 0);
    cactusParts.push({ g: trunk, color: 0xffffff });
    const armL1 = new THREE.CylinderGeometry(0.16, 0.16, 0.56, 7);
    armL1.rotateZ(Math.PI / 2);
    armL1.translate(-0.48, 1.32, 0);
    const armL2 = new THREE.CylinderGeometry(0.15, 0.17, 0.82, 7);
    armL2.translate(-0.74, 1.66, 0);
    const armR1 = new THREE.CylinderGeometry(0.16, 0.16, 0.52, 7);
    armR1.rotateZ(Math.PI / 2);
    armR1.translate(0.46, 1.04, 0);
    const armR2 = new THREE.CylinderGeometry(0.15, 0.17, 0.9, 7);
    armR2.translate(0.7, 1.44, 0);
    for (const g of [armL1, armL2, armR1, armR2]) cactusParts.push({ g, color: 0xe4f0e4 });
  }
  const cactusGeo = mergePainted(cactusParts);
  ownedGeoms.push(cactusGeo);

  const cloudParts: Array<{ g: THREE.BufferGeometry; color: number }> = [];
  {
    const puffs: Array<[number, number, number, number, number]> = [
      [0, 0, 0, 0.95, 0xffffff],
      [0.95, 0.08, 0.05, 0.72, 0xffffff],
      [-0.92, 0.02, -0.05, 0.68, 0xf8fafc],
      [0.32, 0.32, 0.22, 0.62, 0xffffff],
      [-0.3, 0.28, -0.18, 0.56, 0xf1f5f9],
    ];
    for (const [px, py, pz, pr, color] of puffs) {
      const s = new THREE.SphereGeometry(pr, 12, 8);
      s.scale(1, 0.72, 0.9);
      s.translate(px, py, pz);
      cloudParts.push({ g: s, color });
    }
  }
  const cloudGeo = mergePainted(cloudParts);
  ownedGeoms.push(cloudGeo);

  const DUNE_N = 26;
  const MESA_N = 18;
  const ROCK_N = 20;
  const CACTUS_N = 22;
  const CLOUD_N = 12;

  const makeInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cap: number,
    opts: { castShadow?: boolean; receiveShadow?: boolean } = {},
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    if (opts.castShadow) mesh.castShadow = true;
    if (opts.receiveShadow) mesh.receiveShadow = true;
    scene.add(mesh);
    ownedInstanced.push(mesh);
    return mesh;
  };

  const duneMat = keepMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }));
  const mesaMat = keepMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true }));
  const rockMat = keepMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true }));
  const cactusMat = keepMat(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85, metalness: 0 }));
  const cloudMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      emissive: 0xe4edf9,
      emissiveIntensity: 0.8,
      fog: false,
    }),
  );

  const duneMesh = makeInstanced(duneGeo, duneMat, DUNE_N);
  const mesaMesh = makeInstanced(mesaGeo, mesaMat, MESA_N);
  const rockMesh = makeInstanced(rockGeo, rockMat, ROCK_N, { castShadow: true, receiveShadow: true });
  const cactusMesh = makeInstanced(cactusGeo, cactusMat, CACTUS_N, { castShadow: true, receiveShadow: true });
  const cloudMesh = makeInstanced(cloudGeo, cloudMat, CLOUD_N);

  const layoutDecor = (trackIndex: number): void => {
    const theme = currentTheme;
    const trackPts: Array<{ x: number; z: number }> = [];
    for (let i = 0; i <= 64; i++) {
      const p = ptAt(trackIndex, i / 64);
      trackPts.push({ x: p.x, z: p.z });
    }
    const distToTrack = (x: number, z: number): number => {
      let best = 1e9;
      for (const p of trackPts) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < best) best = d;
      }
      return best;
    };
    const rnd = makeRng(907 + trackIndex * 131);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const pick = (arr: string[]): THREE.Color => col.set(arr[Math.floor(rnd() * arr.length) % arr.length]!);

    // đồi cát
    let n = 0;
    for (let tries = 0; tries < 1200 && n < DUNE_N; tries++) {
      const x = lerp(-150, 250, rnd());
      const z = lerp(-135, 135, rnd());
      const d = distToTrack(x, z);
      if (d < 26 || d > 150) continue;
      const rx = lerp(9, 22, rnd());
      const ry = lerp(3.4, 7.6, rnd());
      const rz = lerp(8, 17, rnd());
      dummy.position.set(x, -ry * 0.15, z);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.scale.set(rx, ry, rz);
      dummy.updateMatrix();
      duneMesh.setMatrixAt(n, dummy.matrix);
      duneMesh.setColorAt(n, pick(theme.dune));
      n++;
    }
    duneMesh.count = n;
    duneMesh.visible = n > 0;
    duneMesh.instanceMatrix.needsUpdate = true;
    if (duneMesh.instanceColor) duneMesh.instanceColor.needsUpdate = true;

    // núi bàn (mesa)
    n = 0;
    for (let tries = 0; tries < 900 && n < MESA_N; tries++) {
      const x = lerp(-150, 265, rnd());
      const z = lerp(-150, 150, rnd());
      if (distToTrack(x, z) < 40) continue;
      const rx = lerp(5, 12, rnd());
      const ry = lerp(8, 21, rnd());
      const rz = lerp(5, 12, rnd());
      dummy.position.set(x, ry * 0.5 - 1.2, z);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.scale.set(rx, ry, rz);
      dummy.updateMatrix();
      mesaMesh.setMatrixAt(n, dummy.matrix);
      mesaMesh.setColorAt(n, pick(theme.mesa));
      n++;
    }
    mesaMesh.count = n;
    mesaMesh.visible = n > 0;
    mesaMesh.instanceMatrix.needsUpdate = true;
    if (mesaMesh.instanceColor) mesaMesh.instanceColor.needsUpdate = true;

    // đá ven đường
    n = 0;
    for (let tries = 0; tries < 900 && n < ROCK_N; tries++) {
      const x = lerp(-100, 195, rnd());
      const z = lerp(-36, 36, rnd());
      const d = distToTrack(x, z);
      if (d < 10.2 || d > 20) continue;
      const s = lerp(0.5, 1.5, rnd());
      dummy.position.set(x, s * 0.3, z);
      dummy.rotation.set(rnd() * 3, rnd() * 6.28, rnd() * 3);
      dummy.scale.set(s, s * lerp(0.6, 1.1, rnd()), s);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(n, dummy.matrix);
      rockMesh.setColorAt(n, pick(theme.rock));
      n++;
    }
    rockMesh.count = n;
    rockMesh.visible = n > 0;
    rockMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;

    // xương rồng
    n = 0;
    for (let tries = 0; tries < 1000 && n < CACTUS_N; tries++) {
      const x = lerp(-100, 195, rnd());
      const z = lerp(-38, 38, rnd());
      const d = distToTrack(x, z);
      if (d < 10.5 || d > 26) continue;
      const s = lerp(0.85, 1.6, rnd());
      dummy.position.set(x, -0.05, z);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      cactusMesh.setMatrixAt(n, dummy.matrix);
      cactusMesh.setColorAt(n, pick(theme.cactus));
      n++;
    }
    cactusMesh.count = n;
    cactusMesh.visible = n > 0;
    cactusMesh.instanceMatrix.needsUpdate = true;
    if (cactusMesh.instanceColor) cactusMesh.instanceColor.needsUpdate = true;
  };

  const layoutClouds = (): void => {
    const rnd = makeRng(31337);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < CLOUD_N; i++) {
      const s = lerp(5, 11, rnd());
      dummy.position.set(lerp(-140, 240, rnd()), lerp(26, 44, rnd()), lerp(-140, 140, rnd()));
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.scale.set(s, s * lerp(0.8, 1.15, rnd()), s);
      dummy.updateMatrix();
      cloudMesh.setMatrixAt(i, dummy.matrix);
      col.set(0xffffff).lerp(new THREE.Color(0xfff0d8), rnd() * 0.45);
      cloudMesh.setColorAt(i, col);
    }
    cloudMesh.count = CLOUD_N;
    cloudMesh.visible = true;
    cloudMesh.instanceMatrix.needsUpdate = true;
    if (cloudMesh.instanceColor) cloudMesh.instanceColor.needsUpdate = true;
  };
  layoutClouds();

  // ============================================================ EXTRAS (instanced, gắn theo xe)
  const underglowGeo = new THREE.CircleGeometry(1, 28);
  const glowMat = keepMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const underglowMesh = makeInstanced(underglowGeo, glowMat, 24);
  underglowMesh.renderOrder = 2;
  underglowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const flameGeo = (() => {
    const f1 = new THREE.ConeGeometry(0.2, 1.0, 8);
    f1.rotateX(Math.PI / 2);
    f1.translate(-0.36, 0, 0.5);
    const f2 = new THREE.ConeGeometry(0.2, 1.0, 8);
    f2.rotateX(Math.PI / 2);
    f2.translate(0.36, 0, 0.5);
    const merged = BufferGeometryUtils.mergeGeometries([f1, f2], false);
    f1.dispose();
    f2.dispose();
    if (!merged) throw new Error("BloxRacers3D: flame merge failed");
    return merged;
  })();
  const flameMat = keepMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const flamesMesh = makeInstanced(flameGeo, flameMat, 36);
  flamesMesh.renderOrder = 3;
  flamesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const shieldGeo = new THREE.SphereGeometry(1, 20, 14);
  const shieldMat = keepMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.17,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  );
  const shieldMesh = makeInstanced(shieldGeo, shieldMat, 16);
  shieldMesh.renderOrder = 4;
  shieldMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const shieldWireGeo = new THREE.IcosahedronGeometry(1, 1);
  const shieldWireMat = keepMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const shieldWireMesh = makeInstanced(shieldWireGeo, shieldWireMat, 16);
  shieldWireMesh.renderOrder = 4;
  shieldWireMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const wingGeo = makeWingGeometry();
  const wingMat = keepMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const wingRMesh = makeInstanced(wingGeo, wingMat, 12);
  wingRMesh.renderOrder = 3;
  wingRMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const wingLMesh = makeInstanced(wingGeo, wingMat, 12);
  wingLMesh.renderOrder = 3;
  wingLMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const starGeo = new THREE.OctahedronGeometry(0.24, 0);
  const starMat = keepMat(new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false }));
  const starsMesh = makeInstanced(starGeo, starMat, 36);
  starsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  // vương miện người dẫn đầu
  const crownGroup = new THREE.Group();
  {
    const parts: Array<{ g: THREE.BufferGeometry; color: number }> = [];
    const band = new THREE.CylinderGeometry(0.42, 0.46, 0.32, 8);
    band.translate(0, 0.16, 0);
    parts.push({ g: band, color: 0xffc928 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cone = new THREE.ConeGeometry(0.13, 0.42, 5);
      cone.translate(Math.cos(a) * 0.38, 0.5, Math.sin(a) * 0.38);
      parts.push({ g: cone, color: 0xffd54a });
    }
    const gem = new THREE.OctahedronGeometry(0.11, 0);
    gem.translate(0, 0.18, 0.47);
    parts.push({ g: gem, color: 0xef4444 });
    const crownGeo = mergePainted(parts);
    const crownMat = keepMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.32,
        metalness: 0.45,
        emissive: 0x3b2400,
        emissiveIntensity: 0.55,
      }),
    );
    const crownMesh = new THREE.Mesh(crownGeo, crownMat);
    crownMesh.castShadow = true;
    crownGroup.add(crownMesh);
    ownedGeoms.push(crownGeo);
  }
  crownGroup.visible = false;
  scene.add(crownGroup);

  ownedGeoms.push(underglowGeo, flameGeo, shieldGeo, shieldWireGeo, wingGeo, starGeo);

  // ============================================================ TRACK + STATE
  const trackGroup = new THREE.Group();
  trackGroup.name = "blox-track";
  scene.add(trackGroup);

  const carStates = new Map<string, CarState>();
  const carPools: CarPool[] = [];
  const propTpl: Record<string, PropTemplate> = {};
  const itemMeshes: {
    box: THREE.InstancedMesh | null;
    gold: THREE.InstancedMesh | null;
    bronze: THREE.InstancedMesh | null;
  } = { box: null, gold: null, bronze: null };
  const boxSpots: ItemSpot[] = [];
  const goldSpots: ItemSpot[] = [];
  const bronzeSpots: ItemSpot[] = [];
  const projectiles = new Map<string, ProjectileRuntime>();
  const rankDrops: RankDrop[] = [];
  let lastDropAt = 0;
  let projSeq = 0;

  const colormapMat = keepMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide }),
  );

  const trackIndexFromSnap = (snap: BloxRacersSnapshot): number =>
    Math.max(0, Math.min(BLOX_TRACKS.length - 1, Math.floor(snap.data.trackIndex)));

  /** Xoá mọi mesh trong group (dispose geometry + material riêng; giữ material dùng chung). */
  const clearGroup = (group: THREE.Object3D): void => {
    const mats = new Set<THREE.Material>();
    group.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of list) if (m) mats.add(m);
    });
    for (const m of mats) if (!persistentMats.has(m)) m.dispose();
    group.clear();
  };

  const applyTheme = (theme: BloxTheme, trackIndex: number): void => {
    currentTheme = theme;
    drawSkyCanvas(skyCanvas, theme);
    skyTex.needsUpdate = true;
    (scene.fog as THREE.Fog).color.set(theme.fog);
    (scene.background as THREE.Color).set(theme.skyHorizon);
    lighting.hemisphere.color.set(theme.hemiSky);
    lighting.hemisphere.groundColor.set(theme.hemiGround);
    lighting.sun.color.set(theme.sun);
    (sunDisc.material as THREE.MeshBasicMaterial).color.set(theme.sun);
    (sunHalo.material as THREE.MeshBasicMaterial).color.set(theme.sunGlow);
    groundMat.color.set(theme.ground);
    layoutDecor(trackIndex);
  };

  const buildTrack = (trackIndex: number): void => {
    builtTrackIndex = trackIndex;
    const theme = themeForTrack(trackIndex);
    applyTheme(theme, trackIndex);
    clearGroup(trackGroup);

    const samples = sampleTrack(trackIndex, 260, T_MIN, T_MAX);
    const dense = sampleTrack(trackIndex, 480, T_MIN, T_MAX);

    // 1) con lươn cát
    const shoulderGeom = buildRibbonGeometry(samples, -(ROAD_HALF + 3.6), ROAD_HALF + 3.6, 0.0, 14);
    const shoulderMat = new THREE.MeshStandardMaterial({ map: groundTex, color: new THREE.Color(theme.shoulder), roughness: 1, metalness: 0 });
    const shoulderMesh = new THREE.Mesh(shoulderGeom, shoulderMat);
    shoulderMesh.receiveShadow = true;
    trackGroup.add(shoulderMesh);

    // 2) mặt nhựa đường
    const roadGeom = buildRibbonGeometry(samples, -ROAD_HALF, ROAD_HALF, 0.02, 9);
    const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, color: new THREE.Color(theme.road), roughness: 0.9, metalness: 0.02 });
    const roadMesh = new THREE.Mesh(roadGeom, roadMat);
    roadMesh.receiveShadow = true;
    trackGroup.add(roadMesh);

    // 3) vạch kẻ đường
    const linesGeom = buildLinesGeometry(dense, theme);
    const linesMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    trackGroup.add(new THREE.Mesh(linesGeom, linesMat));

    // 4) lề đỏ/trắng
    const curbGeom = buildCurbGeometry(dense, theme);
    const curbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.02, side: THREE.DoubleSide });
    const curbMesh = new THREE.Mesh(curbGeom, curbMat);
    curbMesh.receiveShadow = true;
    trackGroup.add(curbMesh);

    // 5) ô caro xuất phát / đích
    const decalParts: THREE.BufferGeometry[] = [];
    const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    for (const tt of [0, 1]) {
      const p = ptAt(trackIndex, tt);
      const yaw = Math.atan2(-p.nz, p.nx);
      const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const mat4 = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, 0.055, p.z),
        qYaw.multiply(qFlat),
        new THREE.Vector3(ROAD_HALF * 2 - 1.1, 1.8, 1),
      );
      const pg = new THREE.PlaneGeometry(1, 1);
      pg.applyMatrix4(mat4);
      decalParts.push(pg);
    }
    const decalGeom = BufferGeometryUtils.mergeGeometries(decalParts, false);
    for (const p of decalParts) p.dispose();
    if (decalGeom) {
      const decalMat = new THREE.MeshBasicMaterial({ map: checkerTex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      trackGroup.add(new THREE.Mesh(decalGeom, decalMat));
    }

    // 6) props tĩnh gộp từ GLB: cổng, trụ, chuối
    const pieces: THREE.BufferGeometry[] = [];
    const addPiece = (tpl: PropTemplate | undefined, matrix: THREE.Matrix4): void => {
      if (!tpl) return;
      const g = tpl.geometry.clone();
      g.applyMatrix4(matrix);
      pieces.push(g);
    };
    const tmpQ = new THREE.Quaternion();
    const tmpP = new THREE.Vector3();
    const tmpS = new THREE.Vector3();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const gateTpl = propTpl["gate"];
    const finishTpl = propTpl["gate-finish"];
    const placeGate = (tpl: PropTemplate | undefined, t: number): void => {
      if (!tpl) return;
      const p = ptAt(trackIndex, t);
      const yaw = Math.atan2(-p.nz, p.nx);
      const s = (ROAD_HALF * 2 + 3.4) / Math.max(0.5, tpl.size.x);
      tmpQ.setFromAxisAngle(yAxis, yaw);
      tmpP.set(p.x, 0.02, p.z);
      tmpS.set(s, s, s);
      addPiece(tpl, new THREE.Matrix4().compose(tmpP, tmpQ, tmpS));
    };
    placeGate(gateTpl, 0);
    placeGate(finishTpl, 1);
    const supportTpl = propTpl["supports"];
    if (supportTpl) {
      for (const t of [0.06, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9]) {
        const p = ptAt(trackIndex, t);
        const yaw = Math.atan2(-p.nz, p.nx);
        for (const sgn of [-1, 1]) {
          const off = sgn * (ROAD_HALF + 2.3);
          tmpQ.setFromAxisAngle(yAxis, yaw);
          tmpP.set(p.x + p.nx * off, 0, p.z + p.nz * off);
          tmpS.set(2.35, 2.35, 2.35);
          addPiece(supportTpl, new THREE.Matrix4().compose(tmpP, tmpQ, tmpS));
        }
      }
    }
    const bananaTpl = propTpl["item-banana"];
    if (bananaTpl) {
      const bTs = [0.12, 0.3, 0.46, 0.62, 0.78, 0.9];
      const bLanes = [-1.5, 0.5, -0.5, 1.5, -2.5, 0.5];
      for (let i = 0; i < bTs.length; i++) {
        const p = ptAt(trackIndex, bTs[i]!);
        const off = bLanes[i % bLanes.length]! * LANE;
        tmpQ.setFromAxisAngle(yAxis, (i * 1.7) % 6.28);
        tmpP.set(p.x + p.nx * off, 0.04, p.z + p.nz * off);
        tmpS.set(2.0, 2.0, 2.0);
        addPiece(bananaTpl, new THREE.Matrix4().compose(tmpP, tmpQ, tmpS));
      }
    }
    if (pieces.length > 0) {
      const merged = BufferGeometryUtils.mergeGeometries(pieces, false);
      for (const p of pieces) p.dispose();
      if (merged) {
        const propsMesh = new THREE.Mesh(merged, colormapMat);
        propsMesh.castShadow = true;
        propsMesh.receiveShadow = true;
        trackGroup.add(propsMesh);
      }
    }

    // 7) vị trí hộp quà / xu
    boxSpots.length = 0;
    goldSpots.length = 0;
    bronzeSpots.length = 0;
    const addSpot = (out: ItemSpot[], t: number, laneUnits: number, phase: number): void => {
      const p = ptAt(trackIndex, t);
      const off = laneUnits * LANE;
      out.push({ x: p.x + p.nx * off, z: p.z + p.nz * off, phase });
    };
    const boxRows: Array<[number, number[]]> = [
      [0.18, [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]],
      [0.34, [-1.5, 0.5, 2.5]],
      [0.5, [-2.5, -0.5, 1.5]],
      [0.66, [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]],
      [0.82, [-1.5, 0.5]],
      [0.93, [-0.5, 0.5]],
    ];
    for (const [t0, lanes] of boxRows) {
      lanes.forEach((ln, i) => {
        if (boxSpots.length < BOX_CAP) addSpot(boxSpots, t0, ln, i * 0.9 + t0 * 7);
      });
    }
    const coinLine = (out: ItemSpot[], t0: number, t1: number, count: number, laneUnits: number): void => {
      const cap = out === goldSpots ? GOLD_CAP : BRONZE_CAP;
      for (let i = 0; i < count && out.length < cap; i++) {
        addSpot(out, lerp(t0, t1, count === 1 ? 0.5 : i / (count - 1)), laneUnits, i * 0.55);
      }
    };
    coinLine(goldSpots, 0.09, 0.155, 7, -1.5);
    coinLine(goldSpots, 0.4, 0.455, 6, 1.5);
    coinLine(goldSpots, 0.58, 0.64, 7, -0.5);
    coinLine(goldSpots, 0.71, 0.755, 5, 2.5);
    coinLine(goldSpots, 0.88, 0.925, 5, -2.5);
    coinLine(bronzeSpots, 0.24, 0.29, 6, 0.5);
    coinLine(bronzeSpots, 0.6, 0.645, 4, 2.5);
    coinLine(bronzeSpots, 0.86, 0.89, 3, 1.5);
    coinLine(bronzeSpots, 0.955, 0.985, 3, -1.5);
    if (itemMeshes.box) itemMeshes.box.count = boxSpots.length;
    if (itemMeshes.gold) itemMeshes.gold.count = goldSpots.length;
    if (itemMeshes.bronze) itemMeshes.bronze.count = bronzeSpots.length;
  };

  // ============================================================ PROJECTILES (mesh + vật liệu riêng)
  const addBasic = (
    color: number,
    opacity: number,
    extra: Partial<THREE.MeshBasicMaterialParameters> = {},
  ): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      ...extra,
    });

  const addMesh = (group: THREE.Group, geom: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = new THREE.Mesh(geom, mat);
    m.name = name;
    group.add(m);
    return m;
  };

  interface ProjBuilt {
    group: THREE.Group;
    parts: Record<string, THREE.Object3D>;
    mats: Record<string, THREE.MeshBasicMaterial>;
  }

  const buildRocketGroup = (): ProjBuilt => {
    const group = new THREE.Group();
    const body = new THREE.CylinderGeometry(0.42, 0.5, 1.7, 14);
    body.rotateX(Math.PI / 2);
    const nose = new THREE.ConeGeometry(0.5, 0.95, 14);
    nose.rotateX(Math.PI / 2);
    nose.translate(0, 0, 1.32);
    const band = new THREE.CylinderGeometry(0.52, 0.52, 0.24, 14);
    band.rotateX(Math.PI / 2);
    band.translate(0, 0, -0.45);
    const win = new THREE.SphereGeometry(0.25, 12, 8);
    win.translate(0, 0.3, 0.25);
    const fins: THREE.BufferGeometry[] = [];
    for (const sgn of [-1, 1]) {
      const fv = new THREE.BoxGeometry(0.1, 0.8, 0.62);
      fv.translate(0, sgn * 0.5, -0.56);
      fins.push(fv);
      const fh = new THREE.BoxGeometry(0.8, 0.1, 0.62);
      fh.translate(sgn * 0.5, 0, -0.56);
      fins.push(fh);
    }
    const bodyGeom = mergePainted([
      { g: body, color: 0xf8fafc },
      { g: nose, color: 0xef4444 },
      { g: band, color: 0xfbbf24 },
      { g: win, color: 0x38bdf8 },
      ...fins.map((g) => ({ g, color: 0xef4444 })),
    ]);
    const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1 });
    addMesh(group, bodyGeom, bodyMat, "rocket-body");

    const flameGeom = new THREE.ConeGeometry(0.34, 1.25, 10);
    flameGeom.rotateX(-Math.PI / 2);
    flameGeom.translate(0, 0, -0.62);
    const flameMat = addBasic(0xfde047, 0.9);
    const flame = addMesh(group, flameGeom, flameMat, "rocket-flame");
    flame.position.z = -0.82;
    return { group, parts: { flame }, mats: { flame: flameMat } };
  };

  const buildLaserGroup = (): ProjBuilt => {
    const group = new THREE.Group();
    const outerGeom = new THREE.CylinderGeometry(0.7, 1.05, 26, 18, 1, true);
    outerGeom.translate(0, 13, 0);
    const outerMat = addBasic(0xff4d8d, 0.34, { side: THREE.DoubleSide });
    addMesh(group, outerGeom, outerMat, "laser-outer");
    const coreGeom = new THREE.CylinderGeometry(0.24, 0.36, 26, 12, 1, true);
    coreGeom.translate(0, 13, 0);
    const coreMat = addBasic(0xffe4ef, 0.95, { side: THREE.DoubleSide });
    addMesh(group, coreGeom, coreMat, "laser-core");
    const ringGeom = new THREE.RingGeometry(1.5, 2.4, 40);
    ringGeom.rotateX(-Math.PI / 2);
    ringGeom.translate(0, 0.09, 0);
    const ringMat = addBasic(0xff6fa5, 0.85, { side: THREE.DoubleSide });
    addMesh(group, ringGeom, ringMat, "laser-ring");
    const innerGeom = new THREE.RingGeometry(0.55, 0.95, 32);
    innerGeom.rotateX(-Math.PI / 2);
    innerGeom.translate(0, 0.11, 0);
    const innerMat = addBasic(0xffe4ef, 0.9, { side: THREE.DoubleSide });
    addMesh(group, innerGeom, innerMat, "laser-ring-inner");
    const flareGeom = new THREE.SphereGeometry(0.8, 14, 10);
    const flareMat = addBasic(0xffd1e0, 0.9);
    const flare = addMesh(group, flareGeom, flareMat, "laser-flare");
    flare.position.y = 11.5;
    return {
      group,
      parts: { flare },
      mats: { outer: outerMat, core: coreMat, ring: ringMat, inner: innerMat, flare: flareMat },
    };
  };

  const buildUfoGroup = (): ProjBuilt => {
    const group = new THREE.Group();
    const saucer = new THREE.Group();
    const disc = new THREE.SphereGeometry(1, 22, 12);
    disc.scale(2.15, 0.5, 2.15);
    const rim = new THREE.TorusGeometry(2.02, 0.22, 8, 30);
    rim.rotateX(Math.PI / 2);
    rim.translate(0, -0.05, 0);
    const dome = new THREE.SphereGeometry(0.88, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    dome.translate(0, 0.14, 0);
    const hub = new THREE.ConeGeometry(0.85, 0.55, 12);
    hub.rotateX(Math.PI);
    hub.translate(0, -0.55, 0);
    const list: Array<{ g: THREE.BufferGeometry; color: number }> = [
      { g: disc, color: 0xcbd5e1 },
      { g: rim, color: 0x84cc16 },
      { g: dome, color: 0x22d3ee },
      { g: hub, color: 0x64748b },
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lamp = new THREE.SphereGeometry(0.17, 10, 8);
      lamp.translate(Math.cos(a) * 1.74, -0.08, Math.sin(a) * 1.74);
      list.push({ g: lamp, color: i % 2 === 0 ? 0xfde047 : 0xf97316 });
    }
    const saucerGeom = mergePainted(list);
    const saucerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.25,
      emissive: 0x1f2937,
      emissiveIntensity: 0.2,
    });
    saucer.add(new THREE.Mesh(saucerGeom, saucerMat));
    group.add(saucer);

    const beamGeom = new THREE.ConeGeometry(3.0, 8, 28, 1, true);
    beamGeom.translate(0, -4, 0);
    const beamMat = addBasic(0xbef264, 0.2, { side: THREE.DoubleSide });
    const beam = addMesh(group, beamGeom, beamMat, "ufo-beam");
    const coreGeom = new THREE.ConeGeometry(1.35, 8, 20, 1, true);
    coreGeom.translate(0, -4, 0);
    const coreMat = addBasic(0xd9f99d, 0.3, { side: THREE.DoubleSide });
    const beamCore = addMesh(group, coreGeom, coreMat, "ufo-beam-core");
    for (const b of [beam, beamCore]) {
      b.position.y = -0.35;
      b.scale.set(1, 0.75, 1);
    }

    const r1 = new THREE.RingGeometry(2.5, 3.3, 44);
    r1.rotateX(-Math.PI / 2);
    const r2 = new THREE.RingGeometry(0.7, 1.15, 36);
    r2.rotateX(-Math.PI / 2);
    const mergedRing = BufferGeometryUtils.mergeGeometries([r1, r2], false);
    r1.dispose();
    r2.dispose();
    if (!mergedRing) throw new Error("BloxRacers3D: ufo ring merge failed");
    const ringMat = addBasic(0xa3e635, 0.78, { side: THREE.DoubleSide });
    const groundRing = addMesh(group, mergedRing, ringMat, "ufo-ring");
    groundRing.position.y = -6;
    return {
      group,
      parts: { saucer, beam, beamCore, groundRing },
      mats: { beam: beamMat, core: coreMat, ring: ringMat },
    };
  };

  const buildEmpGroup = (): ProjBuilt => {
    const group = new THREE.Group();
    const parts: Record<string, THREE.Object3D> = {};
    const mats: Record<string, THREE.MeshBasicMaterial> = {};
    for (let i = 0; i < 3; i++) {
      const rg = new THREE.RingGeometry(0.86, 1.0, 48);
      rg.rotateX(-Math.PI / 2);
      const rm = addBasic(0xfacc15, 0.8, { side: THREE.DoubleSide });
      const mesh = addMesh(group, rg, rm, `emp-ring-${i}`);
      mesh.position.y = 0.1;
      parts[`ring${i}`] = mesh;
      mats[`ring${i}`] = rm;
    }
    const discGeom = new THREE.CircleGeometry(2.4, 40);
    discGeom.rotateX(-Math.PI / 2);
    const discMat = addBasic(0xfacc15, 0.22, { side: THREE.DoubleSide });
    const disc = addMesh(group, discGeom, discMat, "emp-disc");
    disc.position.y = 0.07;
    parts["disc"] = disc;
    mats["disc"] = discMat;
    const coreGeom = new THREE.IcosahedronGeometry(0.85, 1);
    const coreMat = addBasic(0xfde047, 0.6);
    const core = addMesh(group, coreGeom, coreMat, "emp-core");
    core.position.y = 1.15;
    parts["core"] = core;
    mats["core"] = coreMat;
    const wireGeom = new THREE.IcosahedronGeometry(1.1, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      wireframe: true,
      transparent: true,
      opacity: 0.75,
      toneMapped: false,
      depthWrite: false,
    });
    const wire = addMesh(group, wireGeom, wireMat, "emp-wire");
    wire.position.y = 1.2;
    wire.scale.set(2.1, 1.35, 2.1);
    parts["wire"] = wire;
    mats["wire"] = wireMat;
    const pillarGeom = new THREE.CylinderGeometry(0.25, 0.95, 5.5, 16, 1, true);
    pillarGeom.translate(0, 2.75, 0);
    const pillarMat = addBasic(0xfde047, 0.14, { side: THREE.DoubleSide });
    const pillar = addMesh(group, pillarGeom, pillarMat, "emp-pillar");
    parts["pillar"] = pillar;
    mats["pillar"] = pillarMat;
    return { group, parts, mats };
  };

  const createProjectile = (view: BloxProjectileView): ProjectileRuntime => {
    const built =
      view.kind === "rocket"
        ? buildRocketGroup()
        : view.kind === "laser"
          ? buildLaserGroup()
          : view.kind === "ufo"
            ? buildUfoGroup()
            : buildEmpGroup();
    scene.add(built.group);
    projSeq++;
    return {
      id: view.id,
      kind: view.kind,
      group: built.group,
      fromT: clamp01(view.fromProgress),
      toT: clamp01(view.toProgress),
      bornAt: view.bornAt,
      until: Math.max(view.until, view.bornAt + 250),
      anchor: new THREE.Vector3(),
      exploded: false,
      seed: projSeq * 1.618,
      parts: built.parts,
      mats: built.mats,
    };
  };

  // ============================================================ SYNC CARS / PROJECTILES
  const removeProjectile = (id: string): void => {
    const pr = projectiles.get(id);
    if (!pr) return;
    projectiles.delete(id);
    scene.remove(pr.group);
    disposeObject3D(pr.group);
  };

  const syncCars = (snap: BloxRacersSnapshot, nowMs: number): void => {
    const trackIndex = trackIndexFromSnap(snap);
    const seen = new Set<string>();
    for (const view of snap.data.cars) {
      seen.add(view.id);
      let st = carStates.get(view.id);
      if (!st) {
        const poolCount = Math.max(1, carPools.length);
        const poolIdx = Math.min(carPools.length - 1, Math.max(0, Math.floor(view.style) % poolCount));
        const pool = carPools[poolIdx]!;
        const lane = (Math.floor(hash01(view.id) * 6) - 2.5) * LANE;
        const progress = clamp01(view.progress);
        const p0 = ptAt(trackIndex, progress);
        const colorCss = view.color || "#f97316";
        st = {
          id: view.id,
          name: view.name,
          colorCss,
          color: new THREE.Color(colorCss),
          style: poolIdx,
          poolIdx,
          seed: hash01(view.id) * 6.2832,
          rank: view.rank,
          lap: view.lap,
          lastRank: view.rank,
          progress,
          target: progress,
          lane,
          x: p0.x + p0.nx * lane,
          z: p0.z + p0.nz * lane,
          tx: p0.tx,
          tz: p0.tz,
          yaw: p0.yaw,
          shield: view.shield,
          giant: Math.max(0, view.giant),
          jetpack: view.jetpack,
          phoenix: view.phoenix,
          turbo: view.turbo,
          stunned: view.stunned,
          finished: view.finished,
          topY: pool.height,
          instScale: 1,
        };
        carStates.set(view.id, st);
      } else if (view.rank > st.rank) {
        const drop = view.rank - st.rank;
        const at = Math.max(nowMs, lastDropAt + 420);
        lastDropAt = at;
        rankDrops.push({ name: view.name, drop, at });
        if (rankDrops.length > 4) rankDrops.splice(0, rankDrops.length - 4);
      }
      st.name = view.name;
      if (view.color && view.color !== st.colorCss) {
        st.colorCss = view.color;
        st.color.set(view.color);
      }
      if (carPools.length > 0) {
        const poolIdx = Math.min(carPools.length - 1, Math.max(0, Math.floor(view.style) % carPools.length));
        if (poolIdx !== st.poolIdx) {
          st.poolIdx = poolIdx;
          st.style = poolIdx;
          st.topY = carPools[poolIdx]!.height;
        }
      }
      st.rank = view.rank;
      st.lap = view.lap;
      st.target = clamp01(view.progress);
      st.shield = view.shield;
      st.giant = Math.max(0, view.giant);
      st.jetpack = view.jetpack;
      st.phoenix = view.phoenix;
      st.turbo = view.turbo;
      st.stunned = view.stunned;
      st.finished = view.finished;
    }
    for (const id of [...carStates.keys()]) if (!seen.has(id)) carStates.delete(id);
  };

  const syncProjectiles = (snap: BloxRacersSnapshot): void => {
    const seen = new Set<string>();
    for (const view of snap.data.projectiles) {
      seen.add(view.id);
      let pr = projectiles.get(view.id);
      if (pr && pr.kind !== view.kind) {
        removeProjectile(view.id);
        pr = undefined;
      }
      if (!pr) {
        pr = createProjectile(view);
        projectiles.set(view.id, pr);
      } else {
        pr.fromT = clamp01(view.fromProgress);
        pr.toT = clamp01(view.toProgress);
        pr.bornAt = view.bornAt;
        pr.until = Math.max(view.until, view.bornAt + 250);
      }
    }
    for (const id of [...projectiles.keys()]) if (!seen.has(id)) removeProjectile(id);
  };

  // ============================================================ LOAD ASSETS (Kenney Toy Car / kits)
  const CAR_FILES = [
    "vehicle-racer",
    "vehicle-speedster",
    "vehicle-suv",
    "vehicle-truck",
    "vehicle-racer-low",
    "vehicle-vintage-racer",
    "vehicle-monster-truck",
    "vehicle-drag-racer",
  ];
  const PROP_FILES = ["gate", "gate-finish", "supports", "item-banana"] as const;
  const ITEM_FILES = ["item-box", "item-coin-gold", "item-coin-bronze"] as const;

  const loadAssets = async (): Promise<void> => {
    buildToken++;
    const token = buildToken;
    const safe = <T,>(p: Promise<T>): Promise<T | null> => p.catch(() => null);
    const [colorMap, carGlts, propGlts, itemGlts] = await Promise.all([
      safe(loadTexture("blox/glb/Textures/colormap.png", { colorSpace: "srgb", flipY: false, wrap: THREE.ClampToEdgeWrapping })),
      Promise.all(CAR_FILES.map((p) => safe(loadGltf(`blox/glb/${p}.glb`)))),
      Promise.all(PROP_FILES.map((p) => safe(loadGltf(`blox/glb/${p}.glb`)))),
      Promise.all(ITEM_FILES.map((p) => safe(loadGltf(`blox/glb/${p}.glb`)))),
    ]);
    if (disposed || token !== buildToken) return;

    if (colorMap) {
      colorMap.magFilter = THREE.NearestFilter;
      colorMap.minFilter = THREE.NearestMipmapLinearFilter;
      colorMap.generateMipmaps = true;
      colorMap.anisotropy = 4;
      colorMap.wrapS = THREE.ClampToEdgeWrapping;
      colorMap.wrapT = THREE.ClampToEdgeWrapping;
      colorMap.needsUpdate = true;
      colormapMat.map = colorMap;
      colormapMat.needsUpdate = true;
      ownedTex.push(colorMap);
    }

    // Xe: gộp thân + 4 bánh thành 1 geometry / mẫu, chuẩn hoá dài = CAR_TARGET_LEN.
    for (const gltf of carGlts) {
      if (!gltf) continue;
      const merged = mergedGltfGeometry(gltf, { keepUV: true, origin: "ground" });
      if (!merged) continue;
      const rawLen = Math.max(0.2, merged.size.z);
      const s = CAR_TARGET_LEN / rawLen;
      merged.geometry.scale(s, s, s);
      merged.geometry.computeBoundingBox();
      merged.geometry.computeBoundingSphere();
      const height = merged.geometry.boundingBox?.max.y ?? CAR_TARGET_LEN * 0.5;
      const mesh = new THREE.InstancedMesh(merged.geometry, colormapMat, MAX_CARS);
      mesh.name = `blox-cars-${carPools.length}`;
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      ownedGeoms.push(merged.geometry);
      ownedInstanced.push(mesh);
      carPools.push({ mesh, height, used: 0 });
    }

    // Props tĩnh (cổng, trụ, chuối): giữ template geometry gốc, gộp bản sao khi dựng đường.
    for (let i = 0; i < PROP_FILES.length; i++) {
      const gltf = propGlts[i];
      if (!gltf) continue;
      const merged = mergedGltfGeometry(gltf, { keepUV: true, origin: "ground" });
      if (!merged) continue;
      ownedGeoms.push(merged.geometry);
      propTpl[PROP_FILES[i]!] = { geometry: merged.geometry, size: merged.size };
    }

    // Hộp quà / xu: InstancedMesh riêng, xoay + nhấp nhô mỗi khung hình.
    const makeItemMesh = (gltf: GLTF | null, cap: number, scaleTo: number, mode: "height" | "max", cast: boolean): THREE.InstancedMesh | null => {
      if (!gltf) return null;
      const merged = mergedGltfGeometry(gltf, { keepUV: true, origin: "center" });
      if (!merged) return null;
      const base = mode === "height" ? Math.max(0.05, merged.size.y) : Math.max(0.05, merged.size.x, merged.size.y);
      const s = scaleTo / base;
      merged.geometry.scale(s, s, s);
      merged.geometry.computeBoundingBox();
      merged.geometry.computeBoundingSphere();
      const mesh = new THREE.InstancedMesh(merged.geometry, colormapMat, cap);
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = cast;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      ownedGeoms.push(merged.geometry);
      ownedInstanced.push(mesh);
      return mesh;
    };
    itemMeshes.box = makeItemMesh(itemGlts[0] ?? null, BOX_CAP, 0.92, "height", true);
    itemMeshes.gold = makeItemMesh(itemGlts[1] ?? null, GOLD_CAP, 0.64, "max", false);
    itemMeshes.bronze = makeItemMesh(itemGlts[2] ?? null, BRONZE_CAP, 0.64, "max", false);

    assetsReady = true;
    if (pendingSnap) {
      const ps = pendingSnap;
      const pn = pendingNow;
      pendingSnap = null;
      update(ps, pn || performance.now(), 0.016);
    }
  };

  // ============================================================ RUNTIME FX STATE
  glowMat.map = haloTexture;
  glowMat.needsUpdate = true;

  let camInit = false;
  let shakeUntil = 0;
  let shakeMag = 0;
  const camPos = new THREE.Vector3(0, 18, 44);
  const camLook = new THREE.Vector3(0, 2, 0);
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const tmpColor = new THREE.Color();
  const xform = new THREE.Object3D();
  xform.rotation.order = "YXZ";
  const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const fxAcc = new Map<string, number>();

  /** Cộng dồn thời gian cho 1 khoá; trả về số lần vượt `interval` (tối đa 4). */
  const bumpAcc = (key: string, dt: number, interval: number): number => {
    let a = (fxAcc.get(key) ?? Math.random() * interval) + dt;
    if (a < interval) {
      fxAcc.set(key, a);
      return 0;
    }
    const n = Math.min(4, Math.floor(a / interval));
    a -= n * interval;
    fxAcc.set(key, a);
    return n;
  };

  const animateItems = (spots: ItemSpot[], mesh: THREE.InstancedMesh | null, baseY: number, bobAmp: number, spin: number): void => {
    if (!mesh) return;
    const n = Math.min(spots.length, mesh.instanceMatrix.count);
    mesh.count = n;
    mesh.visible = n > 0;
    if (n === 0) return;
    for (let i = 0; i < n; i++) {
      const sp = spots[i]!;
      xform.position.set(sp.x, baseY + Math.sin(simTime * 2.4 + sp.phase) * bobAmp, sp.z);
      xform.rotation.order = "YXZ";
      xform.rotation.set(0, simTime * spin + sp.phase, 0);
      xform.scale.set(1, 1, 1);
      xform.updateMatrix();
      mesh.setMatrixAt(i, xform.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  // ============================================================ PROJECTILE ANIMATION
  const animateProjectiles = (nowMs: number, dt: number, trackIndex: number): void => {
    for (const id of [...projectiles.keys()]) {
      const pr = projectiles.get(id)!;
      if (nowMs > pr.until + 500) {
        removeProjectile(id);
        continue;
      }
      const age = Math.max(0, nowMs - pr.bornAt);
      const span = Math.max(1, pr.until - pr.bornAt);
      const tt = clamp01(age / span);
      const fade = clamp01((pr.until - nowMs) / 700);

      if (pr.kind === "rocket") {
        const p0 = ptAt(trackIndex, pr.fromT);
        const p1 = ptAt(trackIndex, pr.toT);
        const side = Math.sin(pr.seed) * 1.3;
        const rtx = lerp(p0.tx, p1.tx, tt);
        const rtz = lerp(p0.tz, p1.tz, tt);
        const rl = Math.hypot(rtx, rtz) || 1;
        const ftx = rtx / rl;
        const ftz = rtz / rl;
        const px = lerp(p0.x + p0.nx * side, p1.x + p1.nx * side, tt);
        const pz = lerp(p0.z + p0.nz * side, p1.z + p1.nz * side, tt);
        const py = 1.25 + Math.sin(tt * Math.PI) * 4.2;
        pr.group.visible = !pr.exploded;
        pr.group.position.set(px, py, pz);
        pr.group.rotation.order = "YXZ";
        pr.group.rotation.set(-Math.cos(tt * Math.PI) * 0.42, Math.atan2(ftx, ftz), 0);
        pr.group.scale.setScalar(1.32);
        const flame = pr.parts["flame"];
        if (flame) flame.scale.set(0.9 + Math.sin(simTime * 46 + pr.seed) * 0.2, 0.9 + Math.sin(simTime * 38) * 0.18, 0.9 + Math.sin(simTime * 41 + 1) * 0.25);
        const fm = pr.mats["flame"];
        if (fm) fm.opacity = 0.9;
        if (!pr.exploded) {
          const n = bumpAcc(`rk-t-${id}`, dt, 0.026);
          for (let k = 0; k < n; k++) {
            const back = 0.95 + k * 0.35;
            particles.emit({
              x: px - ftx * back + (Math.random() - 0.5) * 0.25,
              y: py - 0.04 + (Math.random() - 0.5) * 0.22,
              z: pz - ftz * back + (Math.random() - 0.5) * 0.25,
              vx: -ftx * 2 + (Math.random() - 0.5) * 1.2,
              vy: 0.5 + Math.random() * 0.7,
              vz: -ftz * 2 + (Math.random() - 0.5) * 1.2,
              life: 0.42,
              size: 0.72,
              endSize: 0.1,
              color: 0xffe066,
              endColor: 0xef4444,
              drag: 1.4,
            });
          }
          const sn = bumpAcc(`rk-s-${id}`, dt, 0.065);
          for (let k = 0; k < sn; k++) {
            particles.emit({
              x: px - ftx * 1.1 + (Math.random() - 0.5) * 0.3,
              y: py + (Math.random() - 0.5) * 0.25,
              z: pz - ftz * 1.1 + (Math.random() - 0.5) * 0.3,
              vx: -ftx * 1.2 + (Math.random() - 0.5) * 0.8,
              vy: 0.8,
              vz: -ftz * 1.2 + (Math.random() - 0.5) * 0.8,
              life: 0.85,
              size: 0.6,
              endSize: 1.9,
              alpha: 0.42,
              color: 0xcbd5e1,
              drag: 0.9,
              soft: true,
            });
          }
        }
        if (!pr.exploded && tt > 0.92) {
          pr.exploded = true;
          pr.group.visible = false;
          const ex = lerp(p0.x, p1.x, 0.97);
          const ez = lerp(p0.z, p1.z, 0.97);
          particles.emitBurst({ x: ex, y: 1.4, z: ez, count: 46, speed: 12, up: 5, radius: 0.5, life: 0.7, size: 0.85, endSize: 0.15, color: 0xffe066, endColor: 0xef4444, gravity: -14, drag: 0.6 });
          particles.emitBurst({ x: ex, y: 1.3, z: ez, count: 18, speed: 8, up: 4, radius: 0.8, life: 1.1, size: 1.5, endSize: 3.4, alpha: 0.5, color: 0xa8a29e, endColor: 0x57534e, gravity: 1.5, drag: 1.2, soft: true });
          particles.emitBurst({ x: ex, y: 0.3, z: ez, count: 12, speed: 6, up: 1.2, radius: 1.0, life: 0.8, size: 1.4, endSize: 2.6, alpha: 0.35, color: 0xf3c58f, endColor: 0xd59b66, gravity: 0.2, drag: 1.6, soft: true });
          shakeUntil = nowMs + 300;
          shakeMag = 0.62;
        }
        const ax = pr.exploded ? lerp(p0.x, p1.x, 0.97) : px;
        const ay = pr.exploded ? 2.4 : py + 1.0;
        const az = pr.exploded ? lerp(p0.z, p1.z, 0.97) : pz;
        pr.anchor.set(ax, ay, az);
      } else if (pr.kind === "laser") {
        const travel = easeOutCubic(clamp01(age / 900));
        const p = ptAt(trackIndex, lerp(pr.fromT, pr.toT, travel));
        const charge = clamp01(age / 380);
        const vis = charge * fade;
        const px = p.x;
        const pz = p.z;
        pr.group.visible = vis > 0.01;
        pr.group.position.set(px, 0.02, pz);
        const outer = pr.group.getObjectByName("laser-outer") as THREE.Mesh | undefined;
        const core = pr.group.getObjectByName("laser-core") as THREE.Mesh | undefined;
        const ring = pr.group.getObjectByName("laser-ring") as THREE.Mesh | undefined;
        const inner = pr.group.getObjectByName("laser-ring-inner") as THREE.Mesh | undefined;
        const pulse = 1 + Math.sin(simTime * 17 + pr.seed) * 0.12;
        if (outer) outer.scale.set(pulse, 1, pulse);
        if (core) {
          const cp = 1 + Math.sin(simTime * 26) * 0.24;
          core.scale.set(cp, 1, cp);
        }
        if (ring) {
          const rs = 1 + Math.sin(simTime * 8 + pr.seed) * 0.12;
          ring.scale.set(rs, 1, rs);
          ring.rotation.y = simTime * 0.8;
        }
        if (inner) {
          const c = (simTime * 1.7 + pr.seed) % 1;
          const s = 0.5 + c * 2.5;
          inner.scale.set(s, 1, s);
          const im = pr.mats["inner"];
          if (im) im.opacity = (1 - c) * 0.85 * vis;
        }
        const om = pr.mats["outer"];
        if (om) om.opacity = 0.32 * vis * (0.82 + 0.18 * Math.sin(simTime * 21));
        const cm = pr.mats["core"];
        if (cm) cm.opacity = 0.95 * vis;
        const rm = pr.mats["ring"];
        if (rm) rm.opacity = 0.8 * vis;
        const flm = pr.mats["flare"];
        if (flm) flm.opacity = 0.92 * vis;
        const flare = pr.parts["flare"];
        if (flare) {
          flare.scale.setScalar(1 + Math.sin(simTime * 19 + pr.seed) * 0.3);
          flare.position.y = 11.4 + Math.sin(simTime * 11) * 0.35;
        }
        const sn = bumpAcc(`lz-${id}`, dt, 0.035);
        for (let k = 0; k < sn * 2; k++) {
          const a = Math.random() * 6.2832;
          const rr = 1.6 + Math.random() * 1.1;
          particles.emit({
            x: px + Math.cos(a) * rr,
            y: 0.2,
            z: pz + Math.sin(a) * rr,
            vx: Math.cos(a) * 0.9,
            vy: 5 + Math.random() * 4,
            vz: Math.sin(a) * 0.9,
            life: 0.62,
            size: 0.5,
            endSize: 0.12,
            color: 0xffb3cf,
            endColor: 0xffffff,
            drag: 0.5,
          });
        }
        const fn = bumpAcc(`lz-f-${id}`, dt, 0.065);
        for (let k = 0; k < fn; k++) {
          particles.emit({
            x: px + (Math.random() - 0.5) * 1.6,
            y: 11.4,
            z: pz + (Math.random() - 0.5) * 1.6,
            vx: (Math.random() - 0.5) * 2.4,
            vy: 1 + Math.random() * 2,
            vz: (Math.random() - 0.5) * 2.4,
            life: 0.5,
            size: 0.6,
            endSize: 0.1,
            color: 0xffe4ef,
            endColor: 0xff4d8d,
            drag: 1.2,
          });
        }
        pr.anchor.set(px, 11.9, pz);
      } else if (pr.kind === "ufo") {
        const travel = easeOutCubic(clamp01(age / 1100));
        const p = ptAt(trackIndex, lerp(pr.fromT, pr.toT, travel));
        const charge = clamp01(age / 420);
        const vis = charge * fade;
        const hoverY = 6.4 + Math.sin(simTime * 2.6 + pr.seed) * 0.42 + Math.sin(simTime * 5.3 + pr.seed * 2) * 0.1;
        const px = p.x;
        const pz = p.z;
        pr.group.visible = vis > 0.01;
        pr.group.position.set(px, hoverY, pz);
        const saucer = pr.parts["saucer"];
        if (saucer) {
          saucer.rotation.y = simTime * 2.6 + pr.seed;
          saucer.rotation.z = Math.sin(simTime * 2.1 + pr.seed) * 0.09;
          saucer.rotation.x = Math.sin(simTime * 1.7 + pr.seed) * 0.06;
          saucer.scale.setScalar(0.82 * (0.55 + 0.45 * charge));
        }
        const beamY = (hoverY - 0.35) / 8;
        const beam = pr.parts["beam"];
        if (beam) {
          beam.position.y = -0.35;
          beam.scale.set(0.86, beamY, 0.86);
        }
        const bcore = pr.parts["beamCore"];
        if (bcore) {
          bcore.position.y = -0.35;
          bcore.scale.set(0.9, beamY, 0.9);
        }
        const groundRing = pr.parts["groundRing"];
        if (groundRing) {
          groundRing.position.y = 0.1 - hoverY;
          const gs = 1 + Math.sin(simTime * 5 + pr.seed) * 0.08;
          groundRing.scale.set(gs, 1, gs);
          groundRing.rotation.y = simTime * 0.5;
        }
        const bm = pr.mats["beam"];
        if (bm) bm.opacity = 0.3 * vis * (0.75 + 0.25 * Math.sin(simTime * 9 + pr.seed));
        const bcm = pr.mats["core"];
        if (bcm) bcm.opacity = 0.42 * vis * (0.7 + 0.3 * Math.sin(simTime * 9 + 1.4 + pr.seed));
        const grm = pr.mats["ring"];
        if (grm) grm.opacity = 0.8 * vis;
        const hn = bumpAcc(`ufo-h-${id}`, dt, 0.032);
        for (let k = 0; k < hn * 2; k++) {
          const a = Math.random() * 6.2832;
          const rr = 0.4 + Math.random() * 1.5;
          particles.emit({
            x: px + Math.cos(a) * rr * 0.8,
            y: hoverY - 0.55,
            z: pz + Math.sin(a) * rr * 0.8,
            vx: (Math.random() - 0.5) * 0.7,
            vy: -2.2 - Math.random() * 1.6,
            vz: (Math.random() - 0.5) * 0.7,
            life: 0.5 + Math.random() * 0.25,
            size: 0.62,
            endSize: 0.16,
            color: 0xd9f99d,
            endColor: 0x84cc16,
            drag: 0.5,
          });
        }
        const rn = bumpAcc(`ufo-r-${id}`, dt, 0.06);
        for (let k = 0; k < rn * 2; k++) {
          const a = Math.random() * 6.2832;
          const rr = 2.4 + Math.random() * 1.1;
          particles.emit({
            x: px + Math.cos(a) * rr,
            y: 0.14,
            z: pz + Math.sin(a) * rr,
            vx: Math.cos(a) * 0.6,
            vy: 1.6 + Math.random() * 1.8,
            vz: Math.sin(a) * 0.6,
            life: 0.7,
            size: 0.46,
            endSize: 0.1,
            color: 0xbef264,
            endColor: 0xecfccb,
            drag: 0.7,
          });
        }
        pr.anchor.set(px, hoverY + 1.3, pz);
      } else {
        // EMP: vòng xung kích lan trên mặt đất + lõi vàng + vòm dây.
        const p = ptAt(trackIndex, pr.toT);
        const px = p.x;
        const pz = p.z;
        const charge = clamp01(age / 500);
        const vis = charge * fade;
        pr.group.visible = vis > 0.01;
        pr.group.position.set(px, 0, pz);
        const cycle = 950;
        for (let i = 0; i < 3; i++) {
          const ring = pr.parts[`ring${i}`];
          const rm = pr.mats[`ring${i}`];
          if (!ring || !rm) continue;
          const c = ((age + (i * cycle) / 3) % cycle) / cycle;
          const s = 0.85 + c * 5.4;
          ring.scale.set(s, 1, s);
          rm.opacity = (1 - c) * (1 - c) * 0.85 * vis;
        }
        const disc = pr.parts["disc"];
        const dm = pr.mats["disc"];
        if (disc) {
          const s = 1 + Math.sin(age * 0.012) * 0.06;
          disc.scale.set(s, 1, s);
          disc.rotation.y = age * 0.0008;
        }
        if (dm) dm.opacity = 0.24 * vis * (0.8 + 0.2 * Math.sin(age * 0.014));
        const core = pr.parts["core"];
        const cm = pr.mats["core"];
        if (core) {
          const s = 1 + Math.sin(age * 0.016) * 0.18;
          core.scale.setScalar(s);
          core.rotation.set(age * 0.0021, age * 0.0029, 0);
          core.position.y = 1.3 + Math.sin(age * 0.004) * 0.25;
        }
        if (cm) cm.opacity = 0.52 * vis;
        const wire = pr.parts["wire"];
        const wm = pr.mats["wire"];
        if (wire) {
          const s = 1 + Math.sin(age * 0.011 + 1) * 0.06;
          wire.scale.set(1.85 * s, 1.15 * s, 1.85 * s);
          wire.rotation.y = -age * 0.0016;
          wire.rotation.x = Math.sin(age * 0.0009) * 0.25;
        }
        if (wm) wm.opacity = 0.6 * vis;
        const pillar = pr.parts["pillar"];
        const pm = pr.mats["pillar"];
        if (pillar) {
          pillar.scale.set(1 + Math.sin(age * 0.015) * 0.1, 1 + Math.sin(age * 0.008) * 0.08, 1 + Math.sin(age * 0.015 + 1) * 0.1);
          pillar.rotation.y = age * 0.001;
        }
        if (pm) pm.opacity = 0.15 * vis;
        const sn = bumpAcc(`emp-${id}`, dt, 0.028);
        for (let k = 0; k < sn * 2; k++) {
          const a = Math.random() * 6.2832;
          const rr = 0.7 + Math.random() * 1.6;
          particles.emit({
            x: px + Math.cos(a) * rr,
            y: 0.35 + Math.random() * 2.6,
            z: pz + Math.sin(a) * rr,
            vx: Math.cos(a) * (2.6 + Math.random() * 2.6),
            vy: 0.6 + Math.random() * 1.8,
            vz: Math.sin(a) * (2.6 + Math.random() * 2.6),
            life: 0.42 + Math.random() * 0.25,
            size: 0.48,
            endSize: 0.1,
            color: 0xfde047,
            endColor: 0xf59e0b,
            drag: 2.2,
          });
        }
        const gn = bumpAcc(`emp-g-${id}`, dt, 0.05);
        for (let k = 0; k < gn; k++) {
          const a = Math.random() * 6.2832;
          const rr = 1.2 + Math.random() * 3.6;
          particles.emit({
            x: px + Math.cos(a) * rr,
            y: 0.12,
            z: pz + Math.sin(a) * rr,
            vx: Math.cos(a) * 1.6,
            vy: 0.8 + Math.random() * 1.2,
            vz: Math.sin(a) * 1.6,
            life: 0.55,
            size: 0.4,
            endSize: 0.08,
            color: 0xfacc15,
            endColor: 0xfef08a,
            drag: 1.4,
          });
        }
        pr.anchor.set(px, 3.8, pz);
      }
    }
  };

  // ============================================================ LABELS (canvas 2D overlay)
  interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
  }

  const LBL_FONT = `Oswald, "Be Vietnam Pro", "Segoe UI", system-ui, sans-serif`;
  const BODY_FONT = `"Be Vietnam Pro", "Segoe UI", system-ui, sans-serif`;

  const PROJ_META: Record<ProjKind, { label: string; accent: string }> = {
    rocket: { label: "ROCKET", accent: "#fb923c" },
    laser: { label: "LASER", accent: "#fb7185" },
    ufo: { label: "UFO", accent: "#a3e635" },
    emp: { label: "EMP", accent: "#facc15" },
  };

  const clampRect = (r: Rect, maxY: number): Rect => {
    const capY = Math.min(maxY, LABEL_MAX_Y);
    const maxX = Math.max(LABEL_MIN_X, LABEL_MAX_X - r.w);
    const maxYPos = Math.max(LABEL_MIN_Y, capY - r.h);
    return {
      x: Math.round(Math.min(maxX, Math.max(LABEL_MIN_X, r.x))),
      y: Math.round(Math.min(maxYPos, Math.max(LABEL_MIN_Y, r.y))),
      w: r.w,
      h: r.h,
    };
  };

  const overlapCount = (r: Rect, list: Rect[]): number => {
    let n = 0;
    for (const o of list) {
      if (r.x - 4 < o.x + o.w && r.x + r.w + 4 > o.x && r.y - 4 < o.y + o.h && r.y + r.h + 4 > o.y) n++;
    }
    return n;
  };

  /** Thứ tự ưu tiên: trên → chéo trên → trái/phải → xếp tầng lên trên → dưới. */
  const candidatesFor = (ax: number, ay: number, w: number, h: number, force: boolean, maxY: number): Rect[] => {
    const out: Rect[] = [];
    const add = (cx: number, top: number) => out.push(clampRect({ x: cx - w / 2, y: top, w, h }, maxY));
    add(ax, ay - h - 12);
    add(ax - w * 0.42 - 10, ay - h - 12);
    add(ax + w * 0.42 + 10, ay - h - 12);
    add(ax - w / 2 - 14, ay - h / 2);
    add(ax + w / 2 + 14, ay - h / 2);
    const rows = force ? 6 : 3;
    for (let r = 1; r <= rows; r++) {
      const top = ay - h - 12 - r * (h + 7);
      add(ax, top);
      add(ax - w * 0.5, top + 1);
      add(ax + w * 0.5, top + 1);
    }
    const below = force ? 3 : 2;
    for (let r = 0; r < below; r++) {
      const top = ay + 14 + r * (h + 7);
      add(ax, top);
      if (r > 0) {
        add(ax - w * 0.5, top);
        add(ax + w * 0.5, top);
      }
    }
    return out;
  };

  const pickRect = (ax: number, ay: number, w: number, h: number, force: boolean, occupied: Rect[], maxY: number): Rect => {
    const cands = candidatesFor(ax, ay, w, h, force, maxY);
    let best = cands[0]!;
    let bestOv = Infinity;
    for (const c of cands) {
      const ov = overlapCount(c, occupied);
      if (ov === 0) return c;
      if (ov < bestOv) {
        bestOv = ov;
        best = c;
      }
    }
    return best;
  };

  const fitText = (ctx: CanvasRenderingContext2D, text: string, maxW: number): string => {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
    return `${t}…`;
  };

  const contrastOn = (css: string): string => {
    tmpColor.set(css);
    const lum = tmpColor.r * 0.299 + tmpColor.g * 0.587 + tmpColor.b * 0.114;
    return lum > 0.6 ? "#0b1220" : "#ffffff";
  };

  const drawAnchorDot = (ctx: CanvasRenderingContext2D, rect: Rect, ax: number, ay: number, color: string): void => {
    const px = Math.min(rect.x + rect.w, Math.max(rect.x, ax));
    const py = Math.min(rect.y + rect.h, Math.max(rect.y, ay));
    if (Math.hypot(ax - px, ay - py) > 6) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(6,10,22,0.6)";
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, ay, 4.3, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(6,10,22,0.88)";
    ctx.stroke();
    ctx.restore();
  };

  const drawMiniCrown = (ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, fill: string): void => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-s, s * 0.58);
    ctx.lineTo(-s * 1.06, -s * 0.56);
    ctx.lineTo(-s * 0.44, -s * 0.04);
    ctx.lineTo(0, -s * 0.86);
    ctx.lineTo(s * 0.44, -s * 0.04);
    ctx.lineTo(s * 1.06, -s * 0.56);
    ctx.lineTo(s, s * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(80,40,0,0.9)";
    ctx.stroke();
    ctx.restore();
  };

  const drawLabels = (ctx: CanvasRenderingContext2D, nowMs: number, cars: CarState[], leader: CarState | null, designH: number): void => {
    const maxY = Math.min(designH, 1092);
    const k = labelLayer.width / 1920;
    const occupied: Rect[] = [];
    const project = (wx: number, wy: number, wz: number): { x: number; y: number; ok: boolean } => {
      const sp = labelLayer.project(wx, wy, wz, camera);
      const dx = sp.x / k;
      const dy = sp.y / k;
      return { x: dx, y: dy, ok: sp.visible && dx > -180 && dx < 2100 && dy > -180 && dy < designH + 180 };
    };

    // ---- 1) thông báo rớt hạng (đặt trước, giữ chỗ trên cùng)
    while (rankDrops.length > 0 && nowMs - rankDrops[0]!.at > 1900) rankDrops.shift();
    let row = 0;
    const toastItems: Array<{ r: Rect; text: string; alpha: number }> = [];
    ctx.font = `700 19px ${BODY_FONT}`;
    for (const rd of rankDrops) {
      const age = nowMs - rd.at;
      if (age < 0) continue;
      const text = `${rd.name} rớt ${rd.drop} hạng!`;
      const w = Math.ceil(ctx.measureText(text).width) + 44;
      const r = clampRect({ x: 960 - w / 2, y: 124 + row * 44, w, h: 36 }, maxY);
      occupied.push(r);
      const alpha = Math.min(1, age / 140) * Math.min(1, Math.max(0, (1900 - age) / 260));
      toastItems.push({ r, text, alpha });
      row++;
    }

    // ---- 2) nhãn xe (leader trước, rồi tới các xe khác theo hạng)
    const drawCarLabel = (st: CarState): void => {
      const isLeader = leader !== null && st.id === leader.id;
      const anchor = project(st.x, st.topY + 0.3, st.z);
      if (!anchor.ok) return;
      const ax = anchor.x;
      const ay = anchor.y;

      if (isLeader) {
        const font = `700 22px ${LBL_FONT}`;
        ctx.font = font;
        const name = fitText(ctx, truncate(st.name, 14), 196);
        const nameW = Math.ceil(ctx.measureText(name).width);
        const h = 42;
        const rankD = 28;
        const gap = 6;
        const crownW = 22;
        const padL = 7;
        const padR = 13;
        const w = padL + crownW + rankD + gap + nameW + padR;
        const r = pickRect(ax, ay, w, h, true, occupied, maxY);
        occupied.push(r);
        drawAnchorDot(ctx, r, ax, ay, st.colorCss);

        // viền tối ngoài → nền vàng → viền màu người chơi
        roundedRectPath(ctx, r.x - 1.5, r.y - 1.5, w + 3, h + 3, 22);
        ctx.fillStyle = "rgba(10,8,2,0.55)";
        ctx.fill();
        roundedRectPath(ctx, r.x, r.y, w, h, 21);
        const grad = ctx.createLinearGradient(0, r.y, 0, r.y + h);
        grad.addColorStop(0, "#fde68a");
        grad.addColorStop(0.52, "#fcd34d");
        grad.addColorStop(1, "#f5b31d");
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.save();
        roundedRectPath(ctx, r.x, r.y, w, h, 21);
        ctx.clip();
        ctx.fillStyle = "rgba(255,255,255,0.38)";
        ctx.fillRect(r.x, r.y, w, h * 0.42);
        ctx.restore();
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = st.colorCss;
        roundedRectPath(ctx, r.x + 1.6, r.y + 1.6, w - 3.2, h - 3.2, 19.5);
        ctx.stroke();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "rgba(92,48,6,0.55)";
        roundedRectPath(ctx, r.x + 0.6, r.y + 0.6, w - 1.2, h - 1.2, 20.5);
        ctx.stroke();

        drawMiniCrown(ctx, r.x + padL + crownW / 2, r.y + h / 2 + 1, 8.6, "#b45309");
        const rcx = r.x + padL + crownW + rankD / 2;
        const rcy = r.y + h / 2;
        ctx.beginPath();
        ctx.arc(rcx, rcy, rankD / 2 - 1, 0, Math.PI * 2);
        ctx.fillStyle = "#0f172a";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#fff7d6";
        ctx.stroke();
        drawLabelText(ctx, String(st.rank), rcx, rcy + 1, { font: `700 16px ${LBL_FONT}`, color: "#fde68a", stroke: "none", align: "center", baseline: "middle" });
        drawLabelText(ctx, name, rcx + rankD / 2 + gap, rcy + 1.5, { font, color: "#1c1206", stroke: "rgba(255,255,255,0.6)", strokeWidth: 2.4, align: "left", baseline: "middle" });
        return;
      }

      const font = `600 17px ${LBL_FONT}`;
      ctx.font = font;
      const name = fitText(ctx, truncate(st.name, 11), 128);
      const nameW = Math.ceil(ctx.measureText(name).width);
      const h = 32;
      const rankD = 22;
      const gap = 6;
      const padL = 5;
      const padR = 11;
      const w = padL + rankD + gap + nameW + padR;
      const r = pickRect(ax, ay, w, h, true, occupied, maxY);
      occupied.push(r);
      drawAnchorDot(ctx, r, ax, ay, st.colorCss);

      roundedRectPath(ctx, r.x - 1.4, r.y - 1.4, w + 2.8, h + 2.8, 17.5);
      ctx.fillStyle = "rgba(6,10,22,0.5)";
      ctx.fill();
      roundedRectPath(ctx, r.x, r.y, w, h, 16);
      ctx.fillStyle = "rgba(10,16,30,0.86)";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = st.colorCss;
      roundedRectPath(ctx, r.x + 1.2, r.y + 1.2, w - 2.4, h - 2.4, 15);
      ctx.stroke();

      const rcx = r.x + padL + rankD / 2;
      const rcy = r.y + h / 2;
      ctx.beginPath();
      ctx.arc(rcx, rcy, rankD / 2, 0, Math.PI * 2);
      ctx.fillStyle = st.colorCss;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "rgba(6,10,22,0.85)";
      ctx.stroke();
      drawLabelText(ctx, String(st.rank), rcx, rcy + 0.8, { font: `700 13px ${LBL_FONT}`, color: contrastOn(st.colorCss), stroke: "none", align: "center", baseline: "middle" });
      drawLabelText(ctx, name, rcx + rankD / 2 + gap, rcy + 1, { font, color: "#ffffff", stroke: "rgba(0,0,0,0.8)", strokeWidth: 3, align: "left", baseline: "middle" });
    };

    if (leader) drawCarLabel(leader);

    // ---- 3) nhãn vật phẩm chiến đấu (rocket / laser / ufo / emp)
    for (const pr of projectiles.values()) {
      if (!pr.group.visible) continue;
      const anchor = project(pr.anchor.x, pr.anchor.y, pr.anchor.z);
      if (!anchor.ok) continue;
      const meta = PROJ_META[pr.kind];
      const font = `700 16px ${LBL_FONT}`;
      ctx.font = font;
      const tw = Math.ceil(ctx.measureText(meta.label).width);
      const h = 26;
      const padL = 8;
      const padR = 11;
      const dot = 10;
      const gap = 6;
      const w = padL + dot + gap + tw + padR;
      const r = pickRect(anchor.x, anchor.y, w, h, false, occupied, maxY);
      occupied.push(r);
      drawAnchorDot(ctx, r, anchor.x, anchor.y, meta.accent);

      roundedRectPath(ctx, r.x - 1.3, r.y - 1.3, w + 2.6, h + 2.6, 14.3);
      ctx.fillStyle = "rgba(4,8,18,0.55)";
      ctx.fill();
      roundedRectPath(ctx, r.x, r.y, w, h, 13);
      ctx.fillStyle = "rgba(8,13,26,0.92)";
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = meta.accent;
      roundedRectPath(ctx, r.x + 1.1, r.y + 1.1, w - 2.2, h - 2.2, 12);
      ctx.stroke();
      const dx = r.x + padL + dot / 2;
      const dy = r.y + h / 2;
      ctx.beginPath();
      ctx.arc(dx, dy, 5.6, 0, Math.PI * 2);
      ctx.fillStyle = meta.accent;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.stroke();
      drawLabelText(ctx, meta.label, dx + dot / 2 + gap, dy + 0.8, { font, color: "#ffffff", stroke: "rgba(0,0,0,0.7)", strokeWidth: 2.6, align: "left", baseline: "middle" });
    }

    // ---- 4) các xe còn lại
    for (const st of cars) {
      if (leader && st.id === leader.id) continue;
      drawCarLabel(st);
    }

    // ---- 5) vẽ toast rớt hạng
    for (const t of toastItems) {
      const r = t.r;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t.alpha));
      roundedRectPath(ctx, r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 3, 19.5);
      ctx.fillStyle = "rgba(20,4,6,0.55)";
      ctx.fill();
      roundedRectPath(ctx, r.x, r.y, r.w, r.h, 18);
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      g.addColorStop(0, "#f87171");
      g.addColorStop(1, "#dc2626");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      roundedRectPath(ctx, r.x + 1.4, r.y + 1.4, r.w - 2.8, r.h - 2.8, 16.6);
      ctx.stroke();
      drawLabelText(ctx, t.text, r.x + r.w / 2, r.y + r.h / 2 + 1, { font: `700 19px ${BODY_FONT}`, color: "#ffffff", stroke: "rgba(80,6,6,0.8)", strokeWidth: 3, align: "center", baseline: "middle" });
      ctx.restore();
    }
  };

  // ============================================================ UPDATE (mỗi khung hình)
  const update = (raw: TikplaySnapshot, nowMs: number, dtSec: number): void => {
    if (disposed || raw.game !== "blox-racers") return;
    const snap = raw as BloxRacersSnapshot;
    const dt = Math.min(0.1, Math.max(0, dtSec));
    simTime += dt;

    if (!assetsReady || carPools.length === 0) {
      pendingSnap = snap;
      pendingNow = nowMs;
      labelLayer.begin();
      stage.render();
      return;
    }

    if (snap !== lastSnap) {
      lastSnap = snap;
      if (snap.round.number !== lastRoundNumber) {
        lastRoundNumber = snap.round.number;
        rankDrops.length = 0;
      }
      const ti = trackIndexFromSnap(snap);
      if (ti !== builtTrackIndex) buildTrack(ti);
      syncCars(snap, nowMs);
      syncProjectiles(snap);
    }
    const trackIndex = builtTrackIndex < 0 ? trackIndexFromSnap(snap) : builtTrackIndex;

    // ---- tiến độ + vị trí xe
    const eProg = 1 - Math.exp(-dt * 4.2);
    for (const st of carStates.values()) {
      const diff = st.target - st.progress;
      st.progress += diff * eProg;
      if (Math.abs(st.target - st.progress) < 0.00004) st.progress = st.target;
      const p = ptAt(trackIndex, clamp01(st.progress));
      st.tx = p.tx;
      st.tz = p.tz;
      const targetYaw = Math.atan2(-p.tx, -p.tz);
      let dy = targetYaw - st.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      st.yaw += dy * (1 - Math.exp(-dt * 6));
      const wobble = st.stunned ? 0 : Math.sin(simTime * 1.6 + st.seed) * 0.2;
      const lane = st.lane + wobble;
      st.x = p.x + p.nx * lane;
      st.z = p.z + p.nz * lane;
    }

    const cars = Array.from(carStates.values()).sort((a, b) => a.rank - b.rank);
    const leader = cars[0] ?? null;

    // ---- camera bám người dẫn đầu, tự lùi theo độ trải của đoàn đua
    if (leader) {
      let spread = 0;
      for (const c of cars) spread = Math.max(spread, (leader.progress - c.progress) * 150);
      const pull = Math.min(44, Math.max(0, spread - 10));
      const wantD = 40 + pull * 0.3 + (leader.turbo ? 2.5 : 0);
      const wantH = 14 + pull * 0.085 + (leader.turbo ? 0.4 : 0);
      const wantLA = 5 + pull * 0.09;
      const wantFov = 44.5 + pull * 0.045 + (leader.turbo ? 2.5 : 0);
      const lx = leader.x;
      const lz = leader.z;
      const tx = leader.tx;
      const tz = leader.tz;
      tmpV.set(lx - tx * wantD - tz * 4.2, wantH, lz - tz * wantD + tx * 4.2);
      tmpV2.set(lx + tx * wantLA, 2.1, lz + tz * wantLA);
      if (!camInit) {
        camInit = true;
        camPos.copy(tmpV);
        camLook.copy(tmpV2);
        camera.fov = wantFov;
      } else {
        camPos.lerp(tmpV, 1 - Math.exp(-dt * 3.4));
        camLook.lerp(tmpV2, 1 - Math.exp(-dt * 4.6));
        camera.fov = lerp(camera.fov, wantFov, 1 - Math.exp(-dt * 3));
      }
      let sx = 0;
      let sy = 0;
      if (nowMs < shakeUntil) {
        const k = Math.max(0, (shakeUntil - nowMs) / 300);
        sx = (Math.random() - 0.5) * shakeMag * k;
        sy = (Math.random() - 0.5) * shakeMag * k;
      }
      camera.position.set(camPos.x + sx, camPos.y + Math.abs(sy) * 0.5, camPos.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(camLook.x + sx * 0.4, camLook.y, camLook.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);

      // đèn + trời bám theo camera / người dẫn đầu
      lighting.target.position.set(lx, 0, lz);
      lighting.sun.position.set(lx + 26, 44, lz + 20);
      skyRig.position.set(camera.position.x, 0, camera.position.z);
      const sunX = tx * 330 - tz * 112;
      const sunZ = tz * 330 + tx * 112;
      sunDisc.position.set(sunX, 50, sunZ);
      sunDisc.lookAt(camera.position.x, 24, camera.position.z);
      sunHalo.position.copy(sunDisc.position);
      sunHalo.lookAt(camera.position.x, 24, camera.position.z);
    } else {
      camera.updateMatrixWorld(true);
    }

    // ---- cập nhật mesh xe + phụ kiện (instanced)
    for (const pool of carPools) pool.used = 0;
    let glowN = 0;
    let flameN = 0;
    let shieldN = 0;
    let wingN = 0;
    let starN = 0;

    for (const st of cars) {
      const pool = carPools[st.poolIdx] ?? carPools[0];
      if (!pool || pool.used >= MAX_CARS) continue;
      const idx = pool.used++;
      const s = (1 + st.giant * 0.34) * (st.turbo ? 1.05 : 1);
      st.instScale = s;
      const floatY = st.jetpack ? 0.62 + Math.sin(simTime * 3.6 + st.seed) * 0.18 : 0;
      const bounce = st.turbo ? Math.sin(simTime * 22 + st.seed) * 0.035 : Math.sin(simTime * 5.2 + st.seed) * 0.02;
      const baseY = floatY + bounce;
      const roll = st.stunned ? Math.sin(simTime * 16 + st.seed) * 0.12 : st.turbo ? Math.sin(simTime * 9 + st.seed) * 0.025 : 0;
      const pitch = st.turbo ? -0.03 : 0;
      const yawStun = st.stunned ? Math.sin(simTime * 12 + st.seed) * 0.16 : 0;

      xform.position.set(st.x, baseY, st.z);
      xform.rotation.order = "YXZ";
      xform.rotation.set(pitch, st.yaw + yawStun, roll);
      xform.scale.setScalar(s);
      xform.updateMatrix();
      pool.mesh.setMatrixAt(idx, xform.matrix);
      st.topY = baseY + pool.height * s;

      // quầng sáng dưới gầm (màu người chơi)
      if (glowN < 24) {
        xform.position.set(st.x, 0.085, st.z);
        xform.rotation.set(0, st.yaw, 0);
        xform.quaternion.multiply(qFlat);
        const gr = (1 + st.giant * 0.32) * (leader && st.id === leader.id ? 1.14 : 1);
        xform.scale.set(2.05 * gr, 2.55 * gr, 1);
        xform.updateMatrix();
        underglowMesh.setMatrixAt(glowN, xform.matrix);
        tmpColor.copy(st.color).lerp(WHITE, 0.22);
        underglowMesh.setColorAt(glowN, tmpColor);
        glowN++;
      }

      // lửa tua-bin (turbo) / động cơ phản lực (jetpack)
      if (st.turbo) {
        const flick = 0.86 + Math.sin(simTime * 44 + st.seed) * 0.24;
        xform.position.set(st.x, baseY + 0.34, st.z);
        xform.rotation.set(0, st.yaw, 0);
        xform.scale.set(1.0 * s, 1.0 * s, flick * 1.95 * s);
        xform.updateMatrix();
        if (flameN < 36) {
          flamesMesh.setMatrixAt(flameN, xform.matrix);
          tmpColor.set(0xfb923c);
          flamesMesh.setColorAt(flameN, tmpColor);
          flameN++;
        }
        xform.rotation.set(0, st.yaw, 0);
        xform.scale.set(1.0 * s, 1.0 * s, (2.1 - flick) * 1.15 * s);
        xform.updateMatrix();
        if (flameN < 36) {
          flamesMesh.setMatrixAt(flameN, xform.matrix);
          tmpColor.set(0xfde047);
          flamesMesh.setColorAt(flameN, tmpColor);
          flameN++;
        }
      }
      if (st.jetpack) {
        const flick = 0.86 + Math.sin(simTime * 38 + st.seed + 1) * 0.22;
        xform.position.set(st.x, baseY + 0.16, st.z);
        xform.rotation.set(Math.PI / 2, st.yaw, 0);
        xform.scale.set(1.05 * s, 1.05 * s, flick * 1.55 * s);
        xform.updateMatrix();
        if (flameN < 36) {
          flamesMesh.setMatrixAt(flameN, xform.matrix);
          tmpColor.set(0x38bdf8);
          flamesMesh.setColorAt(flameN, tmpColor);
          flameN++;
        }
        xform.rotation.set(Math.PI / 2, st.yaw, 0);
        xform.scale.set(0.68 * s, 0.68 * s, (2.1 - flick) * 0.95 * s);
        xform.updateMatrix();
        if (flameN < 36) {
          flamesMesh.setMatrixAt(flameN, xform.matrix);
          tmpColor.set(0xbae6fd);
          flamesMesh.setColorAt(flameN, tmpColor);
          flameN++;
        }
      }

      // khiên năng lượng
      if (st.shield && shieldN < 16) {
        const sf = 1 + st.giant * 0.24;
        const wob = 1 + Math.sin(simTime * 5 + st.seed) * 0.025;
        xform.position.set(st.x, baseY + 0.8 * s, st.z);
        xform.rotation.set(0, simTime * 0.7 + st.seed, 0);
        xform.scale.set(2.1 * sf * wob, 1.6 * sf * wob, 2.32 * sf * wob);
        xform.updateMatrix();
        shieldMesh.setMatrixAt(shieldN, xform.matrix);
        xform.rotation.set(simTime * 0.4 + st.seed, simTime * 0.95, 0);
        xform.scale.set(2.06 * sf, 2.0 * sf, 2.08 * sf);
        xform.updateMatrix();
        shieldWireMesh.setMatrixAt(shieldN, xform.matrix);
        shieldN++;
      }

      // cánh lửa phượng hoàng
      if (st.phoenix && wingN < 12) {
        const flap = Math.sin(simTime * 7 + st.seed) * 0.22;
        const ws = 1.26 * s;
        xform.position.set(st.x, baseY + 0.74 * s, st.z);
        xform.rotation.set(0, st.yaw, 0.12 + flap);
        xform.scale.set(ws, ws, ws);
        xform.updateMatrix();
        wingRMesh.setMatrixAt(wingN, xform.matrix);
        xform.rotation.set(0, st.yaw, -0.12 - flap);
        xform.scale.set(-ws, ws, ws);
        xform.updateMatrix();
        wingLMesh.setMatrixAt(wingN, xform.matrix);
        wingN++;
      }

      // ngôi sao choáng (stunned)
      if (st.stunned) {
        for (let k = 0; k < 3 && starN < 36; k++) {
          const a = simTime * 4.4 + st.seed + (k * Math.PI * 2) / 3;
          const rr = 0.95 * s;
          xform.position.set(st.x + Math.cos(a) * rr, st.topY + 0.42 + Math.sin(simTime * 6 + k) * 0.12, st.z + Math.sin(a) * rr);
          xform.rotation.set(0, a * 2, 0);
          xform.scale.setScalar(1.25 + Math.sin(a) * 0.15);
          xform.updateMatrix();
          starsMesh.setMatrixAt(starN, xform.matrix);
          starN++;
        }
      }
    }

    for (const pool of carPools) {
      pool.mesh.count = pool.used;
      pool.mesh.visible = pool.used > 0;
      if (pool.used > 0) pool.mesh.instanceMatrix.needsUpdate = true;
    }
    const setInst = (mesh: THREE.InstancedMesh, n: number, colored: boolean): void => {
      mesh.count = n;
      mesh.visible = n > 0;
      if (n > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        if (colored && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    };
    setInst(underglowMesh, glowN, true);
    setInst(flamesMesh, flameN, true);
    setInst(shieldMesh, shieldN, false);
    setInst(shieldWireMesh, shieldN, false);
    setInst(wingRMesh, wingN, false);
    setInst(wingLMesh, wingN, false);
    setInst(starsMesh, starN, false);

    // vương miện người dẫn đầu
    if (leader) {
      crownGroup.visible = true;
      crownGroup.position.set(leader.x, leader.topY + 0.5 + Math.sin(simTime * 3.1) * 0.08, leader.z);
      crownGroup.rotation.y = simTime * 1.7;
      crownGroup.scale.setScalar((0.95 + Math.sin(simTime * 3.1 + 0.8) * 0.04) * (1 + leader.giant * 0.2) * (leader.turbo ? 1.08 : 1));
    } else {
      crownGroup.visible = false;
    }

    // vật phẩm trên đường + mây trôi
    animateItems(boxSpots, itemMeshes.box, 0.47, 0.1, 1.4);
    animateItems(goldSpots, itemMeshes.gold, 0.45, 0.07, 3.2);
    animateItems(bronzeSpots, itemMeshes.bronze, 0.45, 0.07, 3.0);
    cloudMesh.position.x = Math.sin(simTime * 0.05) * 9;
    cloudMesh.position.y = Math.sin(simTime * 0.21) * 0.6;

    // ---- hạt: bụi sa mạc + khói xe + hiệu ứng đạn
    const dustN = bumpAcc("dust", dt, 0.06);
    const cfx = leader ? leader.tx : 1;
    const cfz = leader ? leader.tz : 0;
    for (let k = 0; k < dustN; k++) {
      particles.emit({
        x: camera.position.x + (Math.random() - 0.5) * 48 - cfx * 6,
        y: 0.4 + Math.random() * 5.5,
        z: camera.position.z + (Math.random() - 0.5) * 48 - cfz * 6,
        vx: 2.4 + Math.random() * 1.8,
        vy: 0.15 + Math.random() * 0.35,
        vz: 0.9 + Math.random() * 1.2,
        life: 2.2,
        size: 0.16,
        endSize: 0.05,
        alpha: 0.55,
        color: 0xfff3dc,
        endColor: 0xffe2b8,
        soft: true,
        drag: 0.05,
      });
    }
    for (const st of cars) {
      if (st.turbo) {
        const n = bumpAcc(`turbo-${st.id}`, dt, 0.045);
        for (let k = 0; k < n; k++) {
          particles.emit({
            x: st.x - st.tx * 1.3 + (Math.random() - 0.5) * 0.5,
            y: 0.35 + Math.random() * 0.2,
            z: st.z - st.tz * 1.3 + (Math.random() - 0.5) * 0.5,
            vx: -st.tx * 3.2 + (Math.random() - 0.5),
            vy: 0.6 + Math.random() * 0.6,
            vz: -st.tz * 3.2 + (Math.random() - 0.5),
            life: 0.38,
            size: 0.55,
            endSize: 0.1,
            color: 0xffc857,
            endColor: 0xfb923c,
            drag: 1.0,
          });
        }
      }
      if (st.jetpack) {
        const n = bumpAcc(`jet-${st.id}`, dt, 0.04);
        for (let k = 0; k < n; k++) {
          particles.emit({
            x: st.x + (Math.random() - 0.5) * 0.7,
            y: 0.5 + Math.random() * 0.2,
            z: st.z + (Math.random() - 0.5) * 0.7,
            vx: (Math.random() - 0.5) * 1.4,
            vy: -2.6 - Math.random() * 1.5,
            vz: (Math.random() - 0.5) * 1.4,
            life: 0.36,
            size: 0.6,
            endSize: 0.14,
            color: 0x93c5fd,
            endColor: 0x38bdf8,
            drag: 0.8,
          });
        }
      }
      if (st.shield) {
        const n = bumpAcc(`sh-${st.id}`, dt, 0.11);
        for (let k = 0; k < n; k++) {
          const a = Math.random() * 6.2832;
          const rr = 1.95 * (1 + st.giant * 0.2);
          particles.emit({
            x: st.x + Math.cos(a) * rr,
            y: 0.3 + Math.random() * 1.6,
            z: st.z + Math.sin(a) * rr,
            vx: Math.cos(a) * 0.4,
            vy: 0.8,
            vz: Math.sin(a) * 0.4,
            life: 0.55,
            size: 0.38,
            endSize: 0.08,
            color: 0x7dd3fc,
            endColor: 0xe0f2fe,
            drag: 0.6,
          });
        }
      }
      if (st.stunned) {
        const n = bumpAcc(`stun-${st.id}`, dt, 0.09);
        for (let k = 0; k < n; k++) {
          const a = Math.random() * 6.2832;
          particles.emit({
            x: st.x + Math.cos(a) * 0.9,
            y: st.topY + 0.42,
            z: st.z + Math.sin(a) * 0.9,
            vx: 0.4,
            vy: 0.5,
            vz: 0.4,
            life: 0.4,
            size: 0.34,
            endSize: 0.06,
            color: 0xfde047,
            endColor: 0xfacc15,
            drag: 0.5,
          });
        }
      }
    }

    animateProjectiles(nowMs, dt, trackIndex);
    particles.update(dt, camera, stage.getBufferHeight());

    // ---- nhãn 2D
    const ctx = labelLayer.begin();
    if (ctx) {
      const k = labelLayer.width / 1920;
      if (k > 0) {
        ctx.save();
        ctx.scale(k, k);
        drawLabels(ctx, nowMs, cars, leader, labelLayer.height / k);
        ctx.restore();
      }
    }
    stage.render();
  };

  // ============================================================ DISPOSE
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    buildToken++;
    for (const pr of projectiles.values()) {
      scene.remove(pr.group);
      disposeObject3D(pr.group);
    }
    projectiles.clear();
    fxAcc.clear();
    clearGroup(trackGroup);
    trackGroup.removeFromParent();
    for (const pool of carPools) {
      pool.mesh.removeFromParent();
      pool.mesh.dispose();
    }
    carPools.length = 0;
    for (const mesh of ownedInstanced) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    ownedInstanced.length = 0;
    for (const g of ownedGeoms) g.dispose();
    ownedGeoms.length = 0;
    skyRig.removeFromParent();
    skyRig.clear();
    ground.removeFromParent();
    crownGroup.removeFromParent();
    crownGroup.clear();
    for (const m of persistentMats) disposeMaterial(m);
    persistentMats.clear();
    for (const t of ownedTex) t.dispose();
    ownedTex.length = 0;
    scene.remove(particles.group);
    particles.dispose();
    lighting.dispose();
    labelLayer.dispose();
    void clearAssetCache();
  };

  void loadAssets();

  return {
    update,
    dispose,
    getParticleCount: () => particles.liveCount,
  };
};

const WHITE = new THREE.Color(0xffffff);
