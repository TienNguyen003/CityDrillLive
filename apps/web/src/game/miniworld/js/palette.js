// Shared art-direction palette & math helpers for THẾ GIỚI MINI LIVE.
// One cohesive, bright-but-not-garish pixel-art palette used by effects,
// lighting, UI ribbons and procedural pixel details.

export const PALETTE = {
  // Nature
  grass: '#6ecb63',
  grassDeep: '#3f9a4e',
  leaf: '#3fae5a',
  leafLight: '#7fe07a',
  leafDeep: '#2b7d46',
  autumn: '#ff9a52',
  autumnDeep: '#d9642e',
  water: '#5cc0f0',
  waterDeep: '#2f8ed6',
  waterLight: '#bfeaff',
  sand: '#f2d9a0',
  soil: '#b07645',
  wood: '#b0774a',
  woodDark: '#6e4526',
  stone: '#c6ccd8',
  stoneDark: '#7c8598',

  // Accents / rewards
  gold: '#ffd86b',
  goldDeep: '#e8a33d',
  coral: '#ff8b6b',
  pink: '#ff7aa8',
  pinkLight: '#ffb3d1',
  sky: '#8be9ff',
  lime: '#9dff8a',
  violet: '#b388eb',
  cream: '#fff7d6',
  white: '#ffffff',

  // UI ink
  ink: '#0e2016',
  inkSoft: '#12301f',
  inkBlue: '#0c1a2e',
  creamDim: '#fff4b8',
};

export const GIFT_COLORS = {
  small: [PALETTE.gold, PALETTE.pinkLight, PALETTE.cream, PALETTE.sky],
  medium: [PALETTE.gold, PALETTE.pink, PALETTE.sky, PALETTE.lime, PALETTE.cream],
  large: [PALETTE.gold, PALETTE.pink, PALETTE.sky, PALETTE.lime, PALETTE.coral, PALETTE.violet, PALETTE.white],
};

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smooth(t) {
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t) {
  const u = 1 - t;
  return 1 - u * u * u;
}

export function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

// Deterministic pseudo-random from integer-ish inputs (0..1).
export function hash2(x, y, salt = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Convert [r,g,b] or '#rrggbb' to {r,g,b}
export function toRgb(c) {
  if (Array.isArray(c)) return { r: c[0], g: c[1], b: c[2] };
  const hex = String(c).replace('#', '');
  const n = parseInt(hex.length === 3 ? hex.split('').map((ch) => ch + ch).join('') : hex, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgba(c, a = 1) {
  const { r, g, b } = toRgb(c);
  return `rgba(${r},${g},${b},${a})`;
}
