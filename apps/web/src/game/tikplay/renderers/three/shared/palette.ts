import * as THREE from "three";

/**
 * Bảng màu "đồ chơi" dùng chung cho các game 3D TikPlay:
 * bão hoà, tươi, độ tương phản cao trên nền tối.
 */
export const TOY_PALETTE = {
  // Nền / trời
  skyTop: 0x7cc8ff,
  skyBottom: 0xffe8c2,
  midnight: 0x141a33,
  ink: 0x1b1f3b,

  // Màu chính
  red: 0xef4444,
  orange: 0xff8c1a,
  yellow: 0xffd23f,
  gold: 0xffc93c,
  lime: 0x84cc16,
  green: 0x3ddc84,
  grass: 0x49c46a,
  grassDark: 0x2f9e55,
  mint: 0x5eead4,
  cyan: 0x22d3ee,
  sky: 0x38bdf8,
  blue: 0x3b82f6,
  indigo: 0x6366f1,
  purple: 0x8b5cf6,
  violet: 0xa855f7,
  pink: 0xff6fb5,
  rose: 0xfb7185,

  // Vật liệu / địa hình
  white: 0xffffff,
  cream: 0xfff4dc,
  sand: 0xf4d58d,
  desert: 0xf59e42,
  stone: 0x94a3b8,
  metal: 0xb8c7d9,
  wood: 0xc98a4b,
  woodDark: 0x8b5a2b,
  asphalt: 0x3d4459,
  snow: 0xf2f7ff,
  ice: 0xbfe6ff,
  pine: 0x1f8a70,
  leaf: 0x34d399,
} as const;

export type ToyColor = (typeof TOY_PALETTE)[keyof typeof TOY_PALETTE];

/** Tạo THREE.Color từ hex/number/string/Color (không tái sử dụng object đầu vào). */
export const toColor = (value: THREE.ColorRepresentation): THREE.Color =>
  value instanceof THREE.Color ? value.clone() : new THREE.Color(value);

/** Trộn hai màu, t = 0 → a, t = 1 → b. */
export const mixColors = (a: THREE.ColorRepresentation, b: THREE.ColorRepresentation, t: number): THREE.Color => {
  const k = Math.min(1, Math.max(0, t));
  return new THREE.Color(a).lerp(new THREE.Color(b), k);
};

/** Làm sáng (amount > 0) hoặc tối (amount < 0) màu theo HSL, trả về màu mới. */
export const shadeColor = (color: THREE.ColorRepresentation, amount: number): THREE.Color => {
  const out = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  out.getHSL(hsl);
  out.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)));
  return out;
};

/** Đổi sang chuỗi CSS hex (#rrggbb) - tiện cho LabelLayer 2D. */
export const toCssColor = (color: THREE.ColorRepresentation): string => `#${new THREE.Color(color).getHexString()}`;
