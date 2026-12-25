import { Router } from "express";
import { z } from "zod";
import { DEFAULT_GIFTS, DRILL_ACTION_BY_ID } from "@vlg/shared";
import type { GiftMapping } from "@vlg/shared";
import { all, one, run } from "../db/index.js";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, notFound } from "../lib/http.js";
import { audit } from "../lib/audit.js";

const router = Router();

interface GiftRow {
  id: string;
  provider: string;
  gift_id: string;
  name: string;
  image: string | null;
  points: number;
  target: string;
  action_type: string;
  drill_action_id: string | null;
  enabled: number;
  hit_count: number;
  updated_at: number;
}

const toGift = (row: GiftRow): GiftMapping => ({
  id: row.id,
  provider: row.provider,
  giftId: row.gift_id,
  giftName: row.name,
  image: row.image,
  points: row.points,
  target: row.target as GiftMapping["target"],
  actionType: row.action_type as GiftMapping["actionType"],
  drillActionId: row.drill_action_id,
  enabled: row.enabled === 1,
  hitCount: row.hit_count,
  updatedAt: row.updated_at,
});

const giftSchema = z.object({
  giftId: z.string().min(1).max(80),
  giftName: z.string().min(1).max(80),
  image: z.string().max(400).nullable().optional(),
  points: z.number().int().min(0).max(100_000),
  target: z.enum(["battle", "drill", "both"]),
  actionType: z.enum(["battle_points", "drill_help", "drill_harm", "neutral"]),
  drillActionId: z.string().max(60).nullable().optional(),
  enabled: z.boolean(),
});

const validateDrillAction = (actionType: string, drillActionId?: string | null): void => {
  if (actionType.startsWith("drill_")) {
    if (!drillActionId || !DRILL_ACTION_BY_ID[drillActionId]) {
      throw badRequest("Quà tặng dành cho Deep Drill cần chọn hành động khoan hợp lệ.");
    }
  }
};

router.get(
  "/",
  requireAdmin,
  asyncHandler((_req, res) => {
    const rows = all<GiftRow>("SELECT * FROM gifts ORDER BY updated_at DESC");
    res.json({ gifts: rows.map(toGift) });
  }),
);

router.post(
  "/",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = giftSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Dữ liệu quà tặng không hợp lệ.");
    const d = parsed.data;
    validateDrillAction(d.actionType, d.drillActionId);
    const exists = one<{ id: string }>("SELECT id FROM gifts WHERE provider = 'demo' AND gift_id = ?", d.giftId);
    if (exists) throw badRequest(`Gift ID "${d.giftId}" đã tồn tại.`);
    const id = `demo:${d.giftId}`;
    run(
      `INSERT INTO gifts (id, provider, gift_id, name, image, points, target, action_type, drill_action_id, enabled, hit_count, updated_at)
       VALUES (?, 'demo', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      id, d.giftId, d.giftName, d.image ?? null, d.points, d.target, d.actionType, d.drillActionId ?? null, d.enabled ? 1 : 0, Date.now(),
    );
    audit(req.user!.id, "gift.create", { id });
    const row = one<GiftRow>("SELECT * FROM gifts WHERE id = ?", id)!;
    res.status(201).json({ gift: toGift(row) });
  }),
);

router.put(
  "/:id",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const existing = one<GiftRow>("SELECT * FROM gifts WHERE id = ?", req.params.id!);
    if (!existing) throw notFound("Không tìm thấy quà tặng.");
    const parsed = giftSchema.partial().safeParse(req.body);
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Dữ liệu quà tặng không hợp lệ.");
    const d = parsed.data;
    const nextAction = d.actionType ?? existing.action_type;
    const nextDrill = d.drillActionId !== undefined ? d.drillActionId : existing.drill_action_id;
    validateDrillAction(nextAction, nextDrill);
    run(
      `UPDATE gifts SET name = ?, image = ?, points = ?, target = ?, action_type = ?, drill_action_id = ?, enabled = ?, updated_at = ?
       WHERE id = ?`,
      d.giftName ?? existing.name,
      d.image !== undefined ? d.image : existing.image,
      d.points ?? existing.points,
      d.target ?? existing.target,
      nextAction,
      nextAction.startsWith("drill_") ? nextDrill : null,
      d.enabled !== undefined ? (d.enabled ? 1 : 0) : existing.enabled,
      Date.now(),
      existing.id,
    );
    audit(req.user!.id, "gift.update", { id: existing.id });
    const row = one<GiftRow>("SELECT * FROM gifts WHERE id = ?", existing.id)!;
    res.json({ gift: toGift(row) });
  }),
);

router.delete(
  "/:id",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const existing = one<GiftRow>("SELECT * FROM gifts WHERE id = ?", req.params.id!);
    if (!existing) throw notFound("Không tìm thấy quà tặng.");
    run("DELETE FROM gifts WHERE id = ?", existing.id);
    audit(req.user!.id, "gift.delete", { id: existing.id });
    res.json({ ok: true });
  }),
);

router.post(
  "/reset-defaults",
  requireAdmin,
  requireRole("owner"),
  asyncHandler((req, res) => {
    let inserted = 0;
    for (const g of DEFAULT_GIFTS) {
      const exists = one<{ id: string }>("SELECT id FROM gifts WHERE provider = 'demo' AND gift_id = ?", g.giftId);
      if (exists) continue;
      run(
        `INSERT INTO gifts (id, provider, gift_id, name, image, points, target, action_type, drill_action_id, enabled, hit_count, updated_at)
         VALUES (?, 'demo', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        `demo:${g.giftId}`, g.giftId, g.giftName, g.image ?? null, g.points, g.target, g.actionType, g.drillActionId ?? null, g.enabled ? 1 : 0, Date.now(),
      );
      inserted++;
    }
    audit(req.user!.id, "gift.reset_defaults", { inserted });
    res.json({ ok: true, inserted });
  }),
);

export const giftsRouter = router;
