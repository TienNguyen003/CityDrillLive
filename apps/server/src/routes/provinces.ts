import { Router } from "express";
import { z } from "zod";
import { PROVINCE_BY_ID, PROVINCES, REGION_ORDER } from "@vlg/province-data";
import type { Province, ProvinceMediaItem, VietnameseRegion } from "@vlg/province-data";
import { all, one, parseJson, run, toJson } from "../db/index.js";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, notFound } from "../lib/http.js";
import { audit } from "../lib/audit.js";

const router = Router();

interface ProvinceRow {
  id: string;
  name: string;
  type: string;
  region: string;
  historical_region: string;
  short_description: string;
  primary_color: string;
  secondary_color: string;
  hero_image: string | null;
  thumbnail: string | null;
  landmarks: string;
  local_foods: string;
  culture: string;
  festivals: string;
  slogans: string;
  aliases: string;
  motif: string;
  victory_effect: string | null;
  supporter_effect: string | null;
  media: string;
  specialties: string;
  updated_at: number;
}

const toProvince = (row: ProvinceRow): Province & { updated_at: number } => {
  const localFoods = parseJson<string[]>(row.local_foods, []);
  const specialties = parseJson<string[]>(row.specialties, []);
  return {
  id: row.id,
  name: row.name,
  type: row.type as Province["type"],
  region: row.region as VietnameseRegion,
  historical_region: row.historical_region as Province["historical_region"],
  short_description: row.short_description,
  primary_color: row.primary_color,
  secondary_color: row.secondary_color,
  hero_image: row.hero_image,
  thumbnail: row.thumbnail,
  landmarks: parseJson<string[]>(row.landmarks, []),
  local_foods: localFoods,
  specialties: specialties.length ? specialties : localFoods,
  culture: parseJson<string[]>(row.culture, []),
  festivals: parseJson<string[]>(row.festivals, []),
  slogans: parseJson<string[]>(row.slogans, []),
  aliases: parseJson<string[]>(row.aliases, []),
  motif: row.motif as Province["motif"],
  victory_effect: row.victory_effect ?? "spark",
  supporter_effect: row.supporter_effect ?? "spark",
  media: parseJson<ProvinceMediaItem[]>(row.media, []),
  updated_at: row.updated_at,
  };
};

router.get(
  "/",
  asyncHandler((req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const region = typeof req.query.region === "string" ? req.query.region : "";
    let sql = "SELECT * FROM provinces";
    const params: Array<string> = [];
    const clauses: string[] = [];
    if (region && REGION_ORDER.includes(region as VietnameseRegion)) {
      clauses.push("region = ?");
      params.push(region);
    }
    if (q) {
      clauses.push("(name LIKE ? OR aliases LIKE ?)");
      params.push(`%${q}%`, `%${q}%`);
    }
    if (clauses.length) sql += ` WHERE ${clauses.join(" AND ")}`;
    sql += " ORDER BY name COLLATE NOCASE";
    const rows = all<ProvinceRow>(sql, ...params);
    res.json({
      provinces: rows.map(toProvince),
      total: rows.length,
      regions: REGION_ORDER,
    });
  }),
);

/** Bản đồ ảnh minh hoạ gọn nhẹ - sân khấu/overlay tải một lần. */
router.get(
  "/media",
  asyncHandler((_req, res) => {
    const rows = all<{ id: string; media: string }>("SELECT id, media FROM provinces ORDER BY name");
    res.json({
      media: Object.fromEntries(rows.map((r) => [r.id, parseJson<ProvinceMediaItem[]>(r.media, [])])),
    });
  }),
);

router.get(
  "/:id",
  asyncHandler((req, res) => {
    const row = one<ProvinceRow>("SELECT * FROM provinces WHERE id = ?", req.params.id!);
    if (!row) throw notFound("Không tìm thấy tỉnh.");
    res.json({ province: toProvince(row) });
  }),
);

const stringList = z.array(z.string().min(1).max(120)).max(20);

const mediaItemSchema = z.object({
  label: z.string().min(1).max(120),
  type: z.enum(["landmark", "food", "culture", "festival", "specialty", "hero"]),
  url: z.string().min(1).max(400),
  credit: z.string().max(160).default(""),
  license: z.string().max(120).default(""),
  source: z.string().max(400).optional(),
});
const mediaList = z.array(mediaItemSchema).max(60);

const updateSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  region: z.enum(REGION_ORDER as [VietnameseRegion, ...VietnameseRegion[]]).optional(),
  historical_region: z.enum(["Bắc Bộ", "Trung Bộ", "Nam Bộ"]).optional(),
  short_description: z.string().max(800).optional(),
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  secondary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  hero_image: z.string().max(400).nullable().optional(),
  thumbnail: z.string().max(400).nullable().optional(),
  landmarks: stringList.optional(),
  local_foods: stringList.optional(),
  specialties: stringList.optional(),
  culture: stringList.optional(),
  festivals: stringList.optional(),
  slogans: stringList.optional(),
  aliases: z.array(z.string().min(1).max(40)).max(30).optional(),
  motif: z
    .enum(["lake", "mountain", "beach", "delta", "temple", "cave", "forest", "city", "river", "island", "port", "waterfall", "highland", "pagoda"])
    .optional(),
  victory_effect: z.string().max(60).nullable().optional(),
  supporter_effect: z.string().max(60).nullable().optional(),
  media: mediaList.optional(),
});

const JSON_FIELDS = new Set(["landmarks", "local_foods", "specialties", "culture", "festivals", "slogans", "aliases", "media"]);

router.put(
  "/:id",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const id = req.params.id!;
    const existing = one<ProvinceRow>("SELECT * FROM provinces WHERE id = ?", id);
    if (!existing) throw notFound("Không tìm thấy tỉnh.");
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Dữ liệu tỉnh không hợp lệ.");
    const entries = Object.entries(parsed.data).filter(([, v]) => v !== undefined);
    if (!entries.length) throw badRequest("Không có thay đổi nào.");
    const sets: string[] = [];
    const params: Array<string | number | null> = [];
    for (const [key, value] of entries) {
      sets.push(`${key} = ?`);
      if (JSON_FIELDS.has(key)) params.push(toJson(value));
      else if (value === null) params.push(null);
      else params.push(value as string);
    }
    sets.push("updated_at = ?");
    params.push(Date.now(), id);
    run(`UPDATE provinces SET ${sets.join(", ")} WHERE id = ?`, ...params);
    audit(req.user!.id, "province.update", { id, fields: entries.map(([k]) => k) });
    const row = one<ProvinceRow>("SELECT * FROM provinces WHERE id = ?", id)!;
    res.json({ province: toProvince(row) });
  }),
);

router.post(
  "/:id/reset",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const id = req.params.id!;
    const source = PROVINCE_BY_ID[id];
    if (!source) throw notFound("Không có dữ liệu gốc cho tỉnh này.");
    run(
      `UPDATE provinces SET name=?, type=?, region=?, historical_region=?, short_description=?, primary_color=?, secondary_color=?,
        hero_image=?, thumbnail=?, landmarks=?, local_foods=?, specialties=?, culture=?, festivals=?, slogans=?, aliases=?, motif=?,
        victory_effect=?, supporter_effect=?, updated_at=? WHERE id=?`,
      source.name, source.type, source.region, source.historical_region, source.short_description,
      source.primary_color, source.secondary_color, source.hero_image, source.thumbnail,
      toJson(source.landmarks), toJson(source.local_foods), toJson(source.specialties ?? []), toJson(source.culture), toJson(source.festivals),
      toJson(source.slogans), toJson(source.aliases), source.motif, source.victory_effect, source.supporter_effect,
      Date.now(), id,
    );
    audit(req.user!.id, "province.reset", { id });
    const row = one<ProvinceRow>("SELECT * FROM provinces WHERE id = ?", id)!;
    res.json({ province: toProvince(row) });
  }),
);

router.get(
  "/meta/summary",
  asyncHandler((_req, res) => {
    const rows = all<{ region: string; c: number }>("SELECT region, COUNT(*) AS c FROM provinces GROUP BY region");
    res.json({
      total: PROVINCES.length,
      datasetVersion: "63 đơn vị - trước sáp nhập 2025",
      byRegion: Object.fromEntries(rows.map((r) => [r.region, r.c])),
    });
  }),
);

export const provincesRouter = router;
