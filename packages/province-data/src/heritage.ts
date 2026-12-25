import { HERITAGE_REGISTRY } from "./heritage/registry.js";

/**
 * Dữ liệu di sản theo tỉnh cho Vietnam Battle.
 * Mỗi tỉnh là một tệp JSON trong src/heritage/ - thêm tỉnh mới chỉ cần thả tệp
 * cùng lược đồ và đăng ký vào HERITAGE_PROVINCES.
 */

export type HeritageCategoryKey = "relic" | "food" | "festival" | "culture" | "specialty";

export const HERITAGE_CATEGORY_KEYS: HeritageCategoryKey[] = [
  "relic",
  "food",
  "festival",
  "culture",
  "specialty",
];

export interface HeritageFileItem {
  id: string;
  name: string;
  description: string;
  image: string | null;
  credit: string;
  license: string;
}

export interface HeritageProvinceFile {
  provinceId: string;
  name: string;
  region: string;
  logo: string | null;
  heritage: Record<HeritageCategoryKey, HeritageFileItem[]>;
}

const normalize = (raw: unknown): HeritageProvinceFile => {
  const data = raw as HeritageProvinceFile;
  const heritage = {} as Record<HeritageCategoryKey, HeritageFileItem[]>;
  for (const key of HERITAGE_CATEGORY_KEYS) heritage[key] = data.heritage?.[key] ?? [];
  return { ...data, heritage };
};

export const HERITAGE_PROVINCES: Record<string, HeritageProvinceFile> = Object.fromEntries(
  Object.entries(HERITAGE_REGISTRY).map(([provinceId, raw]) => [provinceId, normalize(raw)]),
);

export const getHeritageFile = (provinceId: string): HeritageProvinceFile | undefined =>
  HERITAGE_PROVINCES[provinceId];

export const getProvinceHeritage = (
  provinceId: string,
  category: HeritageCategoryKey,
): HeritageFileItem[] => HERITAGE_PROVINCES[provinceId]?.heritage[category] ?? [];

/** Loại media tương ứng để MediaEditor và ô Arena dùng chung một cách ánh xạ. */
export const heritageMediaType = (
  category: HeritageCategoryKey,
): "landmark" | "food" | "festival" | "culture" | "specialty" =>
  category === "relic"
    ? "landmark"
    : category === "festival"
      ? "festival"
      : category === "culture"
        ? "culture"
        : category === "specialty"
          ? "specialty"
          : "food";
