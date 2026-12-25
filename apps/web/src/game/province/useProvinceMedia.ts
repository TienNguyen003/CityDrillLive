import { useEffect, useState } from "react";
import { heritageMediaType } from "@vlg/province-data";
import type { HeritageCategoryKey, Province, ProvinceMediaItem } from "@vlg/province-data";
import { api } from "../../lib/api";

export type MediaMap = Record<string, ProvinceMediaItem[]>;

let cache: MediaMap | null = null;
let pending: Promise<MediaMap> | null = null;

const load = (): Promise<MediaMap> => {
  pending ??= api
    .get<{ media: MediaMap }>("/provinces/media")
    .then((data) => data.media)
    .catch(() => ({}));
  return pending;
};

/**
 * Tải bản đồ ảnh minh hoạ của 63 tỉnh (một lần cho toàn ứng dụng).
 * Ảnh nằm trong DB nên sân khấu/overlay không thể đọc từ gói dữ liệu tĩnh.
 */
export const useProvinceMedia = (): MediaMap => {
  const [media, setMedia] = useState<MediaMap>(cache ?? {});

  useEffect(() => {
    if (cache) return;
    let alive = true;
    void load().then((result) => {
      cache = result;
      if (alive) setMedia(result);
    });
    return () => {
      alive = false;
    };
  }, []);

  return media;
};

/** Gộp ảnh có sẵn trên đối tượng tỉnh với bản đồ media, loại trùng theo URL. */
export const mediaForProvince = (province: Province | undefined, map: MediaMap): ProvinceMediaItem[] => {
  if (!province) return [];
  const seen = new Set<string>();
  const result: ProvinceMediaItem[] = [];
  for (const item of [...(province.media ?? []), ...(map[province.id] ?? [])]) {
    if (!item.url || seen.has(item.url)) continue;
    seen.add(item.url);
    result.push(item);
  }
  return result;
};

export interface HeritageMediaSource {
  provinceId: string;
  category: HeritageCategoryKey;
  name: string;
  image: string | null;
  credit: string;
  license: string;
}

export interface ResolvedHeritageMedia {
  image: string | null;
  credit: string;
  license: string;
}

/**
 * Ảnh hiển thị cho một di sản: ưu tiên ảnh admin gắn trong /admin/provinces
 * (khớp đúng tên), sau đó ảnh trong JSON, cuối cùng là ảnh cùng loại nội dung.
 */
const normalizeLabel = (value: string): string => value.normalize("NFC").trim().toLowerCase();

export const resolveHeritageMedia = (heritage: HeritageMediaSource, map: MediaMap): ResolvedHeritageMedia => {
  const list = map[heritage.provinceId] ?? [];
  const key = normalizeLabel(heritage.name);
  const exact = list.find((item) => normalizeLabel(item.label) === key);
  if (exact) return { image: exact.url, credit: exact.credit, license: exact.license };
  if (heritage.image) return { image: heritage.image, credit: heritage.credit, license: heritage.license };
  const fallback = list.find((item) => item.type === heritageMediaType(heritage.category));
  if (fallback) return { image: fallback.url, credit: fallback.credit, license: fallback.license };
  return { image: null, credit: "", license: "" };
};
