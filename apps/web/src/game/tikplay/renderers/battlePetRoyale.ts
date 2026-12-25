import { PET_ELEMENT_COLOR, PET_RARITY_COLOR, PET_SPECIES_BY_ID } from "@vlg/shared";
import type {
  BattlePetRoyaleSnapshot,
  PetBattlePetView,
  PetElement,
} from "@vlg/shared";
import { SAFE_INSETS } from "../hud/theme";
import {
  WORLD_H,
  WORLD_W,
  clamp,
  easeOutBack,
  easeOutCubic,
  hexToRgba,
  lerp,
  roundedRect,
  sparkle,
  type Ctx,
} from "./draw";
import type { Renderer } from "./tankClash";

// ---------------------------------------------------------------------------
// Khung an toàn suy ra từ SAFE_INSETS (design 1920×1080) sang world 1280×720.
// ---------------------------------------------------------------------------
const K_WORLD = WORLD_W / 1920;
const INS = SAFE_INSETS["battle-pet-royale"];
const SAFE = {
  left: INS.left * K_WORLD,
  right: (1920 - INS.right) * K_WORLD,
  top: INS.top * K_WORLD,
  bottom: (1080 - INS.bottom) * K_WORLD,
} as const;

const TAU = Math.PI * 2;
const ARENA_CX = 640;
const ARENA_CY = 404;
const ARENA_RX = 432;
const ARENA_RY = 248;
const HORIZON = 250;

const FONT_BODY = `"Be Vietnam Pro", "Segoe UI", system-ui, sans-serif`;
const FONT_DISPLAY = `Oswald, "Be Vietnam Pro", "Segoe UI", sans-serif`;

// ---------------------------------------------------------------------------
// SPRITE PACK (MEKAI JSON + PNG sheet theo hệ / tiến hoá)
// ---------------------------------------------------------------------------
interface SpriteAnimDef {
  frames: number;
  durations_ms: number[];
}
interface SpriteStageDef {
  [anim: string]: SpriteAnimDef;
}
interface SpriteJson {
  canvas: [number, number];
  sprite_canvas: [number, number];
  stages: Record<string, SpriteStageDef>;
}
interface SpriteBounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
interface LoadedAnim {
  img: HTMLImageElement;
  fw: number;
  fh: number;
  frames: number;
  durations: number[];
  total: number;
  bounds: SpriteBounds;
}
interface SpritePack {
  json: SpriteJson | null;
  anims: Map<string, LoadedAnim>;
  /** Hợp bounding box các animation "thân" (idle/move/hurt/faint) theo stage — dùng làm dấu chân ổn định. */
  bodyBounds: Array<SpriteBounds | undefined>;
}

const SPECIES_VISUAL: Record<PetElement, { folder: string; base: string }> = {
  fire: { folder: "pet/Fire/Ember_Puff", base: "ember_puff" },
  water: { folder: "pet/Water/Gel_Slime", base: "gel_slime" },
  nature: { folder: "pet/Grass/Leaf_Kid", base: "leaf_kid" },
  shadow: { folder: "pet/Shadow/Gloom_Bun", base: "gloom_bun" },
  earth: { folder: "pet/Frost/Snow_Puff", base: "snow_puff" },
  light: { folder: "pet/Fire/Ember_Puff", base: "ember_puff" },
};
const ELEMENTS: PetElement[] = ["fire", "water", "nature", "earth", "light", "shadow"];
const ANIM_NAMES = ["idle", "move", "attack", "special", "hurt", "faint", "victory"] as const;
/** Animation thân đứng yên — bỏ attack/special/victory để dấu chân không bị phình bởi hiệu ứng vung chiêu. */
const BODY_ANIMS = new Set<string>(["idle", "move", "hurt", "faint"]);

const assetBase = (): string => {
  const env = (import.meta as unknown as { env?: { BASE_URL?: string } }).env;
  const base = env?.BASE_URL || "/";
  return `${base.endsWith("/") ? base : `${base}/`}assets/tikplay/`;
};

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`pet sprite failed: ${src}`));
    img.src = src;
  });

const loadJson = async <T,>(src: string): Promise<T | null> => {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
};

/** Đo bounding box pixel thật của sheet để canh nhãn / bóng / vùng va chạm sát nhân vật. */
const measureBounds = (img: HTMLImageElement, fw: number, fh: number, frames: number): SpriteBounds => {
  const fallback: SpriteBounds = { x0: 6, x1: fw - 7, y0: 12, y1: fh - 2 };
  try {
    const c = document.createElement("canvas");
    c.width = Math.max(1, img.width);
    c.height = Math.max(1, img.height);
    const cx = c.getContext("2d", { willReadFrequently: true });
    if (!cx) return fallback;
    cx.imageSmoothingEnabled = false;
    cx.drawImage(img, 0, 0);
    const data = cx.getImageData(0, 0, c.width, c.height).data;
    let x0 = fw;
    let x1 = -1;
    let y0 = fh;
    let y1 = -1;
    const w = c.width;
    for (let y = 0; y < Math.min(fh, c.height); y++) {
      const row = y * w * 4;
      for (let x = 0; x < Math.min(fw * frames, w); x++) {
        if (data[row + x * 4 + 3]! > 24) {
          const fx = x % fw;
          if (fx < x0) x0 = fx;
          if (fx > x1) x1 = fx;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < x0 || y1 < y0) return fallback;
    return { x0, x1, y0, y1 };
  } catch {
    return fallback;
  }
};

const packCache = new Map<PetElement, SpritePack>();
const packLoading = new Map<PetElement, Promise<SpritePack>>();

const getPack = (element: PetElement): SpritePack | null => packCache.get(element) ?? null;

const ensurePack = (element: PetElement): Promise<SpritePack> => {
  const cached = packCache.get(element);
  if (cached) return Promise.resolve(cached);
  const inflight = packLoading.get(element);
  if (inflight) return inflight;
  const p = (async (): Promise<SpritePack> => {
    const vis = SPECIES_VISUAL[element];
    const root = `${assetBase()}${vis.folder}`;
    const json = await loadJson<SpriteJson>(`${root}/${vis.base}.json`);
    const pack: SpritePack = { json, anims: new Map(), bodyBounds: [] };
    const loads: Array<Promise<void>> = [];
    for (let stage = 1; stage <= 3; stage++) {
      const stageKey = `${vis.base}_${stage}`;
      for (const anim of ANIM_NAMES) {
        const url = `${root}/${stageKey}/${stageKey}_${anim}.png`;
        loads.push(
          loadImage(url)
            .then((img) => {
              const def = json?.stages?.[stageKey]?.[anim];
              const fw = json?.canvas?.[0] ?? 52;
              const fh = json?.canvas?.[1] ?? 60;
              const frames = Math.max(1, def?.frames ?? Math.floor(img.width / fw));
              const durations = def?.durations_ms ?? Array.from({ length: frames }, () => 100);
              const total = durations.reduce((a, b) => a + b, 0) || frames * 100;
              pack.anims.set(`${stage}:${anim}`, {
                img,
                fw,
                fh,
                frames,
                durations,
                total,
                bounds: measureBounds(img, fw, fh, frames),
              });
            })
            .catch(() => undefined),
        );
      }
    }
    await Promise.all(loads);
    for (let stage = 1; stage <= 3; stage++) {
      let body: SpriteBounds | undefined;
      let all: SpriteBounds | undefined;
      for (const anim of ANIM_NAMES) {
        const loaded = pack.anims.get(`${stage}:${anim}`);
        if (!loaded) continue;
        const b = loaded.bounds;
        const merge = (u: SpriteBounds | undefined): SpriteBounds =>
          u
            ? {
                x0: Math.min(u.x0, b.x0),
                x1: Math.max(u.x1, b.x1),
                y0: Math.min(u.y0, b.y0),
                y1: Math.max(u.y1, b.y1),
              }
            : { ...b };
        all = merge(all);
        if (BODY_ANIMS.has(anim)) body = merge(body);
      }
      pack.bodyBounds[stage] = body ?? all;
    }
    packCache.set(element, pack);
    return pack;
  })();
  packLoading.set(element, p);
  return p;
};

const stageForLevel = (level: number): number => (level >= 20 ? 3 : level >= 10 ? 2 : 1);
/** Tỉ lệ pixel nguyên để pixel-art sắc nét; stage nhỏ phóng bù cho dễ đọc. */
const spriteScaleFor = (pet: PetBattlePetView): number => {
  const stage = stageForLevel(pet.level);
  if (pet.isBoss) return 5;
  return stage >= 3 ? 4 : 5;
};

const pickAnimFrame = (anim: LoadedAnim, localMs: number): { frame: number; bounds: SpriteBounds; local: number } => {
  const total = Math.max(1, anim.total);
  const local = ((localMs % total) + total) % total;
  let acc = 0;
  let frame = anim.frames - 1;
  for (let i = 0; i < anim.frames; i++) {
    acc += anim.durations[i] ?? 100;
    if (local < acc) {
      frame = i;
      break;
    }
  }
  return { frame, bounds: anim.bounds, local };
};

/** Vẽ 1 frame pixel-art; gốc toạ độ là chân nhân vật (groundX, groundY). */
const drawSprite = (
  ctx: Ctx,
  anim: LoadedAnim,
  localMs: number,
  groundX: number,
  groundY: number,
  scale: number,
  flip: boolean,
  alpha: number,
): { topY: number; bottomY: number; width: number } => {
  const { frame, bounds } = pickAnimFrame(anim, localMs);
  const fw = anim.fw;
  const fh = anim.fh;
  const dw = fw * scale;
  const dh = fh * scale;
  const baseY = Math.round(groundY - 59 * scale);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(groundX), baseY);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(anim.img, frame * fw, 0, fw, fh, -dw / 2, 0, dw, dh);
  ctx.restore();
  const topY = groundY - (59 - bounds.y0) * scale;
  const bottomY = groundY - (59 - bounds.y1) * scale;
  const width = (bounds.x1 - bounds.x0 + 1) * scale;
  return { topY, bottomY, width };
};

// ---------------------------------------------------------------------------
// BACKGROUND: sa mạc nắng cam, đấu trường cát sáng, prop pixel cách điệu
// ---------------------------------------------------------------------------
const makeRng = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

const ellipsePath = (ctx: Ctx, cx: number, cy: number, rx: number, ry: number): void => {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.closePath();
};

const paintArena = (): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rnd = makeRng(20261221);
  ctx.imageSmoothingEnabled = false;

  // ---- trời nắng chuyển sắc cam vàng
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 26);
  sky.addColorStop(0, "#ffd98a");
  sky.addColorStop(0.42, "#ffbd63");
  sky.addColorStop(0.78, "#ff9d4b");
  sky.addColorStop(1, "#ff8538");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, HORIZON + 26);

  // ---- mây pixel mềm
  const cloud = (x: number, y: number, s: number, a: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.globalAlpha = a;
    ctx.fillStyle = "#fff0d2";
    roundedRect(ctx, -66, -12, 132, 26, 13);
    ctx.fill();
    roundedRect(ctx, -42, -29, 54, 36, 16);
    ctx.fill();
    roundedRect(ctx, -6, -42, 48, 46, 18);
    ctx.fill();
    roundedRect(ctx, 24, -23, 48, 36, 15);
    ctx.fill();
    ctx.fillStyle = "rgba(255,190,120,0.55)";
    roundedRect(ctx, -60, 5, 118, 9, 4.5);
    ctx.fill();
    ctx.restore();
  };
  cloud(236, 92, 1.02, 0.86);
  cloud(566, 118, 0.7, 0.68);
  cloud(1046, 74, 0.98, 0.9);
  cloud(1194, 156, 0.8, 0.7);
  cloud(72, 154, 0.86, 0.76);

  // ---- mặt trời + quầng sáng
  const sx = 930;
  const sy = 166;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 300);
  glow.addColorStop(0, "rgba(255,250,224,0.96)");
  glow.addColorStop(0.28, "rgba(255,222,136,0.62)");
  glow.addColorStop(0.62, "rgba(255,183,92,0.22)");
  glow.addColorStop(1, "rgba(255,170,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 310, sy - 310, 620, 620);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = "rgba(255,238,176,0.18)";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.18;
    const spread = i % 2 === 0 ? 0.075 : 0.045;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - spread) * 64, Math.sin(a - spread) * 64);
    ctx.lineTo(Math.cos(a) * (i % 2 === 0 ? 142 : 108), Math.sin(a) * (i % 2 === 0 ? 142 : 108));
    ctx.lineTo(Math.cos(a + spread) * 64, Math.sin(a + spread) * 64);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const disc = ctx.createRadialGradient(sx - 14, sy - 16, 4, sx, sy, 58);
  disc.addColorStop(0, "#fffdf2");
  disc.addColorStop(0.55, "#ffe9a0");
  disc.addColorStop(1, "#ffc05a");
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(sx, sy, 56, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,250,220,0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, 63, 0, TAU);
  ctx.stroke();

  // ---- chim xa
  ctx.strokeStyle = "rgba(150,70,25,0.5)";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (const [bx, by, bs] of [
    [786, 122, 1],
    [818, 138, 0.8],
    [750, 148, 0.7],
    [1082, 118, 0.85],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.moveTo(bx - 9 * bs, by - 3 * bs);
    ctx.quadraticCurveTo(bx - 4 * bs, by - 7 * bs, bx, by);
    ctx.quadraticCurveTo(bx + 4 * bs, by - 7 * bs, bx + 9 * bs, by - 3 * bs);
    ctx.stroke();
  }

  // ---- mesa xa (trái/phải) có strata
  const farMesa = (pts: Array<[number, number]>, fill: string, hi: string, strata: number[]): void => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0]![0], HORIZON + 18);
    for (const [px, py] of pts) ctx.lineTo(px, py);
    ctx.lineTo(pts[pts.length - 1]![0], HORIZON + 18);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = "rgba(130,52,20,0.24)";
    ctx.lineWidth = 3;
    for (const yy of strata) {
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(400, yy + 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(880, yy + 4);
      ctx.lineTo(1280, yy - 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.strokeStyle = hi;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  };
  farMesa(
    [
      [0, 148],
      [48, 146],
      [78, 164],
      [86, 206],
      [112, 228],
      [150, 230],
      [174, 212],
      [238, 244],
      [320, 252],
    ],
    "#e78342",
    "rgba(255,196,124,0.72)",
    [168, 196, 224],
  );
  farMesa(
    [
      [1280, 112],
      [1224, 114],
      [1194, 134],
      [1184, 186],
      [1162, 206],
      [1118, 206],
      [1092, 196],
      [1046, 230],
      [984, 246],
      [930, 252],
    ],
    "#e37c3d",
    "rgba(255,190,116,0.7)",
    [142, 172, 202],
  );

  // ---- mesa gần / đồi đá
  farMesa(
    [
      [0, 204],
      [40, 196],
      [90, 220],
      [128, 252],
      [196, 276],
      [260, 290],
    ],
    "#ca652f",
    "rgba(255,176,104,0.55)",
    [232, 262],
  );
  farMesa(
    [
      [1280, 188],
      [1238, 180],
      [1196, 204],
      [1150, 244],
      [1084, 270],
      [1010, 290],
    ],
    "#c65f2d",
    "rgba(255,174,100,0.52)",
    [218, 250],
  );

  // ---- nền cát
  const ground = ctx.createLinearGradient(0, HORIZON, 0, WORLD_H);
  ground.addColorStop(0, "#ffc66f");
  ground.addColorStop(0.3, "#fab863");
  ground.addColorStop(0.66, "#f2a64f");
  ground.addColorStop(1, "#e79140");
  ctx.fillStyle = ground;
  ctx.fillRect(0, HORIZON, WORLD_W, WORLD_H - HORIZON);

  // dải sáng chân trời
  const haze = ctx.createLinearGradient(0, 192, 0, 300);
  haze.addColorStop(0, "rgba(255,214,146,0)");
  haze.addColorStop(0.5, "rgba(255,214,146,0.42)");
  haze.addColorStop(1, "rgba(255,206,132,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 192, WORLD_W, 108);

  // ---- đồi cát lượn
  const dune = (cx: number, cy: number, w: number, h: number, color: string, a: number): void => {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy);
    ctx.quadraticCurveTo(cx - w * 0.2, cy - h * 1.45, cx + w * 0.1, cy - h * 0.55);
    ctx.quadraticCurveTo(cx + w * 0.33, cy - h * 0.1, cx + w / 2, cy);
    ctx.lineTo(cx + w / 2, cy + 56);
    ctx.lineTo(cx - w / 2, cy + 56);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  dune(120, 340, 450, 82, "#ffd98f", 0.58);
  dune(1170, 346, 470, 92, "#ffd486", 0.52);
  dune(370, 326, 330, 46, "#e5994d", 0.32);
  dune(940, 322, 350, 48, "#e5994d", 0.28);
  dune(640, 312, 430, 34, "#ffe5ac", 0.36);
  dune(120, 650, 470, 116, "#d9843a", 0.42);
  dune(1160, 668, 480, 128, "#d57f37", 0.44);
  dune(520, 704, 560, 74, "#ce7a34", 0.34);

  // ---- hạt cát / sỏi / vết nứt nhỏ
  for (let i = 0; i < 440; i++) {
    const x = Math.floor(rnd() * WORLD_W);
    const y = HORIZON + 12 + Math.floor(rnd() * (WORLD_H - HORIZON - 12));
    const s = 1 + Math.floor(rnd() * 2.2);
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,238,190,0.34)" : i % 3 === 1 ? "rgba(160,86,34,0.18)" : "rgba(196,116,50,0.16)";
    ctx.fillRect(x, y, s, Math.max(1, s - 1));
  }
  ctx.strokeStyle = "rgba(150,78,30,0.24)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 22; i++) {
    const x = 40 + rnd() * 1200;
    const y = 292 + rnd() * 408;
    const len = 10 + rnd() * 24;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len * 0.45, y + (rnd() - 0.5) * 8);
    ctx.lineTo(x + len, y + (rnd() - 0.5) * 12);
    ctx.stroke();
  }

  // ---- đấu trường cát hình bầu dục
  ctx.fillStyle = "rgba(110,48,16,0.34)";
  ellipsePath(ctx, ARENA_CX + 4, ARENA_CY + 16, ARENA_RX + 8, ARENA_RY + 8);
  ctx.fill();
  ctx.fillStyle = "#7c3212";
  ellipsePath(ctx, ARENA_CX, ARENA_CY + 8, ARENA_RX + 6, ARENA_RY + 4);
  ctx.fill();
  const crust = ctx.createLinearGradient(0, ARENA_CY - ARENA_RY, 0, ARENA_CY + ARENA_RY);
  crust.addColorStop(0, "#d67a33");
  crust.addColorStop(1, "#b85a22");
  ctx.fillStyle = crust;
  ellipsePath(ctx, ARENA_CX, ARENA_CY, ARENA_RX + 2, ARENA_RY);
  ctx.fill();

  // mặt cát sáng bên trong
  ctx.save();
  ctx.translate(ARENA_CX, ARENA_CY - 4);
  ctx.scale(1, (ARENA_RY - 14) / (ARENA_RX - 16));
  const floor = ctx.createRadialGradient(-46, -92, 24, 0, 0, 420);
  floor.addColorStop(0, "#fff4d2");
  floor.addColorStop(0.44, "#ffe5ad");
  floor.addColorStop(0.82, "#f9cd83");
  floor.addColorStop(1, "#f0b769");
  ctx.fillStyle = floor;
  ctx.beginPath();
  ctx.arc(0, 0, ARENA_RX - 16, 0, TAU);
  ctx.fill();
  ctx.restore();

  // viền & vân khắc trên cát
  ctx.save();
  ctx.strokeStyle = "rgba(92,38,12,0.62)";
  ctx.lineWidth = 5;
  ellipsePath(ctx, ARENA_CX, ARENA_CY, ARENA_RX + 2, ARENA_RY);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,214,146,0.6)";
  ctx.lineWidth = 3;
  ellipsePath(ctx, ARENA_CX, ARENA_CY - 2, ARENA_RX - 10, ARENA_RY - 10);
  ctx.stroke();
  ctx.strokeStyle = "rgba(176,100,44,0.2)";
  ctx.lineWidth = 5;
  ellipsePath(ctx, ARENA_CX, ARENA_CY - 4, 318, 174);
  ctx.stroke();
  ctx.strokeStyle = "rgba(176,100,44,0.16)";
  ctx.lineWidth = 4;
  ellipsePath(ctx, ARENA_CX, ARENA_CY - 4, 196, 108);
  ctx.stroke();
  ctx.strokeStyle = "rgba(176,100,44,0.11)";
  ctx.lineWidth = 3;
  ellipsePath(ctx, ARENA_CX, ARENA_CY - 4, 102, 56);
  ctx.stroke();

  // hoạ tiết mặt trời khắc chìm ở giữa sàn
  ctx.save();
  ctx.translate(ARENA_CX, ARENA_CY - 4);
  ctx.scale(1, 0.555);
  ctx.strokeStyle = "rgba(186,112,52,0.13)";
  ctx.lineWidth = 6;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const inner = i % 2 === 0 ? 124 : 142;
    const outer = i % 2 === 0 ? 186 : 168;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.restore();

  // gạch đá quanh viền
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU + 0.03;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p0x = ARENA_CX + c * (ARENA_RX - 4);
    const p0y = ARENA_CY + s * (ARENA_RY - 1);
    const p1x = ARENA_CX + c * (ARENA_RX + 4);
    const p1y = ARENA_CY + s * (ARENA_RY + 3);
    ctx.strokeStyle = i % 2 === 0 ? "rgba(255,220,156,0.52)" : "rgba(94,38,12,0.4)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.lineTo(p1x, p1y);
    ctx.stroke();
  }

  // chấm cát & sỏi nhỏ trong sàn
  for (let i = 0; i < 260; i++) {
    const ux = rnd() * 2 - 1;
    const uy = rnd() * 2 - 1;
    if (ux * ux + uy * uy > 0.96) continue;
    const x = ARENA_CX + ux * 402;
    const y = ARENA_CY - 4 + uy * 222;
    const s = 1 + Math.floor(rnd() * 2);
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,250,225,0.52)" : i % 3 === 1 ? "rgba(182,112,54,0.24)" : "rgba(205,140,74,0.22)";
    ctx.fillRect(Math.round(x), Math.round(y), s, Math.max(1, s - 1));
  }
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU;
    const rr = 0.72 + rnd() * 0.22;
    const x = ARENA_CX + Math.cos(a) * 400 * rr;
    const y = ARENA_CY - 4 + Math.sin(a) * 222 * rr;
    const r = 3 + rnd() * 5;
    ctx.fillStyle = "rgba(160,96,48,0.28)";
    ellipsePath(ctx, x, y, r * 1.35, r * 0.7);
    ctx.fill();
    ctx.fillStyle = "rgba(255,236,190,0.5)";
    ellipsePath(ctx, x - 1, y - 1.2, r * 0.8, r * 0.34);
    ctx.fill();
  }

  // ---- prop: xương rồng / đá / cỏ khô (góc sân, chìm dưới nhãn)
  const rock = (x: number, y: number, s: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = "rgba(80,36,12,0.3)";
    ellipsePath(ctx, 2, 3, 24, 7);
    ctx.fill();
    ctx.fillStyle = "#a55e34";
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-2, -20);
    ctx.lineTo(12, -13);
    ctx.lineTo(20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d08a52";
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(-2, -20);
    ctx.lineTo(12, -13);
    ctx.lineTo(2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,218,160,0.6)";
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(-2, -18);
    ctx.lineTo(5, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  const cactus = (x: number, baseY: number, s: number, flip: number): void => {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(flip * s, s);
    ctx.fillStyle = "rgba(70,30,10,0.32)";
    ellipsePath(ctx, 2, 2, 34, 9);
    ctx.fill();
    const dark = "#235326";
    const mid = "#3f8b37";
    const hi = "#74c458";
    // thân
    ctx.fillStyle = dark;
    roundedRect(ctx, -11, -82, 22, 84, 10);
    ctx.fill();
    ctx.fillStyle = mid;
    roundedRect(ctx, -7.5, -79, 15, 78, 7);
    ctx.fill();
    ctx.fillStyle = hi;
    roundedRect(ctx, -5, -74, 4, 68, 2);
    ctx.fill();
    // nhánh trái
    ctx.fillStyle = dark;
    roundedRect(ctx, -34, -48, 26, 14, 7);
    ctx.fill();
    roundedRect(ctx, -34, -66, 13, 26, 6.5);
    ctx.fill();
    ctx.fillStyle = mid;
    roundedRect(ctx, -32, -46, 23, 10, 5);
    ctx.fill();
    roundedRect(ctx, -31.5, -64, 9.5, 23, 4.5);
    ctx.fill();
    ctx.fillStyle = hi;
    roundedRect(ctx, -29.5, -61, 3, 17, 1.5);
    ctx.fill();
    // nhánh phải
    ctx.fillStyle = dark;
    roundedRect(ctx, 8, -36, 28, 14, 7);
    ctx.fill();
    roundedRect(ctx, 21, -58, 13, 30, 6.5);
    ctx.fill();
    ctx.fillStyle = mid;
    roundedRect(ctx, 9, -34, 25, 10, 5);
    ctx.fill();
    roundedRect(ctx, 23.5, -56, 9.5, 27, 4.5);
    ctx.fill();
    ctx.fillStyle = hi;
    roundedRect(ctx, 25.5, -53, 3, 19, 1.5);
    ctx.fill();
    // gai + hoa
    ctx.strokeStyle = "rgba(190,236,150,0.65)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const yy = -68 + i * 9;
      ctx.beginPath();
      ctx.moveTo(-7, yy);
      ctx.lineTo(-11, yy - 2);
      ctx.moveTo(7, yy + 3);
      ctx.lineTo(11, yy + 1);
      ctx.stroke();
    }
    ctx.fillStyle = "#ff85ad";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 5, -86 + Math.sin(a) * 4, 4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#ffe06b";
    ctx.beginPath();
    ctx.arc(0, -86, 3.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  const grass = (x: number, y: number, s: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = "#a3652b";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (const [dx, dy, cx] of [
      [-10, -20, -16],
      [-2, -27, -4],
      [8, -23, 12],
      [2, -17, 6],
    ] as Array<[number, number, number]>) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(cx * 0.4, dy * 0.6, dx, dy);
      ctx.stroke();
    }
    ctx.restore();
  };

  grass(278, 616, 1.05);
  grass(1002, 618, 1.0);
  grass(846, 646, 0.8);
  grass(452, 646, 0.75);
  grass(316, 214, 0.65);
  rock(286, 630, 1.05);
  rock(996, 634, 0.95);
  rock(952, 222, 0.62);
  rock(286, 196, 0.55);
  rock(678, 660, 0.7);
  cactus(244, 644, 0.96, 1);
  cactus(1034, 642, 0.9, -1);
  cactus(356, 212, 0.5, 1);

  // ---- vignette ấm rất nhẹ
  const vig = ctx.createRadialGradient(ARENA_CX, 350, 360, ARENA_CX, 360, 790);
  vig.addColorStop(0, "rgba(90,36,12,0)");
  vig.addColorStop(0.72, "rgba(90,36,12,0.05)");
  vig.addColorStop(1, "rgba(70,26,8,0.26)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  return canvas;
};

// ---------------------------------------------------------------------------
// FX / RUNTIME TYPES
// ---------------------------------------------------------------------------
interface PetRuntime {
  x: number;
  y: number;
  tx: number;
  ty: number;
  seed: number;
  lastHp: number;
  lastAlive: boolean;
  deadAt: number;
  hurtUntil: number;
  lastSkillEmit: number;
  lastSkillFlash: boolean;
  anim: string;
  animStart: number;
  facing: -1 | 1;
  skillAcc: number;
  shieldAcc: number;
  targetX: number | null;
}

interface Particle {
  kind: "spark" | "dot" | "star" | "puff" | "plus";
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  age: number;
  life: number;
  size: number;
  endSize: number;
  color: string;
  rot: number;
  vr: number;
}

interface RingFx {
  x: number;
  y: number;
  born: number;
  ttl: number;
  color: string;
  r0: number;
  r1: number;
  width: number;
  squash: number;
}

interface FloatFx {
  text: string;
  x: number;
  y: number;
  born: number;
  ttl: number;
  color: string;
  size: number;
  weight: number;
  family: "body" | "display";
  vy: number;
  pill: boolean;
  accent: string;
  big: boolean;
}

const MAX_PARTICLES = 300;
const MAX_FLOATS = 48;

const hash01 = (str: string): number => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
};

interface Foot {
  /** Khoảng nhô sang trái/phải so với tâm chân (world px). */
  left: number;
  right: number;
  /** Khoảng nhô lên trên / xuống dưới so với điểm chân. */
  top: number;
  bottom: number;
  w: number;
  h: number;
  /** Nửa bề rộng lớn hơn — dùng để chặn cả 2 hướng khi lật hình. */
  halfW: number;
}

const DEFAULT_BODY_BOUNDS: SpriteBounds = { x0: 6, x1: 46, y0: 20, y1: 59 };

/** Dấu chân ổn định theo stage (hợp animation thân) — không nhảy khi đổi animation. */
const footFor = (pet: PetBattlePetView, scaleMul = 1): Foot => {
  const stage = stageForLevel(pet.level);
  const scale = spriteScaleFor(pet) * scaleMul;
  const b = getPack(pet.element)?.bodyBounds[stage] ?? DEFAULT_BODY_BOUNDS;
  const left = (26 - b.x0) * scale;
  const right = (b.x1 + 1 - 26) * scale;
  const top = (59 - b.y0) * scale;
  const bottom = Math.max(0, (b.y1 + 1 - 59) * scale);
  return { left, right, top, bottom, w: left + right, h: top + bottom, halfW: Math.max(left, right) };
};

interface FootClamp {
  foot: Foot;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const clampFor = (pet: PetBattlePetView, scaleMul = 1): FootClamp => {
  const foot = footFor(pet, scaleMul);
  return {
    foot,
    minX: SAFE.left + foot.halfW + 2,
    maxX: SAFE.right - foot.halfW - 2,
    minY: SAFE.top + foot.top + 2,
    maxY: SAFE.bottom - foot.bottom - 2,
  };
};

const pickPetAnim = (
  pet: PetBattlePetView,
  rt: PetRuntime,
  winnerId: string | null,
  now: number,
): string => {
  if (!pet.alive) return "faint";
  if (pet.skillFlash) return "special";
  if (now < rt.hurtUntil) return "hurt";
  if (winnerId && winnerId === pet.id) return "victory";
  if (pet.targetId) {
    const phase = ((now + rt.seed * 1700) % 1700) / 1700;
    return phase < 0.36 ? "attack" : "move";
  }
  return "idle";
};

// ---------------------------------------------------------------------------
// RENDERER
// ---------------------------------------------------------------------------
export const createBattlePetRoyaleRenderer = (): Renderer => {
  const background = paintArena();
  for (const el of ELEMENTS) void ensurePack(el);

  const runtimes = new Map<string, PetRuntime>();
  interface PetSlot {
    row: number;
    col: number;
  }
  /** Slot đội hình theo pet id — pet đã vào hàng nào thì giữ nguyên hàng đó, không nhảy chỗ khi mục tiêu đổi. */
  const slots = new Map<string, PetSlot>();
  const particles: Particle[] = [];
  const rings: RingFx[] = [];
  const floats: FloatFx[] = [];

  let fxState = 0x51f15e;
  const rnd = (): number => {
    fxState = (Math.imul(fxState, 1664525) + 1013904223) >>> 0;
    return fxState / 4294967296;
  };
  const rr = (a: number, b: number): number => a + rnd() * (b - a);

  let lastNow = -1;
  let lastWinner: string | null = null;

  // -------------------------------------------------------------- FX spawns
  const pushParticle = (p: Particle): void => {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  };
  const pushRing = (r: RingFx): void => {
    if (rings.length > 24) rings.shift();
    rings.push(r);
  };
  const pushFloat = (f: FloatFx): void => {
    if (floats.length >= MAX_FLOATS) floats.shift();
    floats.push(f);
  };

  const spawnHit = (rt: PetRuntime, pet: PetBattlePetView, dmg: number, topY: number, now: number): void => {
    const color = PET_ELEMENT_COLOR[pet.element] ?? "#fde047";
    const cx = rt.x;
    const cy = rt.y - 46;
    pushRing({ x: cx, y: cy + 26, born: now, ttl: 320, color: "#fff7da", r0: 10, r1: 54, width: 4.5, squash: 0.7 });
    pushRing({ x: cx, y: cy + 26, born: now, ttl: 380, color, r0: 6, r1: 40, width: 3.2, squash: 0.7 });
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rr(-0.25, 0.25);
      const sp = rr(90, 250);
      pushParticle({
        kind: i % 3 === 0 ? "star" : i % 3 === 1 ? "spark" : "dot",
        x: cx + Math.cos(a) * rr(6, 18),
        y: cy + Math.sin(a) * rr(6, 14),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        gravity: 300,
        drag: 2.2,
        age: 0,
        life: rr(0.28, 0.5),
        size: i % 3 === 0 ? rr(5, 8) : rr(3, 5),
        endSize: 1,
        color: i % 2 === 0 ? color : i % 4 === 0 ? "#ffffff" : "#ffe27a",
        rot: rnd() * TAU,
        vr: rr(-9, 9),
      });
    }
    pushFloat({
      text: `-${dmg}`,
      x: clamp(rt.x + rr(-10, 10), SAFE.left + 30, SAFE.right - 30),
      y: topY - 12,
      born: now,
      ttl: 820,
      color: dmg >= 24 ? "#ffb37a" : "#fff1a6",
      size: dmg >= 24 ? 25 : 21,
      weight: 900,
      family: "display",
      vy: -34,
      pill: false,
      accent: color,
      big: false,
    });
  };

  const spawnHeal = (rt: PetRuntime, pet: PetBattlePetView, amount: number, topY: number, now: number): void => {
    const cx = rt.x;
    pushRing({ x: cx, y: rt.y - 16, born: now, ttl: 480, color: "#86efac", r0: 16, r1: 64, width: 4, squash: 0.58 });
    for (let i = 0; i < 10; i++) {
      pushParticle({
        kind: "plus",
        x: cx + rr(-30, 30),
        y: topY + rr(26, 92),
        vx: rr(-16, 16),
        vy: rr(-86, -44),
        gravity: -26,
        drag: 0.8,
        age: 0,
        life: rr(0.65, 1.0),
        size: rr(5, 8),
        endSize: 3,
        color: i % 2 === 0 ? "#86efac" : "#d9f99d",
        rot: 0,
        vr: 0,
      });
    }
    pushFloat({
      text: `+${amount}`,
      x: clamp(rt.x, SAFE.left + 30, SAFE.right - 30),
      y: topY - 12,
      born: now,
      ttl: 900,
      color: "#86efac",
      size: 22,
      weight: 900,
      family: "display",
      vy: -30,
      pill: false,
      accent: "#86efac",
      big: false,
    });
    void pet;
  };

  const spawnKo = (rt: PetRuntime, pet: PetBattlePetView, topY: number, now: number): void => {
    const color = PET_ELEMENT_COLOR[pet.element] ?? "#fbbf24";
    const cx = rt.x;
    const cy = rt.y - 48;
    pushRing({ x: cx, y: rt.y - 10, born: now, ttl: 560, color: "#fff1b8", r0: 18, r1: 118, width: 6, squash: 0.58 });
    pushRing({ x: cx, y: rt.y - 10, born: now + 70, ttl: 500, color, r0: 12, r1: 86, width: 4.5, squash: 0.58 });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + rr(-0.2, 0.2);
      const sp = rr(120, 330);
      pushParticle({
        kind: i % 4 === 0 ? "star" : i % 4 === 1 ? "puff" : "spark",
        x: cx + Math.cos(a) * rr(4, 24),
        y: cy + Math.sin(a) * rr(4, 18),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 70,
        gravity: i % 4 === 1 ? -30 : 380,
        drag: i % 4 === 1 ? 1.7 : 1.9,
        age: 0,
        life: i % 4 === 1 ? rr(0.6, 0.95) : rr(0.42, 0.72),
        size: i % 4 === 1 ? rr(14, 22) : rr(4, 7),
        endSize: i % 4 === 1 ? rr(30, 46) : 1,
        color: i % 4 === 1 ? (i % 8 === 1 ? "#f6dfb4" : "#d5a06a") : i % 2 === 0 ? color : "#ffe27a",
        rot: rnd() * TAU,
        vr: rr(-8, 8),
      });
    }
    // bụi đất sát chân
    for (let i = 0; i < 5; i++) {
      pushParticle({
        kind: "puff",
        x: cx + rr(-26, 26),
        y: rt.y - 2,
        vx: rr(-30, 30),
        vy: rr(-24, -8),
        gravity: -6,
        drag: 2,
        age: 0,
        life: rr(0.55, 0.85),
        size: rr(10, 16),
        endSize: rr(26, 36),
        color: i % 2 === 0 ? "#f6dfb4" : "#e4b77b",
        rot: 0,
        vr: 0,
      });
    }
    pushFloat({
      text: "KO!",
      x: clamp(cx, SAFE.left + 58, SAFE.right - 58),
      y: topY - 22,
      born: now,
      ttl: 1300,
      color: "#fff2b0",
      size: 36,
      weight: 900,
      family: "display",
      vy: -24,
      pill: false,
      accent: "#ff7a3d",
      big: true,
    });
  };

  const spawnSkill = (rt: PetRuntime, pet: PetBattlePetView, topY: number, now: number, fxScale = 1): void => {
    const color = PET_ELEMENT_COLOR[pet.element] ?? "#fde047";
    const cx = rt.x;
    const cy = rt.y - 50;
    const skillName = PET_SPECIES_BY_ID[pet.speciesId]?.skillName ?? "Tuyệt chiêu";
    pushRing({ x: cx, y: rt.y - 12, born: now, ttl: 560, color, r0: 24 * fxScale, r1: 104 * fxScale, width: 5.5, squash: 0.56 });
    pushRing({ x: cx, y: rt.y - 12, born: now + 60, ttl: 480, color: "#ffffff", r0: 12 * fxScale, r1: 78 * fxScale, width: 3.5, squash: 0.56 });
    for (let i = 0; i < 16; i++) {
      const a = rnd() * TAU;
      const sp = rr(60, 170) * fxScale;
      pushParticle({
        kind: i % 3 === 0 ? "star" : i % 3 === 1 ? "dot" : "spark",
        x: cx + Math.cos(a) * rr(12, 38),
        y: cy + Math.sin(a) * rr(10, 34),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.7 - 34,
        gravity: -34,
        drag: 1.6,
        age: 0,
        life: rr(0.55, 0.95),
        size: i % 3 === 0 ? rr(7, 11) : rr(3.5, 6),
        endSize: 1.5,
        color: i % 4 === 0 ? "#ffffff" : i % 4 === 1 ? "#ffe9a8" : color,
        rot: rnd() * TAU,
        vr: rr(-7, 7),
      });
    }
    for (let i = 0; i < 8; i++) {
      pushParticle({
        kind: "dot",
        x: cx + rr(-52, 52) * fxScale,
        y: rt.y - rr(2, 26),
        vx: rr(-16, 16),
        vy: rr(-128, -64),
        gravity: -18,
        drag: 0.6,
        age: 0,
        life: rr(0.75, 1.1),
        size: rr(4, 6.5),
        endSize: 1.5,
        color: i % 2 === 0 ? color : "#fff3c4",
        rot: 0,
        vr: 0,
      });
    }
    pushFloat({
      text: skillName,
      x: clamp(cx, SAFE.left + 86, SAFE.right - 86),
      y: clamp(topY - 18, SAFE.top + 30, SAFE.bottom - 120),
      born: now,
      ttl: 1150,
      color: "#ffffff",
      size: 14,
      weight: 800,
      family: "body",
      vy: -18,
      pill: true,
      accent: color,
      big: false,
    });
  };

  // -------------------------------------------------------------- FX draw
  const drawRings = (ctx: Ctx, now: number): void => {
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i]!;
      const age = now - ring.born;
      if (age < 0) continue;
      if (age > ring.ttl) {
        rings.splice(i, 1);
        continue;
      }
      const p = age / ring.ttl;
      const rad = lerp(ring.r0, ring.r1, easeOutCubic(p));
      const alpha = (1 - p) * (1 - p * 0.35);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      if (ring.width >= 4) {
        ctx.shadowColor = ring.color;
        ctx.shadowBlur = 12 * (1 - p);
      }
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(1, ring.width * (1 - p * 0.62));
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, Math.max(1, rad), Math.max(0.5, rad * ring.squash), 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  };

  const drawParticles = (ctx: Ctx): void => {
    for (const p of particles) {
      const t = clamp(p.age / Math.max(0.001, p.life), 0, 1);
      const alpha = (1 - t) * (1 - t * 0.25);
      const size = lerp(p.size, p.endSize, easeOutCubic(t));
      if (alpha <= 0.01 || size <= 0.1) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === "puff") {
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, size), 0, TAU);
        ctx.fill();
      } else if (p.kind === "spark") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, size * 0.78 * alpha + 0.7);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.kind === "dot") {
        ctx.fillStyle = p.color;
        const s = Math.max(1, Math.round(size));
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
      } else if (p.kind === "plus") {
        ctx.fillStyle = p.color;
        const s = Math.max(2, Math.round(size));
        const th = Math.max(2, Math.round(s * 0.38));
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - th / 2), s, th);
        ctx.fillRect(Math.round(p.x - th / 2), Math.round(p.y - s / 2), th, s);
      } else {
        // star 4 cánh
        const rad = Math.max(1, size * (0.9 + 0.14 * Math.sin(p.age * 26)));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU;
          const r = k % 2 === 0 ? rad : rad * 0.36;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  };

  const drawStar4 = (ctx: Ctx, x: number, y: number, rad: number, color: string, rot: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const r = k % 2 === 0 ? rad : rad * 0.34;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const drawFloats = (ctx: Ctx, now: number): void => {
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]!;
      const age = now - f.born;
      if (age < 0) continue;
      if (age > f.ttl) {
        floats.splice(i, 1);
        continue;
      }
      const t = age / f.ttl;
      const fadeIn = clamp(age / 70, 0, 1);
      const fadeOut = clamp((1 - t) / 0.24, 0, 1);
      const alpha = Math.min(fadeIn, fadeOut);
      const y = f.y + f.vy * (age / 1000);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (f.pill) {
        const enter = easeOutBack(clamp(age / 190, 0, 1));
        const bigPill = f.size >= 18;
        const ph = bigPill ? 38 : 28;
        const pr = ph / 2;
        ctx.font = `${f.weight} ${f.size}px ${FONT_BODY}`;
        const tw = Math.ceil(ctx.measureText(f.text).width);
        const starR = bigPill ? 9 : 7;
        const leftPad = bigPill ? 18 : 15;
        const w = tw + leftPad + starR + (bigPill ? 34 : 28);
        const cx = clamp(f.x, SAFE.left + w / 2 + 2, SAFE.right - w / 2 - 2);
        const cy = y + (1 - enter) * 12;
        ctx.translate(cx, cy);
        ctx.scale(0.86 + 0.14 * enter, 0.86 + 0.14 * enter);
        // bóng đổ
        ctx.fillStyle = "rgba(50,20,8,0.32)";
        roundedRect(ctx, -w / 2 + 1, -ph / 2 + 3, w, ph, pr);
        ctx.fill();
        // viền màu hệ
        ctx.fillStyle = f.accent;
        roundedRect(ctx, -w / 2 - 2.5, -ph / 2 - 2.5, w + 5, ph + 5, pr + 2.5);
        ctx.fill();
        // nền tối
        const grad = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
        grad.addColorStop(0, "rgba(40,22,58,0.97)");
        grad.addColorStop(1, "rgba(18,9,32,0.97)");
        ctx.fillStyle = grad;
        roundedRect(ctx, -w / 2, -ph / 2, w, ph, pr);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.1)";
        roundedRect(ctx, -w / 2 + 3, -ph / 2 + 2, w - 6, ph * 0.36, pr * 0.7);
        ctx.fill();
        drawStar4(ctx, -w / 2 + leftPad + starR * 0.2, 0, starR, f.accent, age / 260);
        ctx.font = `${f.weight} ${f.size}px ${FONT_BODY}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(10,4,20,0.8)";
        ctx.lineWidth = 3;
        ctx.strokeText(f.text, -w / 2 + leftPad + starR + 6, 1);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(f.text, -w / 2 + leftPad + starR + 6, 1);
        ctx.restore();
        continue;
      }

      const pop = f.big
        ? 1 + 0.45 * Math.max(0, 1 - age / 180)
        : 1 + 0.28 * Math.max(0, 1 - age / 110);
      ctx.translate(f.x, y);
      ctx.scale(pop, pop);
      ctx.font =
        f.family === "display"
          ? `${f.big ? "italic " : ""}${f.weight} ${f.size}px ${FONT_DISPLAY}`
          : `${f.weight} ${f.size}px ${FONT_BODY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      // bóng mờ dưới chữ
      ctx.fillStyle = "rgba(58,18,6,0.55)";
      ctx.fillText(f.text, 0, 3);
      ctx.strokeStyle = f.big ? "#5a1608" : "#3d1408";
      ctx.lineWidth = f.big ? 7.5 : 4.8;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      if (f.big) {
        // viền sáng mảnh phía trên cho chữ KO nổi bật
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 1.4;
        ctx.strokeText(f.text, 0, 0);
      }
      ctx.restore();
    }
  };

  // -------------------------------------------------------------- ZONE RING
  const drawZone = (ctx: Ctx, data: BattlePetRoyaleSnapshot["data"], now: number): void => {
    const cx = clamp(data.zoneCenterX, SAFE.left + 130, SAFE.right - 130);
    const cy = clamp(data.zoneCenterY, SAFE.top + 130, SAFE.bottom - 112);
    const ratio = 0.60;
    const maxRx = Math.min(cx - SAFE.left + 16, SAFE.right - cx + 16, ARENA_RX + 8);
    const maxRyForRhythm = Math.min(cy - SAFE.top + 8, SAFE.bottom - cy + 4) / ratio;
    const rx = Math.max(
      60,
      Math.min(Math.max(60, data.zoneRadius) * 1.04, Math.max(60, Math.min(maxRx, maxRyForRhythm))),
    );
    const ry = rx * ratio;
    const pulse = Math.sin(now / 360) * 0.5 + 0.5;

    // vùng ngoài vòng: ám đỏ cam nhẹ (nguy hiểm)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.fillStyle = "rgba(150,42,18,0.13)";
    ctx.fill("evenodd");
    ctx.restore();

    // lòng vòng sáng nhẹ
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ratio);
    const inner = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    inner.addColorStop(0, "rgba(255,252,236,0.17)");
    inner.addColorStop(0.72, "rgba(255,246,214,0.08)");
    inner.addColorStop(1, "rgba(255,240,200,0.015)");
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, TAU);
    ctx.fill();
    ctx.restore();

    // quầng sáng mềm
    ctx.save();
    ctx.strokeStyle = `rgba(255,244,208,${0.16 + pulse * 0.08})`;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + 4, ry + 2.4, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // vòng chính trắng phát sáng
    ctx.save();
    ctx.shadowColor = "rgba(255,252,235,0.95)";
    ctx.shadowBlur = 20 + pulse * 8;
    ctx.strokeStyle = "rgba(255,255,255,0.96)";
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + pulse * 2, ry + pulse * 1.2, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = "rgba(255,245,214,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + 5, ry + 3, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // vòng nét đứt quay chậm
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.72)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([15, 11]);
    ctx.lineDashOffset = -(now / 42) % 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + 11, ry + 6.6, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // vạch chia hướng vào trong
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.58)";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU + now * 0.000018;
      const c = Math.cos(a);
      const s = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx + c * rx * 0.978, cy + s * ry * 0.978);
      ctx.lineTo(cx + c * rx * 0.94, cy + s * ry * 0.94);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawMotes = (ctx: Ctx, now: number): void => {
    const clock = (now % 3600000) / 1000;
    ctx.save();
    for (let i = 0; i < 22; i++) {
      const speed = 5 + (i % 4) * 2.4;
      const x = ((i * 197.3 + clock * speed) % (WORLD_W + 80)) - 40;
      const y = 168 + ((i * 83.7) % 482) + Math.sin(clock * 0.75 + i * 1.7) * 15;
      const a = 0.16 + 0.16 * Math.sin(clock * 1.1 + i * 1.3);
      if (a <= 0.03) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = i % 3 === 0 ? "#fff8dd" : "#ffe4a3";
      const s = 2 + (i % 3);
      ctx.fillRect(Math.round(x), Math.round(y), s, s);
    }
    ctx.restore();
  };

  // -------------------------------------------------------------- LABELS / PLATES
  interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
  }
  interface SpriteRenderInfo {
    topY: number;
    bottomY: number;
    width: number;
    foot: Foot;
  }
  interface PlateMetrics {
    w: number;
    h: number;
    nameText: string;
    levelText: string;
    bossW: number;
    chipW: number;
  }
  interface PlateSpec extends PlateMetrics {
    pet: PetBattlePetView;
    rt: PetRuntime;
    info: SpriteRenderInfo;
    ax: number;
    ay: number;
  }

  const fitTextWidth = (ctx: Ctx, value: string, maxW: number): string => {
    if (ctx.measureText(value).width <= maxW) return value;
    let t = value;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
    return `${t}…`;
  };

  /** Kích thước bảng tên/máu chỉ phụ thuộc chữ + cấp + boss → đo trước để xếp đội hình. */
  const measurePlate = (ctx: Ctx, pet: PetBattlePetView): PlateMetrics => {
    const isBoss = pet.isBoss;
    ctx.save();
    ctx.font = `700 9px ${FONT_DISPLAY}`;
    const bossW = isBoss ? Math.ceil(ctx.measureText("BOSS").width) + 12 : 0;
    ctx.font = `800 ${isBoss ? 13.5 : 13}px ${FONT_BODY}`;
    const maxNameW = isBoss ? 88 : 100;
    const nameText = fitTextWidth(ctx, pet.ownerName || pet.petName || "Pet", maxNameW);
    const nameW = Math.ceil(ctx.measureText(nameText).width);
    ctx.font = `700 ${isBoss ? 11 : 10.5}px ${FONT_DISPLAY}`;
    const levelText = `L${pet.level}`;
    const chipW = Math.max(20, Math.ceil(ctx.measureText(levelText).width) + 9);
    ctx.restore();
    const padX = isBoss ? 9 : 8;
    const w = padX + (isBoss ? bossW + 5 : 0) + nameW + 5 + chipW + padX;
    const h = isBoss ? 44 : 36;
    return { w, h, nameText, levelText, bossW, chipW };
  };

  interface RowMember {
    pet: PetBattlePetView;
    col: number;
    metrics: PlateMetrics;
  }

  /** Chọn slot trống gần mục tiêu nhất cho pet mới tham gia (ưu tiên hàng có mục tiêu Y gần nhất). */
  const pickFreeSlot = (pet: PetBattlePetView, alivePets: PetBattlePetView[], rowCount: number): PetSlot => {
    const rowYGuess = [270, 440, 610];
    let best: PetSlot = { row: 0, col: 0 };
    let bestCost = Infinity;
    for (let r = 0; r < rowCount; r++) {
      const members: Array<{ col: number; x: number; y: number }> = [];
      for (const q of alivePets) {
        if (q.id === pet.id) continue;
        const s = slots.get(q.id);
        if (s && s.row === r) members.push({ col: s.col, x: q.x, y: q.y });
      }
      const meanY =
        members.length > 0 ? members.reduce((sum, m) => sum + m.y, 0) / members.length : (rowYGuess[r] ?? 420);
      const occupied = new Set(members.map((m) => m.col));
      let maxCol = 3;
      for (const m of members) if (m.col > maxCol) maxCol = m.col;
      const colLimit = Math.max(3, Math.min(11, maxCol + 1));
      for (let c = 0; c <= colLimit; c++) {
        if (occupied.has(c)) continue;
        let left = -Infinity;
        let right = Infinity;
        for (const m of members) {
          if (m.col < c) left = Math.max(left, m.x);
          else if (m.col > c) right = Math.min(right, m.x);
        }
        let xg =
          left > -1e8 && right < 1e9
            ? (left + right) / 2
            : left > -1e8
              ? left + 140
              : right < 1e9
                ? right - 140
                : ARENA_CX;
        xg = clamp(xg, SAFE.left + 90, SAFE.right - 90);
        const overCap = Math.max(0, members.length + 1 - 4);
        const cost =
          Math.abs(pet.y - meanY) * 1.1 + Math.abs(pet.x - xg) * 0.55 + overCap * 140 + (c > 3 ? 60 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = { row: r, col: c };
        }
      }
    }
    return best;
  };

  const drawPointer = (ctx: Ctx, rect: Rect, ax: number, ay: number, color: string): void => {
    const nx = clamp(ax, rect.x, rect.x + rect.w);
    const ny = clamp(ay, rect.y, rect.y + rect.h);
    const inside = ax >= rect.x && ax <= rect.x + rect.w && ay >= rect.y && ay <= rect.y + rect.h;
    const dist = Math.hypot(ax - nx, ay - ny);
    if (!inside && dist > 5) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(50,20,10,0.6)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(nx, ny);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(nx, ny);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.restore();
    }
    // chấm neo ngay trên đầu pet
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, ay, 5.4, 0, TAU);
    ctx.fillStyle = "rgba(50,20,10,0.75)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ax, ay, 3.7, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ax - 1, ay - 1, 1.2, 0, TAU);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fill();
    ctx.restore();
  };

  const drawPlate = (ctx: Ctx, spec: PlateSpec, r: Rect): void => {
    const { pet, nameText, levelText, bossW, chipW } = spec;
    const isBoss = pet.isBoss;
    const colorCss = /^#[0-9a-fA-F]{6}$/.test(pet.color) ? pet.color : "#fb923c";
    const border = isBoss ? "#fbbf24" : colorCss;
    const radius = isBoss ? 15 : 13;
    const padX = isBoss ? 9 : 8;
    const barH = isBoss ? 8 : 6.5;
    const barX = r.x + padX;
    const barW = r.w - padX * 2;
    const barY = r.y + r.h - barH - (isBoss ? 6.5 : 5.5);
    const topCy = r.y + (barY - r.y) / 2 + 0.5;
    const chipH = isBoss ? 18 : 16;
    const chipX = barX + barW - chipW;
    const chipY = Math.round(topCy - chipH / 2);
    const bossX = r.x + padX;
    const nameX = isBoss ? bossX + bossW + 5 : r.x + padX;

    // bóng đổ
    ctx.save();
    ctx.fillStyle = "rgba(55,22,8,0.38)";
    roundedRect(ctx, r.x + 1, r.y + 3, r.w, r.h, radius);
    ctx.fill();

    // viền màu người chơi / vàng boss
    ctx.fillStyle = border;
    roundedRect(ctx, r.x - 2.5, r.y - 2.5, r.w + 5, r.h + 5, radius + 2.5);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    roundedRect(ctx, r.x - 1, r.y - 1, r.w + 2, 2.5, 1.5);
    ctx.fill();

    // nền tối
    const bg = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (isBoss) {
      bg.addColorStop(0, "#3d1c12");
      bg.addColorStop(0.55, "#28120f");
      bg.addColorStop(1, "#170a0c");
    } else {
      bg.addColorStop(0, "#2b1a41");
      bg.addColorStop(0.55, "#1a102c");
      bg.addColorStop(1, "#0f091c");
    }
    ctx.fillStyle = bg;
    roundedRect(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.fill();
    // gloss nhẹ nửa trên
    ctx.save();
    roundedRect(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(r.x, r.y, r.w, r.h * 0.42);
    ctx.restore();

    // tag BOSS
    if (isBoss) {
      const bh = 15;
      const by = Math.round(topCy - bh / 2);
      const g = ctx.createLinearGradient(0, by, 0, by + bh);
      g.addColorStop(0, "#fb923c");
      g.addColorStop(1, "#dc2626");
      ctx.fillStyle = g;
      roundedRect(ctx, bossX, by, bossW, bh, 5);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,236,180,0.85)";
      ctx.lineWidth = 1.2;
      roundedRect(ctx, bossX + 0.6, by + 0.6, bossW - 1.2, bh - 1.2, 4.5);
      ctx.stroke();
      ctx.font = `700 9px ${FONT_DISPLAY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff8e6";
      ctx.fillText("BOSS", bossX + bossW / 2, by + bh / 2 + 0.9);
    }

    // tên chủ pet
    ctx.save();
    ctx.font = `800 ${isBoss ? 13.5 : 13}px ${FONT_BODY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(8,4,16,0.8)";
    ctx.lineWidth = 3;
    ctx.strokeText(nameText, nameX, topCy + 0.5);
    ctx.fillStyle = "#fff8ee";
    ctx.fillText(nameText, nameX, topCy + 0.5);
    ctx.restore();

    // chip cấp độ
    ctx.fillStyle = "rgba(18,10,10,0.86)";
    roundedRect(ctx, chipX, chipY, chipW, chipH, 5.5);
    ctx.fill();
    ctx.strokeStyle = isBoss ? "rgba(253,224,71,0.95)" : "rgba(251,191,36,0.8)";
    ctx.lineWidth = 1.3;
    roundedRect(ctx, chipX + 0.6, chipY + 0.6, chipW - 1.2, chipH - 1.2, 5);
    ctx.stroke();
    ctx.font = `700 ${isBoss ? 11 : 10.5}px ${FONT_DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffe08a";
    ctx.fillText(levelText, chipX + chipW / 2, chipY + chipH / 2 + 1);

    // thanh máu
    const ratio = clamp(pet.hp / Math.max(1, pet.maxHp), 0, 1);
    const fillW = Math.max(0, barW * ratio);
    // rãnh tối + viền
    ctx.fillStyle = "rgba(6,4,14,0.94)";
    roundedRect(ctx, barX - 1, barY - 1, barW + 2, barH + 2, (barH + 2) / 2);
    ctx.fill();
    ctx.fillStyle = "#0b0716";
    roundedRect(ctx, barX, barY, barW, barH, barH / 2);
    ctx.fill();
    if (fillW > 0.5) {
      const g = ctx.createLinearGradient(0, barY, 0, barY + barH);
      if (ratio > 0.55) {
        g.addColorStop(0, "#a7f3c4");
        g.addColorStop(0.45, "#4ade80");
        g.addColorStop(1, "#16a34a");
      } else if (ratio > 0.28) {
        g.addColorStop(0, "#fef08a");
        g.addColorStop(0.45, "#facc15");
        g.addColorStop(1, "#d97706");
      } else {
        g.addColorStop(0, "#fecaca");
        g.addColorStop(0.45, "#f87171");
        g.addColorStop(1, "#dc2626");
      }
      ctx.fillStyle = g;
      roundedRect(ctx, barX, barY, Math.max(barH, fillW), barH, barH / 2);
      ctx.fill();
      // vệt sáng trên
      ctx.fillStyle = "rgba(255,255,255,0.32)";
      roundedRect(ctx, barX + 2, barY + 1, Math.max(0, Math.min(fillW - 4, barW - 4)), Math.max(1.2, barH * 0.28), 1.2);
      ctx.fill();
    }
    // vạch chia 25%
    ctx.save();
    roundedRect(ctx, barX, barY, barW, barH, barH / 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(6,4,14,0.45)";
    ctx.lineWidth = 1.2;
    for (let k = 1; k < 4; k++) {
      const tx = barX + (barW * k) / 4;
      ctx.beginPath();
      ctx.moveTo(tx, barY);
      ctx.lineTo(tx, barY + barH);
      ctx.stroke();
    }
    ctx.restore();
    // lớp khiên cyan phủ dải trên thanh máu
    if (pet.shield > 0) {
      ctx.save();
      roundedRect(ctx, barX, barY, barW, barH, barH / 2);
      ctx.clip();
      const sg = ctx.createLinearGradient(0, barY, 0, barY + Math.max(3, barH * 0.5));
      sg.addColorStop(0, "rgba(224,242,254,0.95)");
      sg.addColorStop(1, "rgba(56,189,248,0.88)");
      ctx.fillStyle = sg;
      ctx.fillRect(barX, barY, barW, Math.max(3, barH * 0.5));
      ctx.restore();
      ctx.strokeStyle = "rgba(125,211,252,0.85)";
      ctx.lineWidth = 1.4;
      roundedRect(ctx, barX - 0.8, barY - 0.8, barW + 1.6, barH + 1.6, (barH + 1.6) / 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  /** Bảng tên luôn nằm ngay trên đầu pet; đội hình đã đặt trước dải bảng tên nên không đè ai. */
  const drawPlates = (
    ctx: Ctx,
    data: BattlePetRoyaleSnapshot["data"],
    infos: Map<string, SpriteRenderInfo>,
    metricsMap: Map<string, PlateMetrics>,
  ): Rect[] => {
    const rects: Rect[] = [];
    ctx.save();
    for (const pet of data.pets) {
      if (!pet.alive) continue;
      const rt = runtimes.get(pet.id);
      const info = infos.get(pet.id);
      const metrics = metricsMap.get(pet.id);
      if (!rt || !info || !metrics) continue;
      const ay = Math.max(SAFE.top + 4, Math.round(rt.y - info.foot.top - 4));
      const rx = Math.round(clamp(rt.x - metrics.w / 2, SAFE.left + 2, Math.max(SAFE.left + 2, SAFE.right - 2 - metrics.w)));
      const ry = Math.max(Math.round(SAFE.top + 2), Math.round(rt.y - info.foot.top - 4 - metrics.h));
      const r: Rect = { x: rx, y: ry, w: metrics.w, h: metrics.h };
      rects.push(r);
      const spec: PlateSpec = { pet, rt, info, ax: Math.round(rt.x), ay, ...metrics };
      const colorCss = /^#[0-9a-fA-F]{6}$/.test(pet.color) ? pet.color : "#fb923c";
      drawPointer(ctx, r, spec.ax, spec.ay, pet.isBoss ? "#fbbf24" : colorCss);
      drawPlate(ctx, spec, r);
    }
    ctx.restore();
    return rects;
  };

  /**
   * Hiệu ứng phía server (hit / heal / shield / skill / levelup / gacha...): bong bóng số nổi bật,
   * bám đúng pet sau khi xếp đội hình (server gửi toạ độ theo vị trí gốc). Số sát thương / hồi máu
   * nảy ngay trên thân pet nên không bao giờ đè bảng tên; KO nổi trên đầu pet đã gục và né bảng tên khác.
   */
  const drawServerFx = (
    ctx: Ctx,
    fx: Array<{ id: string; x: number; y: number; color: string; label?: string; bornAt: number; ttl: number; kind: string }>,
    data: BattlePetRoyaleSnapshot["data"],
    now: number,
    plateRects: Rect[],
  ): void => {
    if (fx.length === 0) return;
    const placed: Rect[] = [...plateRects];
    const findTarget = (effect: { x: number; y: number }, aliveOnly: boolean): { pet: PetBattlePetView; rt: PetRuntime } | null => {
      let hit: { pet: PetBattlePetView; rt: PetRuntime } | null = null;
      let best = 240;
      for (const pet of data.pets) {
        if (aliveOnly && !pet.alive) continue;
        const rt = runtimes.get(pet.id);
        if (!rt) continue;
        const headTop = footFor(pet).top;
        const dFeet = Math.hypot(pet.x - effect.x, pet.y - effect.y);
        const dHead = Math.hypot(pet.x - effect.x, pet.y - headTop - effect.y);
        const d = Math.min(dFeet, dHead);
        if (d < best) {
          best = d;
          hit = { pet, rt };
        }
      }
      return hit;
    };
    for (const effect of fx) {
      const p = (now - effect.bornAt) / Math.max(1, effect.ttl);
      if (p < 0 || p > 1) continue;
      const isHit = effect.kind.includes("hit") || effect.kind === "punch";
      const isKo = effect.kind === "ko" || effect.kind.includes("ko");
      const isBig = isKo || effect.kind === "levelup" || effect.kind === "gacha";
      const found = findTarget(effect, !isKo) ?? findTarget(effect, false);
      const label = effect.label;
      const size = isKo ? 33 : isBig ? 20 : 21;
      const family = isKo ? FONT_DISPLAY : FONT_BODY;
      ctx.save();
      ctx.font = `800 ${size}px ${family}`;
      const tw = label ? Math.ceil(ctx.measureText(label).width) : 0;
      const ph = label ? size + (isKo ? 17 : 13) : 0;
      const pw = label ? tw + (isKo ? 36 : 24) : 0;

      const alpha = clamp(p / 0.06, 0, 1) * clamp((1 - p) / 0.26, 0, 1);
      const rise = easeOutCubic(clamp(p / 0.25, 0, 1)) * 10 + clamp(p - 0.25, 0, 1) * 16;
      let sx = clamp(effect.x, SAFE.left + 50, SAFE.right - 50);
      let cy = clamp(effect.y, SAFE.top + 50, SAFE.bottom - 30) - 34 - rise;
      if (found) {
        const foot = footFor(found.pet);
        if (isKo) {
          // Pet đã gục không còn bảng tên → bong bóng nổi ngay trên đầu pet.
          sx = found.rt.x;
          cy = found.rt.y - foot.top - 10 - ph / 2 - rise;
        } else {
          // Số sát thương / hồi máu nảy trên thân pet (chuẩn game), thấp hơn dải bảng tên phía trên đầu.
          sx = found.rt.x + (hash01(effect.id) - 0.5) * 26;
          cy = found.rt.y - foot.top * 0.4 - rise;
        }
      }

      // Giữ bong bóng trong vùng an toàn; né bảng tên và các bong bóng FX đã vẽ trước đó.
      const minCX = SAFE.left + pw / 2 + 4;
      const maxCX = SAFE.right - pw / 2 - 4;
      const minCY = SAFE.top + ph / 2 + 4;
      const maxCY = SAFE.bottom - ph / 2 - 4;
      let cx = clamp(sx, minCX, maxCX);
      let py = clamp(cy, minCY, maxCY);
      if (pw > 0) {
        const base = { x: cx, y: py };
        // Bước né theo đúng kích thước bong bóng để với tới chỗ trống gần nhất (tránh đè FX/bảng tên khác).
        const stepX = pw * 0.62 + 8;
        const stepY = ph + 6;
        const rings: Array<[number, number]> = [
          [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0],
          [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2], [0, 2], [-2, 0], [2, 0],
          [-2, -1], [2, -1], [-2, 1], [2, 1], [0, -3], [0, 3], [-3, 0], [3, 0],
        ];
        let bestHits = Infinity;
        for (const [gx, gy] of rings) {
          const nx = clamp(base.x + gx * stepX, minCX, maxCX);
          const ny = clamp(base.y + gy * stepY, minCY, maxCY);
          const r = { x: nx - pw / 2 - 3, y: ny - ph / 2 - 3, w: pw + 6, h: ph + 6 };
          let hits = 0;
          for (const q of placed) {
            if (r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y) hits++;
          }
          if (hits < bestHits) {
            bestHits = hits;
            cx = nx;
            py = ny;
            if (hits === 0) break;
          }
        }
        placed.push({ x: cx - pw / 2 - 3, y: py - ph / 2 - 3, w: pw + 6, h: ph + 6 });
      }

      if (isHit) {
        ctx.globalAlpha = alpha * 0.85;
        sparkle(ctx, cx, cy - 2, 18 * (1 - p) + 7, effect.color, now / 220);
      }
      ctx.restore();
      if (!label) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      const pop = 1 + 0.34 * Math.max(0, 1 - p / 0.18);
      ctx.translate(cx, py);
      ctx.scale(pop, pop);
      // bóng đổ
      ctx.fillStyle = "rgba(40,14,6,0.38)";
      roundedRect(ctx, -pw / 2 + 1, -ph / 2 + 2.5, pw, ph, ph / 2);
      ctx.fill();
      // viền màu hiệu ứng
      ctx.fillStyle = effect.color;
      roundedRect(ctx, -pw / 2 - 2, -ph / 2 - 2, pw + 4, ph + 4, ph / 2 + 2);
      ctx.fill();
      // nền tối
      const grad = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
      grad.addColorStop(0, "rgba(42,20,16,0.96)");
      grad.addColorStop(1, "rgba(20,8,10,0.96)");
      ctx.fillStyle = grad;
      roundedRect(ctx, -pw / 2, -ph / 2, pw, ph, ph / 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      roundedRect(ctx, -pw / 2 + 4, -ph / 2 + 2, pw - 8, ph * 0.32, ph * 0.28);
      ctx.fill();
      // chữ
      ctx.font = `800 ${size}px ${family}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(18,6,4,0.85)";
      ctx.lineWidth = size >= 30 ? 3 : 2.6;
      ctx.strokeText(label, 0, 1);
      ctx.fillStyle = isKo ? "#fff7c2" : effect.color;
      ctx.fillText(label, 0, 1);
      ctx.restore();
    }
  };

  // -------------------------------------------------------------- GACHA REVEALS
  const buildRevealCards = (
    reveals: BattlePetRoyaleSnapshot["data"]["reveals"],
    now: number,
  ): Array<{ r: Rect; reveal: BattlePetRoyaleSnapshot["data"]["reveals"][number]; row: number }> => {
    const active = reveals
      .filter((rv) => now >= rv.bornAt && now <= rv.until)
      .sort((a, b) => a.bornAt - b.bornAt)
      .slice(-2);
    const w = 256;
    const h = 82;
    return active.map((reveal, row) => ({
      reveal,
      row,
      r: { x: Math.round(ARENA_CX - w / 2), y: Math.round(SAFE.top + 8 + row * (h + 8)), w, h },
    }));
  };

  const drawRevealCards = (
    ctx: Ctx,
    cards: Array<{ r: Rect; reveal: BattlePetRoyaleSnapshot["data"]["reveals"][number]; row: number }>,
    now: number,
  ): void => {
    for (const { r, reveal } of cards) {
      const age = now - reveal.bornAt;
      const left = reveal.until - now;
      const enter = easeOutBack(clamp(age / 360, 0, 1));
      const alpha = clamp(left / 280, 0, 1);
      const rarityCss = PET_RARITY_COLOR[reveal.rarity] ?? "#fbbf24";
      const species = PET_SPECIES_BY_ID[reveal.speciesId];
      const elem = species?.element ?? "fire";
      const elemCss = PET_ELEMENT_COLOR[elem] ?? "#fbbf24";
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2 + (1 - enter) * -16 + Math.sin(now / 520) * 1.5;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.scale(0.84 + 0.16 * enter, 0.84 + 0.16 * enter);
      ctx.translate(-r.w / 2, -r.h / 2);

      // bóng + viền rarity phát sáng
      ctx.save();
      ctx.shadowColor = hexToRgba(rarityCss, 0.75);
      ctx.shadowBlur = 18;
      ctx.fillStyle = rarityCss;
      roundedRect(ctx, -2.5, -2.5, r.w + 5, r.h + 5, 18);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "rgba(45,18,8,0.38)";
      roundedRect(ctx, 2, 5, r.w, r.h, 16);
      ctx.fill();
      const bg = ctx.createLinearGradient(0, 0, r.w, r.h);
      bg.addColorStop(0, "rgba(38,20,54,0.98)");
      bg.addColorStop(0.55, "rgba(24,12,36,0.98)");
      bg.addColorStop(1, hexToRgba(rarityCss, 0.38));
      ctx.fillStyle = bg;
      roundedRect(ctx, 0, 0, r.w, r.h, 16);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 1.2;
      roundedRect(ctx, 1.2, 1.2, r.w - 2.4, r.h - 2.4, 15);
      ctx.stroke();

      // huy hiệu hệ
      ctx.fillStyle = hexToRgba(elemCss, 0.22);
      roundedRect(ctx, 13, 16, 50, 50, 14);
      ctx.fill();
      ctx.strokeStyle = elemCss;
      ctx.lineWidth = 2.4;
      roundedRect(ctx, 13, 16, 50, 50, 14);
      ctx.stroke();
      drawStar4(ctx, 38, 41, 16, elemCss, now / 1500);
      ctx.font = `800 19px ${FONT_DISPLAY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(20,8,20,0.85)";
      ctx.lineWidth = 4;
      const initial = (species?.name ?? reveal.speciesId).trim().charAt(0).toUpperCase() || "?";
      ctx.strokeText(initial, 38, 42);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(initial, 38, 42);

      // chữ
      const tx = 74;
      ctx.textAlign = "left";
      ctx.font = `800 9.5px ${FONT_BODY}`;
      ctx.fillStyle = "#fde68a";
      ctx.fillText("CHÚC MỪNG!", tx, 18);
      ctx.font = `700 19px ${FONT_DISPLAY}`;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(18,8,20,0.85)";
      ctx.lineWidth = 3.5;
      const spName = fitTextWidth(ctx, species?.name ?? reveal.speciesId, 160);
      ctx.strokeText(spName, tx, 38);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(spName, tx, 38);
      ctx.font = `600 11px ${FONT_BODY}`;
      const sub = fitTextWidth(ctx, `${reveal.rarity.toUpperCase()} · ${reveal.ownerName}`, 164);
      ctx.fillStyle = "rgba(255,248,230,0.86)";
      ctx.fillText(sub, tx, 60);

      // sao lấp lánh góc phải
      drawStar4(ctx, r.w - 25, 24, 8, rarityCss, now / 700);
      drawStar4(ctx, r.w - 38, 36, 4, "rgba(255,255,255,0.85)", -now / 500);
      ctx.restore();
    }
  };

  // -------------------------------------------------------------- DRAW HELPERS (PET)
  const drawSkillAura = (ctx: Ctx, rt: PetRuntime, now: number, color: string): void => {
    const t = (now % 3600000) / 1000;
    const cx = rt.x;
    const cy = rt.y - 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.42);
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 100);
    g.addColorStop(0, hexToRgba(color, 0.4));
    g.addColorStop(0.55, hexToRgba(color, 0.2));
    g.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.42);
    ctx.rotate(t * 1.3);
    ctx.shadowColor = color;
    ctx.shadowBlur = 15;
    ctx.strokeStyle = hexToRgba(color, 0.96);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 78 + Math.sin(t * 5) * 5, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.88)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 62 - Math.sin(t * 5) * 4, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const r0 = 83;
      const r1 = i % 2 === 0 ? 110 : 99;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.85)" : hexToRgba(color, 0.92);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawShieldBubble = (
    ctx: Ctx,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    now: number,
    color: string,
  ): void => {
    const pulse = 1 + Math.sin(now / 190) * 0.018;
    const rw = rx * pulse;
    const rh = ry * pulse;
    ctx.save();
    const g = ctx.createRadialGradient(cx - rw * 0.26, cy - rh * 0.32, rw * 0.08, cx, cy, rw * 1.05);
    g.addColorStop(0, "rgba(224,242,254,0.18)");
    g.addColorStop(0.7, "rgba(125,211,252,0.07)");
    g.addColorStop(1, "rgba(56,189,248,0.2)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, TAU);
    ctx.fill();
    ctx.shadowColor = "#7dd3fc";
    ctx.shadowBlur = 12;
    ctx.strokeStyle = "rgba(186,230,253,0.96)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.86)";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw - 4, rh - 4, 0, Math.PI * 1.08, Math.PI * 1.48);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(color, 0.55);
    ctx.lineWidth = 2.2;
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -now / 70;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw * 0.94, rh * 0.94, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  };

  interface DrawRec {
    pet: PetBattlePetView;
    rt: PetRuntime;
    animName: string;
    anim: LoadedAnim | null;
    scale: number;
    info: SpriteRenderInfo;
  }
  type PendingFx =
    | { kind: "hit"; pet: PetBattlePetView; rt: PetRuntime; amount: number }
    | { kind: "heal"; pet: PetBattlePetView; rt: PetRuntime; amount: number }
    | { kind: "ko"; pet: PetBattlePetView; rt: PetRuntime; amount: number }
    | { kind: "skill"; pet: PetBattlePetView; rt: PetRuntime; amount: number };

  // -------------------------------------------------------------- MAIN RENDER
  const render: Renderer = (ctx, snapshot, now) => {
    if (snapshot.game !== "battle-pet-royale") return;
    const snap = snapshot as BattlePetRoyaleSnapshot;
    const data = snap.data;

    let dt = 0.016;
    if (lastNow >= 0) dt = clamp((now - lastNow) / 1000, 0, 0.05);
    lastNow = now;
    const clock = (now % 3600000) / 1000;

    // ---- đồng bộ runtime + phát hiện sự kiện máu / hồi / KO / skill
    const seen = new Set<string>();
    const pending: PendingFx[] = [];
    const snapIds = new Set<string>();
    const alivePets = data.pets.filter((p) => p.alive);
    const aliveIds = new Set(alivePets.map((p) => p.id));
    for (const pet of data.pets) {
      seen.add(pet.id);
      let rt = runtimes.get(pet.id);
      if (!rt) {
        const b = clampFor(pet);
        const px = clamp(pet.x, b.minX, b.maxX);
        const py = clamp(pet.y, b.minY, b.maxY);
        rt = {
          x: px,
          y: py,
          tx: px,
          ty: py,
          seed: hash01(pet.id),
          lastHp: pet.hp,
          lastAlive: pet.alive,
          deadAt: pet.alive ? -1e9 : now - 5200,
          hurtUntil: -1e9,
          lastSkillEmit: -1e9,
          lastSkillFlash: pet.skillFlash,
          anim: "",
          animStart: now,
          facing: 1,
          skillAcc: 0,
          shieldAcc: 0,
          targetX: null,
        };
        runtimes.set(pet.id, rt);
        snapIds.add(pet.id);
      } else {
        if (!rt.lastAlive && pet.alive) {
          snapIds.add(pet.id);
          rt.hurtUntil = -1e9;
        }
        if (pet.alive && rt.lastHp - pet.hp > 0.5) {
          rt.hurtUntil = now + 560;
          pending.push({ kind: "hit", pet, rt, amount: Math.round(rt.lastHp - pet.hp) });
        } else if (pet.alive && pet.hp - rt.lastHp > 0.5) {
          pending.push({ kind: "heal", pet, rt, amount: Math.round(pet.hp - rt.lastHp) });
        }
        if (rt.lastAlive && !pet.alive) {
          rt.deadAt = now;
          rt.hurtUntil = -1e9;
          rt.anim = "";
          rt.animStart = now;
          pending.push({ kind: "ko", pet, rt, amount: 0 });
        }
      }
      if (pet.alive && pet.skillFlash && now - rt.lastSkillEmit >= 1050) {
        rt.lastSkillEmit = now;
        pending.push({ kind: "skill", pet, rt, amount: 0 });
      }
      rt.lastSkillFlash = pet.skillFlash;
      rt.lastHp = pet.hp;
      rt.lastAlive = pet.alive;
    }
    for (const id of [...runtimes.keys()]) {
      if (!seen.has(id)) {
        runtimes.delete(id);
        slots.delete(id);
      }
    }

    // ---- đội hình nhiều hàng cố định: pet + bảng tên không chồng nhau, luôn trong vùng an toàn
    for (const id of [...slots.keys()]) if (!aliveIds.has(id)) slots.delete(id);
    const rowCount = alivePets.length <= 4 ? 1 : alivePets.length <= 8 ? 2 : 3;
    for (const [id, s] of [...slots]) if (s.row >= rowCount) slots.delete(id);
    const plateMetrics = new Map<string, PlateMetrics>();
    for (const pet of alivePets) plateMetrics.set(pet.id, measurePlate(ctx, pet));

    const unassigned = alivePets.filter((p) => !slots.has(p.id));
    if (unassigned.length > 0) {
      if (slots.size === 0) {
        // Lần đầu: chia hàng theo mục tiêu Y (trên = hàng sau), trong hàng xếp theo mục tiêu X.
        const sorted = [...unassigned].sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
        const base = Math.floor(sorted.length / rowCount);
        const rem = sorted.length % rowCount;
        let idx = 0;
        for (let r = 0; r < rowCount; r++) {
          const size = base + (r < rem ? 1 : 0);
          const rowPets = sorted
            .slice(idx, idx + size)
            .sort((a, b) => a.x - b.x || a.y - b.y || a.id.localeCompare(b.id));
          idx += size;
          rowPets.forEach((p, c) => slots.set(p.id, { row: r, col: c }));
        }
      } else {
        unassigned.sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
        for (const p of unassigned) slots.set(p.id, pickFreeSlot(p, alivePets, rowCount));
      }
    }

    const PLATE_GAP = 4;
    const allRows: RowMember[][] = Array.from({ length: rowCount }, () => []);
    for (const pet of alivePets) {
      const s = slots.get(pet.id);
      if (!s) continue;
      const metrics = plateMetrics.get(pet.id);
      if (!metrics) continue;
      allRows[s.row]?.push({ pet, col: s.col, metrics });
    }
    const activeRows = allRows.filter((r) => r.length > 0);
    for (const row of activeRows) row.sort((a, b) => a.col - b.col);

    const X_LEFT = SAFE.left + 2;
    const X_RIGHT = SAFE.right - 2;
    const Y_TOP = SAFE.top + 2;
    const Y_BOTTOM = SAFE.bottom - 2;
    const availH = Y_BOTTOM - Y_TOP;
    const availW = X_RIGHT - X_LEFT;
    // Hệ số thu nhỏ sprite khi đông pet để chừa đủ dải bảng tên phía trên mỗi hàng.
    let needH = 0;
    for (const row of activeRows) {
      let maxTop = 0;
      let band = 0;
      for (const m of row) {
        maxTop = Math.max(maxTop, footFor(m.pet, 1).top);
        band = Math.max(band, m.metrics.h);
      }
      needH += band + PLATE_GAP + maxTop;
    }
    const fit = needH > availH ? clamp(availH / needH, 0.5, 1) : 1;
    const fitScale = Math.floor(fit * 1000) / 1000;

    const scaledFoot = new Map<string, Foot>();
    const maxTops: number[] = [];
    const bands: number[] = [];
    for (const row of activeRows) {
      let mt = 0;
      let band = 0;
      for (const m of row) {
        const f = footFor(m.pet, fitScale);
        scaledFoot.set(m.pet.id, f);
        mt = Math.max(mt, f.top);
        band = Math.max(band, m.metrics.h);
      }
      maxTops.push(mt);
      bands.push(band);
    }
    const totalFit = activeRows.reduce((sum, _row, i) => sum + (bands[i] ?? 0) + PLATE_GAP + (maxTops[i] ?? 0), 0);
    const gapY = activeRows.length > 0 ? Math.max(0, (availH - totalFit) / (activeRows.length + 1)) : 0;
    const posK = 1 - Math.exp(-dt * 9);

    let cursorY = Y_TOP;
    for (let ri = 0; ri < activeRows.length; ri++) {
      const row = activeRows[ri]!;
      const y = clamp(
        Math.round(cursorY + gapY + (bands[ri] ?? 0) + PLATE_GAP + (maxTops[ri] ?? 0)),
        Math.round(Y_TOP),
        Math.round(Y_BOTTOM),
      );
      cursorY += gapY + (bands[ri] ?? 0) + PLATE_GAP + (maxTops[ri] ?? 0);
      const edges = row.map((m) => {
        const f = scaledFoot.get(m.pet.id) ?? footFor(m.pet, fitScale);
        return Math.max(f.left, f.right, m.metrics.w / 2) + 2;
      });
      const rel: number[] = [0];
      for (let k = 1; k < row.length; k++) {
        rel.push((rel[k - 1] ?? 0) + (edges[k - 1] ?? 0) + (edges[k] ?? 0));
      }
      const firstEdge = edges[0] ?? 0;
      const lastEdge = edges[edges.length - 1] ?? 0;
      const span = (rel[rel.length - 1] ?? 0) + lastEdge + firstEdge;
      if (span > availW && row.length > 1) {
        const shrink = (span - availW) / (row.length - 1);
        for (let k = 1; k < row.length; k++) {
          rel[k] = (rel[k - 1] ?? 0) + (edges[k - 1] ?? 0) + (edges[k] ?? 0) - shrink;
        }
      }
      const ideal0 =
        row.reduce((sum, m, k) => sum + (clamp(m.pet.x, SAFE.left, SAFE.right) - (rel[k] ?? 0)), 0) / row.length;
      const minX0 = X_LEFT + firstEdge;
      const maxX0 = X_RIGHT - lastEdge - (rel[rel.length - 1] ?? 0);
      const x0 = clamp(ideal0, minX0, Math.max(minX0, maxX0));
      row.forEach((m, k) => {
        const rt = runtimes.get(m.pet.id);
        if (!rt) return;
        const nx = Math.round(x0 + (rel[k] ?? 0));
        rt.tx = nx;
        rt.ty = y;
        if (snapIds.has(m.pet.id)) {
          rt.x = nx;
          rt.y = y;
        } else {
          rt.x += (nx - rt.x) * posK;
          rt.y += (y - rt.y) * posK;
        }
        rt.x = clamp(rt.x, X_LEFT, X_RIGHT);
        rt.y = clamp(rt.y, Y_TOP, Y_BOTTOM);
      });
    }
    // Pet đã gục nằm yên tại vị trí gốc (trong vùng an toàn), không tham gia đội hình.
    for (const pet of data.pets) {
      if (pet.alive) continue;
      const rt = runtimes.get(pet.id);
      if (!rt) continue;
      const b = clampFor(pet);
      rt.tx = clamp(pet.x, b.minX, b.maxX);
      rt.ty = clamp(pet.y, b.minY, b.maxY);
      if (snapIds.has(pet.id)) {
        rt.x = rt.tx;
        rt.y = rt.ty;
      } else {
        rt.x += (rt.tx - rt.x) * posK;
        rt.y += (rt.ty - rt.y) * posK;
      }
      rt.x = clamp(rt.x, b.minX, b.maxX);
      rt.y = clamp(rt.y, b.minY, b.maxY);
    }

    // ---- chọn animation + đo vùng hiển thị để đặt nhãn
    const infos = new Map<string, SpriteRenderInfo>();
    const records: DrawRec[] = [];
    for (const pet of data.pets) {
      const rt = runtimes.get(pet.id);
      if (!rt) continue;
      const animName = pickPetAnim(pet, rt, data.winnerId, now);
      if (animName !== rt.anim) {
        rt.anim = animName;
        rt.animStart = now;
      }
      if (pet.alive) {
        const target = pet.targetId ? runtimes.get(pet.targetId) : null;
        if (target && Math.abs(target.x - rt.x) > 4) rt.facing = target.x < rt.x ? -1 : 1;
      }
      const stage = stageForLevel(pet.level);
      const pack = getPack(pet.element);
      const anim =
        pack?.anims.get(`${stage}:${animName}`) ??
        pack?.anims.get(`${stage}:idle`) ??
        pack?.anims.get(`1:${animName}`) ??
        pack?.anims.get("1:idle") ??
        null;
      const scale = spriteScaleFor(pet) * fitScale;
      const foot = scaledFoot.get(pet.id) ?? footFor(pet, fitScale);
      const info: SpriteRenderInfo = {
        topY: rt.y - foot.top,
        bottomY: rt.y + foot.bottom,
        width: foot.w,
        foot,
      };
      infos.set(pet.id, info);
      records.push({ pet, rt, animName, anim, scale, info });
    }

    // ---- bắn FX cho các sự kiện đã phát hiện
    for (const ev of pending) {
      const info = infos.get(ev.pet.id);
      const topY = info?.topY ?? ev.rt.y - 130;
      if (ev.kind === "hit") spawnHit(ev.rt, ev.pet, ev.amount, topY, now);
      else if (ev.kind === "heal") spawnHeal(ev.rt, ev.pet, ev.amount, topY, now);
      else if (ev.kind === "ko") spawnKo(ev.rt, ev.pet, topY, now);
      else spawnSkill(ev.rt, ev.pet, topY, now, ev.pet.isBoss ? 1.25 : 1);
    }

    // ---- chiến thắng
    if (data.winnerId !== lastWinner) {
      lastWinner = data.winnerId;
      if (data.winnerId) {
        const rec = records.find((r) => r.pet.id === data.winnerId);
        if (rec) {
          const color = PET_ELEMENT_COLOR[rec.pet.element] ?? "#fde047";
          pushRing({ x: rec.rt.x, y: rec.rt.y - 12, born: now, ttl: 820, color: "#fde68a", r0: 24, r1: 162, width: 6, squash: 0.56 });
          pushRing({ x: rec.rt.x, y: rec.rt.y - 12, born: now + 90, ttl: 700, color, r0: 14, r1: 118, width: 4, squash: 0.56 });
          for (let i = 0; i < 26; i++) {
            const a = rnd() * TAU;
            const sp = rr(80, 230);
            pushParticle({
              kind: i % 2 === 0 ? "star" : "dot",
              x: rec.rt.x + rr(-24, 24),
              y: rec.rt.y - 70 + rr(-26, 26),
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp - 60,
              gravity: -18,
              drag: 1.4,
              age: 0,
              life: rr(0.7, 1.25),
              size: i % 2 === 0 ? rr(7, 12) : rr(4, 7),
              endSize: 1.5,
              color: i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? "#fde68a" : color,
              rot: rnd() * TAU,
              vr: rr(-6, 6),
            });
          }
          pushFloat({
            text: "CHIẾN THẮNG!",
            x: clamp(rec.rt.x, SAFE.left + 110, SAFE.right - 110),
            y: clamp(rec.info.topY - 44, SAFE.top + 44, SAFE.bottom - 130),
            born: now,
            ttl: 1900,
            color: "#fff3b0",
            size: 20,
            weight: 800,
            family: "body",
            vy: -10,
            pill: true,
            accent: "#fbbf24",
            big: false,
          });
        }
      }
    }

    // ---- hạt duy trì: hào quang skill + lấp lánh khiên + vệt chạy
    for (const rec of records) {
      const { pet, rt, info } = rec;
      const color = PET_ELEMENT_COLOR[pet.element] ?? "#fde047";
      if (pet.alive && pet.skillFlash) {
        rt.skillAcc += dt * 3.2;
        while (rt.skillAcc >= 1) {
          rt.skillAcc -= 1;
          const a = rnd() * TAU;
          const rad0 = rr(30, 62);
          const star = rnd() < 0.3;
          pushParticle({
            kind: star ? "star" : "dot",
            x: rt.x + Math.cos(a) * rad0,
            y: rt.y + Math.sin(a) * rad0 * 0.5 - rr(26, 78),
            vx: Math.cos(a) * rr(6, 20),
            vy: rr(-76, -36),
            gravity: -26,
            drag: 0.7,
            age: 0,
            life: rr(0.55, 0.95),
            size: star ? rr(5, 8) : rr(3, 5),
            endSize: 1,
            color: rnd() < 0.34 ? "#ffffff" : color,
            rot: rnd() * TAU,
            vr: rr(-6, 6),
          });
        }
      } else {
        rt.skillAcc = 0;
      }
      if (pet.alive && pet.shield > 0) {
        rt.shieldAcc += dt * 2.4;
        const h = Math.max(50, rt.y - info.topY);
        const rx = clamp(info.width * 0.48, 38, pet.isBoss ? 76 : 66);
        while (rt.shieldAcc >= 1) {
          rt.shieldAcc -= 1;
          const a = rnd() * TAU;
          pushParticle({
            kind: "dot",
            x: rt.x + Math.cos(a) * rx * 0.92,
            y: info.topY + h * 0.52 + Math.sin(a) * h * 0.44,
            vx: rr(-8, 8),
            vy: rr(-34, -16),
            gravity: -10,
            drag: 0.6,
            age: 0,
            life: rr(0.4, 0.7),
            size: rr(2.6, 4.2),
            endSize: 1,
            color: rnd() < 0.5 ? "#bae6fd" : "#ffffff",
            rot: 0,
            vr: 0,
          });
        }
      } else {
        rt.shieldAcc = 0;
      }
    }

    // ---- cập nhật hạt
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]!;
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }

    const revealCards = buildRevealCards(data.reveals, now);

    // ============================================================ VẼ
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(background, 0, 0);
    drawMotes(ctx, now);
    drawZone(ctx, data, now);
    drawRings(ctx, now);

    // ---- pets (y-sort, pet chết vẽ trước)
    const sorted = [...records].sort((a, b) => {
      if (a.pet.alive !== b.pet.alive) return a.pet.alive ? 1 : -1;
      return a.rt.y - b.rt.y;
    });
    for (const rec of sorted) {
      const { pet, rt, anim, scale, info } = rec;
      const color = PET_ELEMENT_COLOR[pet.element] ?? "#fde047";
      const breathe = pet.alive ? Math.sin(clock * 2.1 + rt.seed * 9) * 1.2 : 0;
      const shadowW = clamp(info.width * 0.36, 24, pet.isBoss ? 66 : 56);
      // bóng đổ mềm
      ctx.save();
      ctx.fillStyle = "rgba(84,36,12,0.16)";
      ctx.beginPath();
      ctx.ellipse(rt.x, rt.y + 3, shadowW * 1.24, shadowW * 0.42, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = pet.alive ? "rgba(60,24,8,0.34)" : "rgba(60,24,8,0.22)";
      ctx.beginPath();
      ctx.ellipse(rt.x, rt.y + 2, shadowW * 0.86, shadowW * 0.29, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      // hào quang nền
      if (pet.alive && pet.skillFlash) {
        drawSkillAura(ctx, rt, now, color);
      } else if (pet.alive && pet.isBoss) {
        ctx.save();
        ctx.strokeStyle = "rgba(255,214,120,0.5)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(rt.x, rt.y - 1, 64 + Math.sin(clock * 3 + rt.seed) * 3, 22, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      if (anim) {
        const alpha = pet.alive ? 1 : clamp(0.88 - Math.max(0, now - rt.deadAt - 1400) / 6000, 0.58, 0.88);
        const localMs = pet.alive
          ? Math.max(0, now - rt.animStart)
          : Math.min(Math.max(0, now - rt.animStart), Math.max(0, anim.total - 1));
        const hitShake = pet.alive && now < rt.hurtUntil ? Math.sin(now / 17) * 2.4 : 0;
        drawSprite(ctx, anim, localMs, rt.x + hitShake, rt.y + breathe, scale, rt.facing === -1, alpha);
      } else {
        // fallback khi sheet đang tải
        ctx.save();
        ctx.globalAlpha = pet.alive ? 0.95 : 0.6;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(rt.x, rt.y - 46, 40, 46, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(40,16,8,0.8)";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }

      // vòng khiên
      if (pet.alive && pet.shield > 0) {
        const h = Math.max(56, rt.y - info.topY);
        const rx = clamp(info.width * 0.48, 38, pet.isBoss ? 78 : 68);
        drawShieldBubble(ctx, rt.x, info.topY + h * 0.52, rx, clamp(h * 0.58, 42, 88), now, color);
      }
    }

    // ---- hạt + chữ bay
    drawParticles(ctx);
    drawFloats(ctx, now);

    // ---- camera cận cảnh / spotlight kỹ năng (nếu snapshot yêu cầu)
    if (data.camera && now <= data.camera.until) {
      const target = runtimes.get(data.camera.targetId);
      if (target) {
        const fade = clamp((data.camera.until - now) / 500, 0, 1);
        const cx = target.x;
        const cy = target.y - 60;
        ctx.save();
        ctx.globalAlpha = fade;
        const g = ctx.createRadialGradient(cx, cy, 78, cx, cy, 360);
        g.addColorStop(0, "rgba(22,9,30,0)");
        g.addColorStop(0.5, "rgba(22,9,30,0.12)");
        g.addColorStop(1, "rgba(18,7,26,0.66)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
        ctx.strokeStyle = data.camera.mode === "skill" ? "#fde68a" : "#ffffff";
        ctx.globalAlpha = fade * 0.9;
        ctx.lineWidth = 3;
        ctx.setLineDash([13, 9]);
        ctx.lineDashOffset = -now / 50;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 112, 96, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    // ---- nhãn + thanh máu (đội hình đã chừa dải riêng nên không đè nhau / không đè HUD) + thẻ gacha
    const plateRects = drawPlates(ctx, data, infos, plateMetrics);
    drawRevealCards(ctx, revealCards, now);

    // ---- hiệu ứng phía server (bong bóng số nổi bật, bám theo vị trí pet trong đội hình)
    drawServerFx(ctx, snap.fx, data, now, plateRects);
  };

  return render;
};



