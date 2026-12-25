import * as THREE from "three";

/**
 * Texture vẽ bằng Canvas cho Tank Clash 3D (không phụ thuộc file ảnh ngoài):
 * - Sân cỏ 2048px: vân cỏ sọc + (tuỳ chọn) vạch kẻ sân khi FBX không có sẵn vạch.
 * - 3 biển quảng cáo LED: TANK CLASH / JOIN THE BATTLE / TIKPLAY.
 * - Texture nền gradient cho scene.background.
 * - Chuyển texture palette của tank glTF thành bản "tintable" (xám sáng) để nhân màu từng xe.
 */

const FONT = 'Oswald, "Be Vietnam Pro", "Arial Black", Arial, sans-serif';

const makeTexture = (
  canvas: HTMLCanvasElement,
  options: { colorSpace?: THREE.ColorSpace; anisotropy?: number; flipY?: boolean; wrap?: THREE.Wrapping } = {},
): THREE.CanvasTexture => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.colorSpace ?? THREE.SRGBColorSpace;
  texture.flipY = options.flipY ?? true;
  texture.wrapS = options.wrap ?? THREE.ClampToEdgeWrapping;
  texture.wrapT = options.wrap ?? THREE.ClampToEdgeWrapping;
  texture.anisotropy = options.anisotropy ?? 1;
  texture.needsUpdate = true;
  return texture;
};

// ---------------------------------------------------------------------------
// Sân cỏ
// ---------------------------------------------------------------------------

export const PITCH_TEXTURE_W = 2048;
export const PITCH_TEXTURE_H = 1152;

export interface PitchTextureOptions {
  withLines: boolean;
  anisotropy?: number;
}

export const createPitchTexture = ({ withLines, anisotropy = 1 }: PitchTextureOptions): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = PITCH_TEXTURE_W;
  canvas.height = PITCH_TEXTURE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return makeTexture(canvas, { anisotropy });

  const W = PITCH_TEXTURE_W;
  const H = PITCH_TEXTURE_H;

  // Nền cỏ xanh bão hoà.
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, "#1e9b55");
  base.addColorStop(0.5, "#25b463");
  base.addColorStop(1, "#1a8c4c");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Sọc cắt cỏ dọc theo chiều dài sân (16 dải).
  const bands = 16;
  const bandW = W / bands;
  for (let i = 0; i < bands; i += 1) {
    if (i % 2 === 0) {
      ctx.fillStyle = "rgba(255,255,255,0.075)";
      ctx.fillRect(i * bandW, 0, bandW, H);
    } else {
      ctx.fillStyle = "rgba(0,32,16,0.09)";
      ctx.fillRect(i * bandW, 0, bandW, H);
    }
  }

  // Vân cỏ nhỏ (xác định để không nhấp nháy giữa các lần tải).
  let seed = 20261;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 5200; i += 1) {
    const x = random() * W;
    const y = random() * H;
    const len = 4 + random() * 10;
    ctx.fillStyle = random() > 0.5 ? `rgba(255,255,255,${0.03 + random() * 0.05})` : `rgba(0,40,20,${0.04 + random() * 0.06})`;
    ctx.fillRect(x, y, 2 + random() * 2, len);
  }

  // Viền tối nhẹ sát mép sân để tăng chiều sâu.
  const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,20,10,0.26)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  if (withLines) {
    ctx.strokeStyle = "rgba(248,250,252,0.94)";
    ctx.fillStyle = "rgba(248,250,252,0.94)";
    ctx.lineWidth = 10;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const m = 44;
    const left = m;
    const right = W - m;
    const top = m;
    const bottom = H - m;
    const midX = W / 2;
    const midY = H / 2;

    // Đường biên.
    ctx.strokeRect(left, top, right - left, bottom - top);
    // Đường giữa sân + vòng tròn giữa sân.
    ctx.beginPath();
    ctx.moveTo(midX, top);
    ctx.lineTo(midX, bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, midY, 172, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, midY, 12, 0, Math.PI * 2);
    ctx.fill();

    // Vòng cấm + khu cầu môn + chấm phạt đền + cung cấm địa.
    const boxH = 610;
    const boxW = 300;
    const goalAreaH = 270;
    const goalAreaW = 112;
    for (const side of [-1, 1] as const) {
      const goalX = side < 0 ? left : right;
      const boxX = side < 0 ? left : right - boxW;
      const goalAreaX = side < 0 ? left : right - goalAreaW;
      ctx.strokeRect(boxX, midY - boxH / 2, boxW, boxH);
      ctx.strokeRect(goalAreaX, midY - goalAreaH / 2, goalAreaW, goalAreaH);
      const spotX = goalX - side * 212;
      ctx.beginPath();
      ctx.arc(spotX, midY, 10, 0, Math.PI * 2);
      ctx.fill();
      // Cung cấm địa (phần nằm ngoài vòng cấm).
      ctx.beginPath();
      const start = side < 0 ? -Math.PI * 0.36 : Math.PI - Math.PI * 0.36;
      const end = side < 0 ? Math.PI * 0.36 : Math.PI + Math.PI * 0.36;
      ctx.arc(spotX, midY, 150, start, end, side > 0);
      ctx.stroke();
    }

    // Cung phạt góc.
    for (const [cx, cy, a0] of [
      [left, top, 0],
      [right, top, Math.PI / 2],
      [right, bottom, Math.PI],
      [left, bottom, -Math.PI / 2],
    ] as Array<[number, number, number]>) {
      ctx.beginPath();
      ctx.arc(cx, cy, 30, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  return makeTexture(canvas, { anisotropy });
};

// ---------------------------------------------------------------------------
// Biển quảng cáo LED
// ---------------------------------------------------------------------------

export type AdBoardKind = "tank" | "join" | "tikplay";

export const AD_TEXTURE_W = 896;
export const AD_TEXTURE_H = 224;

const drawLedDots = (ctx: CanvasRenderingContext2D, W: number, H: number): void => {
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = "#ffffff";
  for (let y = 12; y < H; y += 16) {
    for (let x = 12; x < W; x += 16) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
};

const drawBoardBorder = (ctx: CanvasRenderingContext2D, W: number, H: number, color: string, inner: string): void => {
  ctx.strokeStyle = color;
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = inner;
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, W - 44, H - 44);
};

const drawBoardText = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  text: string,
  fontSize: number,
  fill: string | CanvasGradient,
  stroke: string,
  strokeWidth: number,
): void => {
  ctx.save();
  ctx.font = `italic 900 ${fontSize}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, W / 2, H / 2 + fontSize * 0.04);
  ctx.fillStyle = fill;
  ctx.fillText(text, W / 2, H / 2 + fontSize * 0.04);
  ctx.restore();
};

export const createAdTexture = (kind: AdBoardKind, anisotropy = 1): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = AD_TEXTURE_W;
  canvas.height = AD_TEXTURE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return makeTexture(canvas, { anisotropy });
  const W = AD_TEXTURE_W;
  const H = AD_TEXTURE_H;

  if (kind === "tank") {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#052e16");
    bg.addColorStop(0.55, "#14532d");
    bg.addColorStop(1, "#052e16");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    drawLedDots(ctx, W, H);
    drawBoardBorder(ctx, W, H, "#f59e0b", "#fde68a");
    const gold = ctx.createLinearGradient(0, 50, 0, H - 50);
    gold.addColorStop(0, "#fef9c3");
    gold.addColorStop(0.5, "#fde047");
    gold.addColorStop(1, "#f59e0b");
    drawBoardText(ctx, W, H, "TANK CLASH", 112, gold, "#451a03", 12);
  } else if (kind === "join") {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#0c4a6e");
    bg.addColorStop(0.5, "#0ea5e9");
    bg.addColorStop(1, "#082f49");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    drawLedDots(ctx, W, H);
    drawBoardBorder(ctx, W, H, "#e0f2fe", "#7dd3fc");
    const white = ctx.createLinearGradient(0, 60, 0, H - 60);
    white.addColorStop(0, "#ffffff");
    white.addColorStop(1, "#bae6fd");
    drawBoardText(ctx, W, H, "JOIN THE BATTLE", 88, white, "#082f49", 11);
  } else {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#9a3412");
    bg.addColorStop(0.5, "#f59e0b");
    bg.addColorStop(1, "#b45309");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    drawLedDots(ctx, W, H);
    drawBoardBorder(ctx, W, H, "#fff7ed", "#fed7aa");
    drawBoardText(ctx, W, H, "TIKPLAY", 126, "#1c1917", "#fff7ed", 12);
  }

  return makeTexture(canvas, { anisotropy });
};

// ---------------------------------------------------------------------------
// Nền gradient + texture tintable cho tank
// ---------------------------------------------------------------------------

export const createBackdropTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return makeTexture(canvas, { colorSpace: THREE.SRGBColorSpace });
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#060d1e");
  g.addColorStop(0.38, "#0d1c3d");
  g.addColorStop(0.56, "#1a2c5e");
  g.addColorStop(0.68, "#0f1c3c");
  g.addColorStop(1, "#050912");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 512);
  // Quầng sáng ấm phía đường chân trời (đèn sân hắt lên).
  const glow = ctx.createRadialGradient(4, 300, 0, 4, 300, 150);
  glow.addColorStop(0, "rgba(255,196,120,0.35)");
  glow.addColorStop(1, "rgba(255,196,120,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 150, 8, 300);
  return makeTexture(canvas, { colorSpace: THREE.SRGBColorSpace });
};

/** Quầng sáng tròn mềm (trắng ở lõi) dùng cho flash nổ / quầng hố đen (additive billboard). */
export const createGlowTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.22, "rgba(255,255,255,0.86)");
    g.addColorStop(0.48, "rgba(255,255,255,0.32)");
    g.addColorStop(0.76, "rgba(255,255,255,0.08)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return makeTexture(canvas, { colorSpace: THREE.SRGBColorSpace });
};

/**
 * Đĩa tối cho hố đen (normal blend, nằm ngang): tâm đen đặc, mép chuyển tím mờ dần
 * kèm vài vệt xoáy để "khoét" nền cỏ bên dưới các vòng additive.
 */
export const createVoidTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(3,1,10,1)");
    g.addColorStop(0.3, "rgba(6,2,18,1)");
    g.addColorStop(0.44, "rgba(20,6,52,0.96)");
    g.addColorStop(0.6, "rgba(58,18,128,0.62)");
    g.addColorStop(0.78, "rgba(110,48,220,0.24)");
    g.addColorStop(1, "rgba(60,20,140,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Vệt xoáy tím nhạt.
    ctx.save();
    ctx.translate(128, 128);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (let arm = 0; arm < 4; arm += 1) {
      ctx.save();
      ctx.rotate((arm * Math.PI) / 2 + 0.35);
      ctx.beginPath();
      for (let s = 0; s <= 12; s += 1) {
        const t = s / 12;
        const radius = 34 + t * 72;
        const angle = t * 2.1;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(176,120,255,0.2)";
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  return makeTexture(canvas, { colorSpace: THREE.SRGBColorSpace });
};

/**
 * Biến texture palette của ArmTank thành texture xám sáng (0.52..0.96) để nhân với
 * màu từng xe (instanceColor) mà vẫn giữ chi tiết vùng UV gốc.
 */
export const createTintableTexture = (source: THREE.Texture | null): THREE.CanvasTexture | null => {
  if (!source) return null;
  try {
    const image = source.image as CanvasImageSource & { width?: number; height?: number };
    const width = Math.max(1, Math.round((image.width as number | undefined) ?? 512));
    const height = Math.max(1, Math.round((image.height as number | undefined) ?? 512));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const v = Math.round(132 + luma * 112);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
    ctx.putImageData(pixels, 0, 0);
    const texture = makeTexture(canvas, {
      colorSpace: THREE.SRGBColorSpace,
      flipY: source.flipY,
      wrap: source.wrapS,
    });
    texture.wrapT = source.wrapT;
    texture.magFilter = source.magFilter;
    texture.minFilter = source.minFilter;
    return texture;
  } catch {
    return null;
  }
};
