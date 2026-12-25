import { Router } from "express";
import { z } from "zod";
import { DRILL_UPGRADES } from "@vlg/shared";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, gameAction } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { drillCatalog, drillEngine } from "../services/drillEngine.js";

const router = Router();
const upgradeIds = DRILL_UPGRADES.map((u) => u.id);
const upgradeSchema = z.object({
  id: z.string().refine((id) => upgradeIds.includes(id as never), "Nâng cấp không hợp lệ."),
});
const actionSchema = z.object({ actionId: z.string().min(1).max(60) });

router.get(
  "/state",
  asyncHandler((_req, res) => {
    res.json(drillEngine.getState());
  }),
);

router.get(
  "/catalog",
  asyncHandler((_req, res) => {
    res.json(drillCatalog);
  }),
);

router.post(
  "/start",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "drill.start");
    res.json(gameAction(() => drillEngine.start()));
  }),
);

router.post(
  "/pause",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "drill.pause");
    res.json(gameAction(() => drillEngine.pause()));
  }),
);

router.post(
  "/resume",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "drill.resume");
    res.json(gameAction(() => drillEngine.resume()));
  }),
);

router.post(
  "/ascend",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "drill.ascend");
    res.json(gameAction(() => drillEngine.ascend()));
  }),
);

router.post(
  "/sell",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "drill.sell");
    res.json(gameAction(() => drillEngine.sellAll()));
  }),
);

router.post(
  "/repair",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "drill.repair");
    res.json(gameAction(() => drillEngine.repair()));
  }),
);

router.post(
  "/refuel",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "drill.refuel");
    res.json(gameAction(() => drillEngine.refuel()));
  }),
);

router.post(
  "/reset",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "drill.reset");
    res.json(gameAction(() => drillEngine.reset()));
  }),
);

router.post(
  "/upgrade",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = upgradeSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Nâng cấp không hợp lệ.");
    audit(req.user!.id, "drill.upgrade", { id: parsed.data.id });
    res.json(gameAction(() => drillEngine.buyUpgrade(parsed.data.id as never)));
  }),
);

router.post(
  "/admin/depth",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const depth = Number(req.body?.depth);
    if (!Number.isFinite(depth) || depth < 0 || depth > 1020) throw badRequest("Độ sâu phải từ 0 đến 1020 m.");
    audit(req.user!.id, "drill.admin_depth", { depth });
    res.json(gameAction(() => drillEngine.adminSetDepth(depth)));
  }),
);

router.post(
  "/admin/money",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount)) throw badRequest("Số vàng không hợp lệ.");
    audit(req.user!.id, "drill.admin_money", { amount });
    res.json(gameAction(() => drillEngine.adminAddMoney(amount)));
  }),
);

router.post(
  "/admin/resource",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const resourceId = typeof req.body?.resourceId === "string" ? req.body.resourceId : "";
    const amount = Number(req.body?.amount);
    if (!resourceId || !Number.isFinite(amount) || amount <= 0) throw badRequest("Tài nguyên không hợp lệ.");
    audit(req.user!.id, "drill.admin_resource", { resourceId, amount });
    res.json(gameAction(() => drillEngine.adminAddResource(resourceId, amount)));
  }),
);

router.post(
  "/admin/trigger",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = actionSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Hành động không hợp lệ.");
    audit(req.user!.id, "drill.admin_trigger", { actionId: parsed.data.actionId });
    res.json(drillEngine.adminTrigger(parsed.data.actionId));
  }),
);

router.post(
  "/admin/action",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = z.object({ actionId: z.string().min(1), enabled: z.boolean() }).safeParse(req.body);
    if (!parsed.success) throw badRequest("Dữ liệu hành động không hợp lệ.");
    audit(req.user!.id, "drill.action_toggle", parsed.data);
    res.json(gameAction(() => drillEngine.setActionEnabled(parsed.data.actionId, parsed.data.enabled)));
  }),
);

export const drillRouter = router;
