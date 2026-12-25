import { Router } from "express";
import { z } from "zod";
import { all } from "../db/index.js";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { getAllSettings, setSetting, SETTING_KEYS } from "../services/settings.js";

const router = Router();

router.get(
  "/",
  requireAdmin,
  asyncHandler((_req, res) => {
    res.json({ settings: getAllSettings(), keys: Object.values(SETTING_KEYS) });
  }),
);

router.get(
  "/roles",
  requireAdmin,
  asyncHandler((_req, res) => {
    res.json({ roles: all<{ id: string; name: string; description: string }>("SELECT * FROM admin_roles ORDER BY id") });
  }),
);

const valueSchema = z.object({ value: z.unknown() });

router.put(
  "/:key",
  requireAdmin,
  requireRole("owner"),
  asyncHandler((req, res) => {
    const key = req.params.key!;
    if (!Object.values(SETTING_KEYS).includes(key as never)) throw badRequest("Khoá cấu hình không hợp lệ.");
    const parsed = valueSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Thiếu giá trị cấu hình.");
    const serialized = JSON.stringify(parsed.data.value);
    if (serialized.length > 64_000) throw badRequest("Giá trị cấu hình quá lớn.");
    setSetting(key, parsed.data.value);
    audit(req.user!.id, "settings.update", { key });
    res.json({ ok: true, key, value: parsed.data.value });
  }),
);

export const settingsRouter = router;
