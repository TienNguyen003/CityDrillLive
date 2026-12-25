import { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { safeEqual } from "../lib/tokens.js";
import { DEFAULT_OVERLAY_CONFIG } from "@vlg/shared";
import type { OverlayConfig } from "@vlg/shared";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, forbidden } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { getOverlayToken, getSetting, setSetting, SETTING_KEYS } from "../services/settings.js";

const router = Router();

const overlayConfigSchema = z
  .object({
    theme: z.enum(["heritage", "royal", "neon"]),
    showScore: z.boolean(),
    showFeed: z.boolean(),
    showSpotlight: z.boolean(),
    scale: z.number().min(0.5).max(1.5),
    animationIntensity: z.enum(["low", "normal", "high"]),
    transparent: z.boolean(),
  })
  .partial();

const buildUrls = (token: string): Record<string, string> => {
  const base = `token=${encodeURIComponent(token)}`;
  return {
    battle: `/overlay/battle?${base}`,
    drill: `/overlay/drill?${base}`,
    battleWithOptions: `/overlay/battle?${base}&theme=heritage&showScore=1&showFeed=1&showSpotlight=1&scale=1&animation=normal`,
    drillWithOptions: `/overlay/drill?${base}&theme=heritage&showScore=1&showFeed=1&scale=1&animation=normal`,
  };
};

router.get(
  "/",
  requireAdmin,
  asyncHandler((_req, res) => {
    const token = getOverlayToken();
    res.json({
      token,
      urls: buildUrls(token),
      battle: getSetting<OverlayConfig>(SETTING_KEYS.overlayBattle, DEFAULT_OVERLAY_CONFIG),
      drill: getSetting<OverlayConfig>(SETTING_KEYS.overlayDrill, DEFAULT_OVERLAY_CONFIG),
      resolutions: ["1920x1080", "1280x720", "2560x1440"],
    });
  }),
);

router.post(
  "/token/rotate",
  requireAdmin,
  requireRole("owner"),
  asyncHandler((req, res) => {
    const token = randomBytes(24).toString("hex");
    setSetting(SETTING_KEYS.overlayToken, token);
    audit(req.user!.id, "overlay.token_rotate");
    res.json({ token, urls: buildUrls(token) });
  }),
);

router.post(
  "/config",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const which = req.body?.which === "drill" ? "drill" : "battle";
    const parsed = overlayConfigSchema.safeParse(req.body?.config);
    if (!parsed.success) throw badRequest("Cấu hình overlay không hợp lệ.");
    const key = which === "drill" ? SETTING_KEYS.overlayDrill : SETTING_KEYS.overlayBattle;
    const current = getSetting<OverlayConfig>(key, DEFAULT_OVERLAY_CONFIG);
    const merged = { ...current, ...parsed.data };
    setSetting(key, merged);
    audit(req.user!.id, "overlay.config", { which, config: merged });
    res.json({ config: merged });
  }),
);

/** Overlay page dùng endpoint này để xác thực token trước khi mở socket. */
router.get(
  "/validate",
  asyncHandler((req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : "";
    const room = req.query.room === "drill" ? "drill" : "battle";
    const expected = getOverlayToken();
    const valid = !!token && safeEqual(token, expected);
    if (!valid) {
      res.status(403).json({ valid: false, error: "Token overlay không hợp lệ." });
      return;
    }
    const config = getSetting<OverlayConfig>(
      room === "drill" ? SETTING_KEYS.overlayDrill : SETTING_KEYS.overlayBattle,
      DEFAULT_OVERLAY_CONFIG,
    );
    res.json({ valid: true, config });
  }),
);

export const overlaysRouter = router;
