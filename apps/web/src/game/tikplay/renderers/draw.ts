export type Ctx = CanvasRenderingContext2D;

export const WORLD_W = 1280;
export const WORLD_H = 720;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInCubic = (t: number): number => Math.pow(clamp(t, 0, 1), 3);
export const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/** Làm mượt một giá trị theo khung hình để bù snapshot chỉ về ~8 lần/giây. */
export const smooth = (cache: Map<string, number>, key: string, target: number, factor = 0.2): number => {
  const current = cache.get(key);
  const next = current === undefined ? target : current + (target - current) * factor;
  cache.set(key, next);
  return next;
};

/** Làm mượt góc theo đường ngắn nhất (tránh xoay 359°). */
export const smoothAngle = (cache: Map<string, number>, key: string, target: number, factor = 0.25): number => {
  const current = cache.get(key);
  if (current === undefined) {
    cache.set(key, target);
    return target;
  }
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const next = current + diff * factor;
  cache.set(key, next);
  return next;
};

export const clearSmooth = (cache: Map<string, number>, keep?: (key: string) => boolean): void => {
  if (!keep) {
    cache.clear();
    return;
  }
  for (const key of [...cache.keys()]) if (!keep(key)) cache.delete(key);
};

export const hexToRgba = (hex: string, alpha: number): string => {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
};

export const shade = (hex: string, amount: number): string => {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const channels = [0, 2, 4].map((offset) => parseInt(clean.slice(offset, offset + 2), 16));
  const mixed = channels.map((value) => Math.round(clamp(value + amount, 0, 255)));
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
};

export const roundedRect = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

export const polygon = (ctx: Ctx, points: Array<[number, number]>): void => {
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
};

export const hexagon = (ctx: Ctx, x: number, y: number, radius: number): void => {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    points.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
  }
  polygon(ctx, points);
};

export const star = (ctx: Ctx, x: number, y: number, radius: number, points = 5, inner = 0.45): void => {
  const list: Array<[number, number]> = [];
  for (let i = 0; i < points * 2; i++) {
    const angle = (Math.PI / points) * i - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * inner;
    list.push([x + Math.cos(angle) * r, y + Math.sin(angle) * r]);
  }
  polygon(ctx, list);
};

export const heartPath = (ctx: Ctx, x: number, y: number, size: number): void => {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.3);
  ctx.bezierCurveTo(x, y - size * 0.25, x - size, y - size * 0.25, x - size, y + size * 0.2);
  ctx.bezierCurveTo(x - size, y + size * 0.65, x, y + size, x, y + size * 1.15);
  ctx.bezierCurveTo(x, y + size, x + size, y + size * 0.65, x + size, y + size * 0.2);
  ctx.bezierCurveTo(x + size, y - size * 0.25, x, y - size * 0.25, x, y + size * 0.3);
  ctx.closePath();
};

export interface TextStyle {
  size?: number;
  weight?: number | string;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  shadow?: boolean;
  shadowColor?: string;
  maxWidth?: number;
  family?: string;
}

export const text = (ctx: Ctx, value: string, x: number, y: number, style: TextStyle = {}): void => {
  const size = style.size ?? 14;
  ctx.save();
  ctx.font = `${style.weight ?? 700} ${size}px ${style.family ?? '"Be Vietnam Pro", system-ui, sans-serif'}`;
  ctx.textAlign = style.align ?? "center";
  ctx.textBaseline = style.baseline ?? "middle";
  if (style.shadow !== false) {
    ctx.shadowColor = style.shadowColor ?? "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
  }
  ctx.fillStyle = style.color ?? "#ffffff";
  if (style.maxWidth) ctx.fillText(value, x, y, style.maxWidth);
  else ctx.fillText(value, x, y);
  ctx.restore();
};

export const bar = (
  ctx: Ctx,
  x: number,
  y: number,
  width: number,
  height: number,
  pct: number,
  color: string,
  background = "rgba(0,0,0,0.5)",
): void => {
  roundedRect(ctx, x, y, width, height, height / 2);
  ctx.fillStyle = background;
  ctx.fill();
  const w = Math.max(0, Math.min(1, pct)) * width;
  if (w > 0.5) {
    roundedRect(ctx, x, y, w, height, height / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
};

const avatarCache = new Map<string, HTMLImageElement | "loading" | "error">();

export const avatarImage = (url: string): HTMLImageElement | null => {
  const cached = avatarCache.get(url);
  if (cached === "error") return null;
  if (cached && cached !== "loading") return cached.complete && cached.naturalWidth > 0 ? cached : null;
  if (cached === "loading") return null;
  avatarCache.set(url, "loading");
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = () => avatarCache.set(url, image);
  image.onerror = () => avatarCache.set(url, "error");
  image.src = url;
  return null;
};

export const drawAvatar = (
  ctx: Ctx,
  x: number,
  y: number,
  radius: number,
  name: string,
  url: string | null,
  ring = "#ffffff",
): void => {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = ring;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, radius - 1.5, 0, Math.PI * 2);
  ctx.clip();
  const image = url ? avatarImage(url) : null;
  if (image) {
    ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
  } else {
    const palette = ["#f97316", "#38bdf8", "#a3e635", "#f472b6", "#facc15", "#2dd4bf", "#c084fc"];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    ctx.fillStyle = palette[hash % palette.length]!;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    text(ctx, (name.trim()[0] ?? "?").toUpperCase(), x, y + 0.5, { size: radius * 1.15, color: "#ffffff", shadow: false });
  }
  ctx.restore();
};

export const drawNameTag = (
  ctx: Ctx,
  x: number,
  y: number,
  name: string,
  color: string,
  options: { size?: number; maxWidth?: number; background?: boolean } = {},
): void => {
  const size = options.size ?? 11;
  const maxWidth = options.maxWidth ?? 110;
  ctx.save();
  ctx.font = `700 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;
  const width = Math.min(maxWidth, ctx.measureText(name).width + 12);
  if (options.background !== false) {
    roundedRect(ctx, x - width / 2, y - size * 0.75, width, size * 1.5, size * 0.6);
    ctx.fillStyle = hexToRgba(color, 0.9);
    ctx.fill();
  }
  text(ctx, name, x, y + 0.5, { size, maxWidth: width - 8, shadow: false, color: "#ffffff" });
  ctx.restore();
};

export const explosion = (ctx: Ctx, x: number, y: number, radius: number, progress: number, color = "#f97316"): void => {
  const p = clamp(progress, 0, 1);
  const r = radius * easeOutCubic(p);
  const alpha = 1 - p;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  gradient.addColorStop(0, `rgba(255,255,235,${alpha})`);
  gradient.addColorStop(0.35, hexToRgba(color, alpha * 0.9));
  gradient.addColorStop(0.75, hexToRgba(color, alpha * 0.35));
  gradient.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.6})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r * 0.9), 0, Math.PI * 2);
  ctx.stroke();
};

export const sparkle = (ctx: Ctx, x: number, y: number, radius: number, color: string, time: number): void => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time / 400);
  star(ctx, 0, 0, radius, 4, 0.32);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
};

export const shadowEllipse = (ctx: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.5): void => {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, rx);
  gradient.addColorStop(0, `rgba(0,0,0,${alpha})`);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

export const drawFxLayer = (ctx: Ctx, fx: Array<{ id: string; x: number; y: number; color: string; label?: string; bornAt: number; ttl: number; kind: string }>, now: number): void => {
  for (const effect of fx) {
    const p = (now - effect.bornAt) / Math.max(1, effect.ttl);
    if (p < 0 || p > 1) continue;
    const alpha = 1 - p;
    const x = effect.x;
    const y = effect.y - p * 34;
    if (effect.kind.includes("hit") || effect.kind === "punch") {
      sparkle(ctx, x, y, 14 * (1 - p) + 4, effect.color, now);
    }
    if (effect.label) {
      ctx.save();
      ctx.globalAlpha = alpha;
      text(ctx, effect.label, x, y, { size: 15, color: effect.color, weight: 800 });
      ctx.restore();
    }
  }
};
