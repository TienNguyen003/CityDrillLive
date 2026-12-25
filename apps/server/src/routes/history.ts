import { Router } from "express";
import { all, one, parseJson } from "../db/index.js";
import { requireAdmin } from "../lib/auth.js";
import { asyncHandler } from "../lib/http.js";

const router = Router();

router.get(
  "/logs",
  requireAdmin,
  asyncHandler((req, res) => {
    const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 100));
    const category = typeof req.query.category === "string" ? req.query.category : "";
    const rows = category
      ? all<Record<string, unknown>>("SELECT * FROM event_logs WHERE category = ? ORDER BY created_at DESC LIMIT ?", category, limit)
      : all<Record<string, unknown>>("SELECT * FROM event_logs ORDER BY created_at DESC LIMIT ?", limit);
    res.json({
      logs: rows.map((r) => ({
        id: r.id,
        category: r.category,
        level: r.level,
        message: r.message,
        payload: parseJson<unknown>(r.payload as string, null),
        createdAt: r.created_at,
      })),
    });
  }),
);

router.get(
  "/audit",
  requireAdmin,
  asyncHandler((req, res) => {
    const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 100));
    const rows = all<Record<string, unknown>>(
      `SELECT a.*, u.username FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT ?`,
      limit,
    );
    res.json({
      audit: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        username: r.username ?? null,
        action: r.action,
        details: parseJson<unknown>(r.details as string, null),
        createdAt: r.created_at,
      })),
    });
  }),
);

router.get(
  "/summary",
  requireAdmin,
  asyncHandler((_req, res) => {
    const matches = one<{ c: number }>("SELECT COUNT(*) AS c FROM matches")?.c ?? 0;
    const finished = one<{ c: number }>("SELECT COUNT(*) AS c FROM matches WHERE status = 'finished'")?.c ?? 0;
    const viewerEvents = one<{ c: number }>("SELECT COUNT(*) AS c FROM viewer_events")?.c ?? 0;
    const logs = one<{ c: number }>("SELECT COUNT(*) AS c FROM event_logs")?.c ?? 0;
    res.json({ matches, finished, viewerEvents, logs });
  }),
);

export const historyRouter = router;
