/** Danh mục quà mặc định (giá trị tính bằng xu). Tier suy ra từ giá trị đã chốt. */
export const DEFAULT_GIFT_CATALOG: Record<string, number> = {
  rose: 1,
  "ice cream": 5,
  fireworks: 25,
  rainbow: 60,
  "lucky cat": 100,
  ufo: 200,
  meteor: 350,
  dragon: 500,
};

export const DEFAULT_GIFT_ALIASES: Record<string, string> = {
  "hoa hong": "rose",
  kem: "ice cream",
  "kem que": "ice cream",
  snow: "ice cream",
  "phao hoa": "fireworks",
  "cau vong": "rainbow",
  "meo may man": "lucky cat",
  "meo than tai": "lucky cat",
  "dia bay": "ufo",
  "flying saucer": "ufo",
  "thien thach": "meteor",
  "sao bang": "meteor",
  "rong lua": "dragon",
  rong: "dragon",
  "fire dragon": "dragon",
};

/** Chuẩn hoá tên quà: bỏ dấu tiếng Việt, gộp khoảng trắng (tương đương unicodedata của bản Python). */
export const normalizeGiftKey = (name: string): string => {
  let value = String(name ?? "").trim().toLowerCase().replace(/đ/g, "d");
  value = value.normalize("NFD").replace(/\p{Mn}/gu, "");
  return value
    .replace(/[_-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
};

export const defaultGiftValue = (name: string): number | null => {
  const normalized = normalizeGiftKey(name);
  const key = DEFAULT_GIFT_ALIASES[normalized] ?? normalized;
  return DEFAULT_GIFT_CATALOG[key] ?? null;
};

export type GiftEffect = "small" | "medium" | "large";

export const resolveGiftEffect = (value: number, quantity: number): GiftEffect => {
  if (value >= 100 || quantity >= 10) return "large";
  if (value >= 10 || quantity >= 3) return "medium";
  return "small";
};

export const giftTierMultiplier = (effect: string): number => {
  if (effect === "large") return 2;
  if (effect === "medium") return 1.5;
  return 1;
};
