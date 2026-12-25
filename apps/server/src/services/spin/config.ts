import { DEFAULT_SPIN_ARENA, DEFAULT_SPIN_ROUNDS, DEFAULT_SPIN_TIKTOK } from "@vlg/shared";
import type {
  SpinArenaConfig,
  SpinBuffDef,
  SpinConfigDocument,
  SpinGiftMapping,
  SpinPublicBuff,
  SpinPublicConfig,
  SpinPublicTop,
  SpinRoundsConfig,
  SpinSettings,
  SpinTikTokConfig,
  SpinTopType,
} from "@vlg/shared";

/** Bỏ dấu, viết thường và chuẩn hoá dấu câu để tên quà khớp ổn định. */
export const normalizeKey = (name: string): string => {
  let s = String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/đ/g, "d");
  s = s.normalize("NFD").replace(/\p{Mn}/gu, "");
  return s
    .replace(/[_-]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
};

export const deepMerge = <T extends Record<string, unknown>>(base: T, override: Record<string, unknown> | undefined): T => {
  const out: Record<string, unknown> = structuredClone(base);
  for (const [key, value] of Object.entries(override ?? {})) {
    const current = out[key];
    if (value && typeof value === "object" && !Array.isArray(value) && current && typeof current === "object" && !Array.isArray(current)) {
      out[key] = deepMerge(current as Record<string, unknown>, value as Record<string, unknown>);
    } else {
      out[key] = value;
    }
  }
  return out as T;
};

/** Ảnh chụp cấu hình bất biến dùng cho một tick game. */
export class GameConfig {
  public readonly raw: SpinConfigDocument;
  public readonly tops: Record<string, SpinTopType>;
  public readonly buffs: Record<string, SpinBuffDef>;
  public readonly gifts: SpinGiftMapping[];
  public readonly rounds: SpinRoundsConfig;
  public readonly arena: SpinArenaConfig;
  public readonly tiktok: SpinTikTokConfig;

  constructor(document: SpinConfigDocument) {
    this.raw = document;
    this.tops = Object.fromEntries(
      (document.tops ?? []).filter((t) => t.enabled !== false).map((t) => [String(t.key), t]),
    );
    this.buffs = Object.fromEntries(
      (document.buffs ?? []).filter((b) => b.enabled !== false).map((b) => [String(b.key), b]),
    );
    this.gifts = [...(document.gifts ?? [])]
      .filter((g) => g.enabled !== false)
      .sort((a, b) => Number(a.coins ?? 0) - Number(b.coins ?? 0));
    const settings = (document.settings ?? {}) as Partial<SpinSettings>;
    this.rounds = deepMerge(DEFAULT_SPIN_ROUNDS, settings.rounds);
    this.arena = deepMerge(DEFAULT_SPIN_ARENA, settings.arena);
    this.tiktok = deepMerge(DEFAULT_SPIN_TIKTOK, settings.tiktok);
  }

  public top(key: string): SpinTopType | undefined {
    return this.tops[key];
  }

  public buff(key: string): SpinBuffDef | undefined {
    return this.buffs[key];
  }

  public findGift(name: string): SpinGiftMapping | undefined {
    const wanted = normalizeKey(name);
    return this.gifts.find(
      (gift) => normalizeKey(gift.gift_name) === wanted || normalizeKey(gift.gift_key) === wanted,
    );
  }

  public topKeysByFamily(family: string): string[] {
    return Object.keys(this.tops).filter((key) => this.tops[key]?.family === family);
  }

  public publicTops(): SpinPublicTop[] {
    return Object.values(this.tops).map((t) => ({
      key: t.key,
      name: t.name ?? t.key,
      family: t.family ?? "balance",
      stats: t.stats,
      design: t.design,
    }));
  }

  public publicBuffs(): SpinPublicBuff[] {
    return Object.values(this.buffs).map((b) => ({
      key: b.key,
      name: b.name ?? b.key,
      duration: Number(b.duration ?? 10),
      color: b.color ?? "#ffcc00",
      stack_rule: b.stack_rule ?? "refresh",
    }));
  }

  public publicView(): SpinPublicConfig {
    return {
      tops: this.publicTops(),
      buffs: this.publicBuffs(),
      arena: this.arena,
      rounds: this.rounds,
    };
  }
}
