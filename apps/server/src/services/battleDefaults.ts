import { buildDefaultKeywords, getProvince } from "@vlg/province-data";
import { DEFAULT_SCORING } from "@vlg/shared";
import type { BattleConfig } from "@vlg/shared";

export const makeBattleConfig = (
  provinceAId: string,
  provinceBId: string,
  overrides: Partial<BattleConfig> = {},
): BattleConfig => {
  const a = getProvince(provinceAId);
  const b = getProvince(provinceBId);
  if (!a || !b) throw new Error("Tỉnh không tồn tại trong dữ liệu lịch sử 63 đơn vị.");
  if (a.id === b.id) throw new Error("Hai đội phải là hai tỉnh khác nhau.");
  return {
    durationSec: 600,
    overtimeSec: 60,
    targetScore: null,
    autoSpotlight: true,
    theme: "heritage",
    ...overrides,
    teamA: { provinceId: a.id, keywords: overrides.teamA?.keywords ?? buildDefaultKeywords(a) },
    teamB: { provinceId: b.id, keywords: overrides.teamB?.keywords ?? buildDefaultKeywords(b) },
    scoring: { ...DEFAULT_SCORING, ...(overrides.scoring ?? {}) },
  };
};
