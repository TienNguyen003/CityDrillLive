import { Router } from "express";
import { z } from "zod";
import { all, parseJson, run } from "../db/index.js";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { livestreamManager, simulateSchema } from "../services/livestream/manager.js";

const router = Router();

router.get(
  "/state",
  requireAdmin,
  asyncHandler((_req, res) => {
    res.json({
      connection: livestreamManager.getState(),
      mode: livestreamManager.getMode(),
      autoDemo: livestreamManager.isAutoDemo(),
    });
  }),
);

router.post(
  "/connect",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const mode = req.body?.mode === "bridge" || req.body?.mode === "tiktok" ? "bridge" : "demo";
    audit(req.user!.id, "livestream.connect", { mode });
    res.json(livestreamManager.connect(mode));
  }),
);

router.post(
  "/disconnect",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "livestream.disconnect");
    res.json(livestreamManager.disconnect());
  }),
);

router.post(
  "/simulate",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = simulateSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Sự kiện mô phỏng không hợp lệ.");
    const result = livestreamManager.simulate(parsed.data);
    if (!result.ok) throw badRequest(result.error ?? "Không thể mô phỏng sự kiện.");
    res.json({
      ok: true,
      event: result.event,
      battle: result.battle ?? null,
      drill: result.drill ?? null,
      territory: result.territory ?? null,
    });
  }),
);

const autoSchema = z.object({ enabled: z.boolean(), intervalSec: z.number().min(2).max(60).optional() });

router.post(
  "/auto",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = autoSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Dữ liệu tự động mô phỏng không hợp lệ.");
    audit(req.user!.id, "livestream.auto", parsed.data);
    res.json(livestreamManager.setAutoDemo(parsed.data.enabled, parsed.data.intervalSec));
  }),
);

router.get(
  "/events",
  requireAdmin,
  asyncHandler((req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const rows = all<{ id: string; provider: string; type: string; viewer_id: string; viewer_name: string; gift_id: string | null; payload: string; processed: number; received_at: number }>(
      "SELECT * FROM viewer_events ORDER BY received_at DESC LIMIT ?",
      limit,
    );
    res.json({
      events: rows.map((r) => ({
        id: r.id,
        provider: r.provider,
        type: r.type,
        viewerId: r.viewer_id,
        viewerName: r.viewer_name,
        giftId: r.gift_id,
        processed: r.processed === 1,
        receivedAt: r.received_at,
        payload: parseJson<Record<string, unknown>>(r.payload, {}),
      })),
    });
  }),
);

router.post(
  "/clear-events",
  requireAdmin,
  requireRole("owner"),
  asyncHandler((req, res) => {
    run("DELETE FROM viewer_events");
    audit(req.user!.id, "livestream.clear_events");
    res.json({ ok: true });
  }),
);

export const connectionsRouter = router;
