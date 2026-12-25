import { PROVINCES } from "@vlg/province-data";
import type { TerritoryConfig, TerritoryEdition, TerritoryTeamDef } from "@vlg/shared";
import configJson from "./config.json" with { type: "json" };
import countriesJson from "./teams.countries.json" with { type: "json" };
import provinceTeamsJson from "./teams.provinces.json" with { type: "json" };

/** Cấu hình mặc định của Territory War - đọc từ config.json, không hard-code trong engine. */
export const TERRITORY_DEFAULT_CONFIG = configJson as unknown as TerritoryConfig;

/**
 * 12 màu chọn tay, xếp theo vòng hue: khác tông rõ rệt, độ sáng tương đương,
 * hơi dịu (không bão hoà tối đa) để 12 đội cùng nhìn được trên nền tối.
 */
export const TERRITORY_PALETTE: string[] = [
  "#e0685e", // đỏ san hô
  "#e08a52", // cam đất
  "#d9b44f", // vàng nghệ
  "#a8be55", // xanh ô liu
  "#6fbf6b", // xanh lá
  "#4fbfa0", // xanh ngọc
  "#4fb6ce", // xanh cyan
  "#5a8dda", // xanh dương
  "#7468d6", // xanh tím
  "#a567cf", // tím
  "#d067b0", // hồng
  "#dd6a87", // đỏ hồng
];

const hueOf = (hex: string): number => {
  const clean = hex.replace("#", "");
  const n = Number.parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

/**
 * Gán màu cho n đội sao cho các hue trải đều vòng tròn màu (không ngẫu nhiên).
 * Mỗi đội nhận màu gần nhất với hue lý tưởng i*360/n.
 */
export const assignTeamColors = (count: number, palette: string[] = TERRITORY_PALETTE): string[] => {
  const n = Math.max(0, Math.min(count, palette.length));
  const used = new Set<number>();
  const result: string[] = [];
  for (let i = 0; i < n; i++) {
    const target = (i * 360) / n;
    let best = -1;
    let bestDistance = Infinity;
    for (let j = 0; j < palette.length; j++) {
      if (used.has(j)) continue;
      const raw = Math.abs(hueOf(palette[j]!) - target);
      const distance = Math.min(raw, 360 - raw);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = j;
      }
    }
    if (best < 0) break;
    used.add(best);
    result.push(palette[best]!);
  }
  return result;
};

const PROVINCE_CODE = new Map<string, string>(
  (provinceTeamsJson.teams as Array<{ provinceId: string; code: string }>).map((t) => [t.provinceId, t.code]),
);

/** Đội tỉnh thành: tái dùng bộ dữ liệu 63 tỉnh đã có, bổ sung mã ngắn từ teams.provinces.json. */
export const TERRITORY_TEAMS_PROVINCES: TerritoryTeamDef[] = PROVINCES.map((p) => ({
  id: p.id,
  edition: "provinces",
  code: PROVINCE_CODE.get(p.id) ?? p.id.slice(0, 3).toUpperCase(),
  name: p.name,
  region: p.region,
  color: p.primary_color,
  secondaryColor: p.secondary_color,
  aliases: Array.from(new Set([p.name, ...p.aliases])),
  flagUrl: null,
}));

interface CountryRow {
  id: string;
  code: string;
  name: string;
  nameEn: string;
  iso2: string;
  /** URL cờ public domain (hoặc mã ISO) - thiếu thì suy ra từ iso2. */
  flag?: string;
  color: string;
  secondaryColor: string;
  aliases: string[];
}

/** Đội quốc gia: cờ public domain từ FlagCDN; client tự vẽ huy hiệu dự phòng khi ảnh lỗi. */
export const TERRITORY_TEAMS_COUNTRIES: TerritoryTeamDef[] = (countriesJson.teams as CountryRow[]).map((c) => ({
  id: c.id,
  edition: "countries",
  code: c.code,
  name: c.name,
  region: c.nameEn,
  color: c.color,
  secondaryColor: c.secondaryColor,
  aliases: Array.from(new Set([c.name, c.nameEn, ...c.aliases])),
  flagUrl: c.flag ?? `https://flagcdn.com/w160/${c.iso2}.png`,
}));

export const TERRITORY_TEAMS: Record<TerritoryEdition, TerritoryTeamDef[]> = {
  provinces: TERRITORY_TEAMS_PROVINCES,
  countries: TERRITORY_TEAMS_COUNTRIES,
};

export const TERRITORY_EDITION_INFO: Record<TerritoryEdition, { label: string; description: string }> = {
  provinces: {
    label: "Tỉnh thành",
    description: "63 tỉnh/thành cũ - chọn 2 đến 12 đội mỗi trận.",
  },
  countries: {
    label: "Quốc gia",
    description: "40 quốc gia phổ biến - cờ public domain, huy hiệu dự phòng.",
  },
};

export const getTerritoryTeams = (edition: TerritoryEdition): TerritoryTeamDef[] =>
  TERRITORY_TEAMS[edition] ?? [];

export const getTerritoryTeam = (edition: TerritoryEdition, id: string): TerritoryTeamDef | undefined =>
  getTerritoryTeams(edition).find((t) => t.id === id);

/**
 * Đa giác thô hình chữ S của Việt Nam (toạ độ chuẩn hoá 0..1, gốc trên-trái)
 * dùng để tạo mask sân khi arenaShape = "vietnam". Đây là đồ hoạ phong cách,
 * không phải bản đồ địa lý chính xác.
 */
export const VIETNAM_ARENA_POLYGON: Array<[number, number]> = [
  [0.4, 0.035], [0.5, 0.025], [0.585, 0.05], [0.62, 0.1], [0.64, 0.16],
  [0.58, 0.22], [0.56, 0.28], [0.6, 0.33], [0.62, 0.4], [0.6, 0.46],
  [0.63, 0.52], [0.6, 0.58], [0.58, 0.64], [0.6, 0.68], [0.63, 0.72],
  [0.66, 0.8], [0.6, 0.88], [0.52, 0.94], [0.44, 0.96], [0.38, 0.9],
  [0.42, 0.82], [0.45, 0.75], [0.42, 0.68], [0.38, 0.6], [0.36, 0.52],
  [0.34, 0.44], [0.33, 0.36], [0.3, 0.28], [0.32, 0.2], [0.36, 0.12],
  [0.38, 0.07],
];

/** Điểm nằm trong đa giác (ray casting). */
export const pointInPolygon = (x: number, y: number, polygon: Array<[number, number]>): boolean => {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const pi = polygon[i]!;
    const pj = polygon[j]!;
    const intersect = pi[1] > y !== pj[1] > y && x < ((pj[0] - pi[0]) * (y - pi[1])) / (pj[1] - pi[1] || 1e-9) + pi[0];
    if (intersect) inside = !inside;
  }
  return inside;
};
