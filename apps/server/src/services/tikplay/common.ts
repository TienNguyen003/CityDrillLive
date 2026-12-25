import type {
  LivestreamEvent,
  TikplayFeedEntry,
  TikplayFx,
  TikplaySpamSettings,
  TikplayStats,
  TikplayViewer,
} from "@vlg/shared";

export interface ViewerRecord {
  id: string;
  name: string;
  avatar: string | null;
  color: string;
  joinedAt: number;
  actions: number;
  points: number;
  isBot: boolean;
  lastActionAt: number;
  windowStart: number;
  windowCount: number;
  /** Thời điểm hết hồi chiêu theo rule id. */
  cooldowns: Map<string, number>;
}

export const emptyStats = (): TikplayStats => ({
  events: 0,
  actions: 0,
  gifts: 0,
  giftValue: 0,
  comments: 0,
  likes: 0,
  follows: 0,
  shares: 0,
  viewers: 0,
});

export const toPublicViewer = (viewer: ViewerRecord): TikplayViewer => ({
  id: viewer.id,
  name: viewer.name,
  avatar: viewer.avatar,
  color: viewer.color,
  joinedAt: viewer.joinedAt,
  actions: viewer.actions,
  points: viewer.points,
  isBot: viewer.isBot || undefined,
});

export const VIEWER_COLORS = [
  "#f97316",
  "#38bdf8",
  "#a3e635",
  "#f472b6",
  "#facc15",
  "#2dd4bf",
  "#c084fc",
  "#fb7185",
  "#60a5fa",
  "#4ade80",
  "#fbbf24",
  "#e879f9",
];

export const hashString = (input: string): number => {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

export const colorForName = (name: string): string => VIEWER_COLORS[hashString(name) % VIEWER_COLORS.length]!;

export const BOT_NAMES = [
  "Bé Bông",
  "Cà Rốt",
  "Mèo Mun",
  "Sóc Nhỏ",
  "Gấu Bông",
  "Vịt Vàng",
  "Cá Heo",
  "Nấm Lùn",
  "Táo Đỏ",
  "Bánh Bao",
  "Kem Dâu",
  "Panda",
  "Cún Con",
  "Thỏ Ngọc",
  "Ong Mật",
  "Rùa Nhanh",
  "Cáo Lửa",
  "Ếch Xanh",
  "Chuột Bạc",
  "Hổ Con",
];

export const rand = (min: number, max: number): number => min + Math.random() * (max - min);
export const randInt = (min: number, max: number): number => Math.floor(rand(min, max + 1));
export const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const shortId = (prefix: string): string => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const viewerFromEvent = (event: LivestreamEvent): ViewerRecord => ({
  id: event.viewerId,
  name: event.viewerName,
  avatar: event.avatar ?? null,
  color: colorForName(event.viewerName),
  joinedAt: Date.now(),
  actions: 0,
  points: 0,
  isBot: false,
  lastActionAt: 0,
  windowStart: 0,
  windowCount: 0,
  cooldowns: new Map(),
});

export const makeBot = (name: string): ViewerRecord => ({
  id: `bot_${hashString(name).toString(36)}`,
  name,
  avatar: null,
  color: colorForName(name),
  joinedAt: Date.now(),
  actions: 0,
  points: 0,
  isBot: true,
  lastActionAt: 0,
  windowStart: 0,
  windowCount: 0,
  cooldowns: new Map(),
});

/**
 * Giới hạn spam theo người xem: khoảng cách tối thiểu, cửa sổ trượt 60 giây
 * và hồi chiêu riêng của từng luật. Trả lý do khi bị chặn để feed hiển thị.
 */
export const checkSpam = (
  viewer: ViewerRecord,
  spam: TikplaySpamSettings,
  ruleId: string,
  isGift: boolean,
  now: number,
): { ok: true } | { ok: false; reason: string } => {
  const cooldownUntil = viewer.cooldowns.get(ruleId) ?? 0;
  if (now < cooldownUntil) return { ok: false, reason: "hồi chiêu" };

  const minInterval = isGift ? Math.max(60, Math.floor(spam.minActionIntervalMs / 4)) : spam.minActionIntervalMs;
  if (now - viewer.lastActionAt < minInterval) return { ok: false, reason: "gửi quá nhanh" };

  if (now - viewer.windowStart > 60_000) {
    viewer.windowStart = now;
    viewer.windowCount = 0;
  }
  if (viewer.windowCount >= spam.maxActionsPerUserPerMinute) return { ok: false, reason: "vượt giới hạn mỗi phút" };
  return { ok: true };
};

export const consumeSpam = (viewer: ViewerRecord, ruleId: string, cooldownSec: number, now: number): void => {
  viewer.lastActionAt = now;
  if (now - viewer.windowStart > 60_000) {
    viewer.windowStart = now;
    viewer.windowCount = 0;
  }
  viewer.windowCount += 1;
  viewer.actions += 1;
  if (cooldownSec > 0) viewer.cooldowns.set(ruleId, now + cooldownSec * 1000);
};

export type FeedExtra = Partial<Omit<TikplayFeedEntry, "id" | "ts" | "kind" | "viewerName" | "text">>;

export type FxPush = Omit<TikplayFx, "id" | "bornAt"> & { id?: string; bornAt?: number };
