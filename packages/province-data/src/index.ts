import { NORTHERN_PROVINCES } from "./north.js";
import { CENTRAL_PROVINCES } from "./central.js";
import { SOUTHERN_PROVINCES } from "./south.js";
import { REGION_ORDER } from "./types.js";
import type { Province, VietnameseRegion } from "./types.js";

export * from "./types.js";
export * from "./heritage.js";

/**
 * 63 đơn vị hành chính cấp tỉnh trước sáp nhập 2025 - dữ liệu lịch sử bất biến.
 * Thứ tự: Bắc (25) -> Trung (19) -> Nam (19).
 */
export const PROVINCES: Province[] = [
  ...NORTHERN_PROVINCES,
  ...CENTRAL_PROVINCES,
  ...SOUTHERN_PROVINCES,
];

export const PROVINCE_COUNT = PROVINCES.length;

export const PROVINCE_BY_ID: Record<string, Province> = Object.fromEntries(
  PROVINCES.map((p) => [p.id, p]),
);

export const getProvince = (id: string): Province | undefined => PROVINCE_BY_ID[id];

export const provincesByRegion = (region: VietnameseRegion): Province[] =>
  PROVINCES.filter((p) => p.region === region);

export const groupProvincesByRegion = (): Array<{ region: VietnameseRegion; provinces: Province[] }> =>
  REGION_ORDER.map((region) => ({ region, provinces: provincesByRegion(region) }));

const normalize = (input: string): string =>
  input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, (m) => (m === "Đ" ? "D" : "d"))
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");

/** Chỉ mục alias -> danh sách tỉnh. Alias trùng lặp giữa nhiều tỉnh sẽ không được dùng làm từ khoá. */
export const ALIAS_INDEX: Record<string, string[]> = (() => {
  const index: Record<string, string[]> = {};
  for (const p of PROVINCES) {
    const aliases = new Set<string>([p.name, ...p.aliases].map(normalize));
    for (const alias of aliases) {
      if (!alias) continue;
      index[alias] = index[alias] ?? [];
      if (!index[alias]!.includes(p.id)) index[alias]!.push(p.id);
    }
  }
  return index;
})();

/** Trả về tỉnh duy nhất khớp alias, hoặc null nếu không khớp / mơ hồ. */
export const resolveProvinceByAlias = (alias: string): Province | null => {
  const ids = ALIAS_INDEX[normalize(alias)];
  if (!ids || ids.length !== 1) return null;
  return PROVINCE_BY_ID[ids[0]!] ?? null;
};

/** Từ khoá mặc định cho một đội thi đấu: tên đầy đủ + các alias không mơ hồ. */
export const buildDefaultKeywords = (province: Province): string[] => {
  const result: string[] = [];
  const push = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (!result.some((r) => normalize(r) === normalize(trimmed))) result.push(trimmed);
  };
  push(province.name);
  for (const alias of province.aliases) {
    const ids = ALIAS_INDEX[normalize(alias)];
    if (ids && ids.length === 1) push(alias);
  }
  return result;
};

export interface Matchup {
  a: string;
  b: string;
  label: string;
}

export const DEFAULT_MATCHUPS: Matchup[] = [
  { a: "ha-noi", b: "ho-chi-minh", label: "Hà Nội vs TP. Hồ Chí Minh" },
  { a: "da-nang", b: "thua-thien-hue", label: "Đà Nẵng vs Thừa Thiên Huế" },
  { a: "hai-phong", b: "quang-ninh", label: "Hải Phòng vs Quảng Ninh" },
  { a: "nghe-an", b: "thanh-hoa", label: "Nghệ An vs Thanh Hoá" },
];

export interface ProvinceDataIssue {
  level: "error" | "warning";
  message: string;
}

/** Kiểm tra tính toàn vẹn của bộ dữ liệu - được gọi trong test và lúc seed. */
export const validateProvinceData = (): ProvinceDataIssue[] => {
  const issues: ProvinceDataIssue[] = [];
  const ids = new Set<string>();
  for (const p of PROVINCES) {
    if (ids.has(p.id)) issues.push({ level: "error", message: `Trùng id tỉnh: ${p.id}` });
    ids.add(p.id);
    if (!/^#[0-9a-f]{6}$/i.test(p.primary_color) || !/^#[0-9a-f]{6}$/i.test(p.secondary_color)) {
      issues.push({ level: "error", message: `Màu không hợp lệ ở ${p.name}` });
    }
    for (const field of ["landmarks", "local_foods", "culture", "festivals", "slogans", "aliases"] as const) {
      if (!p[field] || p[field].length === 0) {
        issues.push({ level: "warning", message: `${p.name}: thiếu ${field}` });
      }
    }
    if (!p.short_description) issues.push({ level: "warning", message: `${p.name}: thiếu mô tả` });
  }
  if (PROVINCES.length !== 63) {
    issues.push({ level: "error", message: `Số tỉnh phải là 63, hiện tại ${PROVINCES.length}` });
  }
  const cities = PROVINCES.filter((p) => p.type === "city");
  if (cities.length !== 5) {
    issues.push({ level: "error", message: `Số thành phố trực thuộc TW phải là 5, hiện tại ${cities.length}` });
  }
  for (const [alias, list] of Object.entries(ALIAS_INDEX)) {
    if (list.length > 1) {
      issues.push({
        level: "warning",
        message: `Alias "${alias}" mơ hồ giữa: ${list.map((id) => PROVINCE_BY_ID[id]?.name).join(", ")}`,
      });
    }
  }
  return issues;
};
