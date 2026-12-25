import { Router } from "express";
import { z } from "zod";
import type { SpinTopType } from "@vlg/shared";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { spinManager } from "../services/spin/manager.js";
import { spinStore } from "../services/spin/store.js";

const router = Router();
const operatorOnly = [requireAdmin, requireRole("owner", "operator")] as const;

const engineOrFail = () => {
  const engine = spinManager.engine;
  if (!engine) throw badRequest("Spin Clash chưa khởi động.");
  return engine;
};

// ---------------------------------------------------------------------------
// Công khai (chỉ đọc)
// ---------------------------------------------------------------------------

router.get(
  "/state",
  asyncHandler((_req, res) => {
    res.json(spinManager.engine ? spinManager.engine.snapshot() : { type: "state", phase: "offline" });
  }),
);

router.get(
  "/config",
  asyncHandler((_req, res) => {
    const engine = spinManager.engine;
    res.json({
      ok: true,
      ...(engine ? engine.cfg.publicView() : {}),
      physics: engine?.physics.name ?? "none",
      tiktok_mode: engine?.cfg.tiktok.mode ?? "mock",
    });
  }),
);

router.get(
  "/status",
  asyncHandler((_req, res) => {
    res.json(spinManager.status());
  }),
);

// ---------------------------------------------------------------------------
// Điều khiển trận (admin)
// ---------------------------------------------------------------------------

router.post(
  "/control/pause",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "spin.pause");
    engineOrFail().pause();
    res.json({ ok: true, status: spinManager.status() });
  }),
);

router.post(
  "/control/resume",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "spin.resume");
    engineOrFail().resume();
    res.json({ ok: true, status: spinManager.status() });
  }),
);

router.post(
  "/control/start",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "spin.start");
    res.json(engineOrFail().forceStart());
  }),
);

router.post(
  "/control/reset",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "spin.reset");
    res.json(engineOrFail().resetNow());
  }),
);

router.post(
  "/reload",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "spin.reload");
    spinManager.reloadConfig();
    res.json({ ok: true });
  }),
);

// ---------------------------------------------------------------------------
// Công cụ test (admin)
// ---------------------------------------------------------------------------

router.post(
  "/test/spawn",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z.object({ name: z.string().max(60).optional(), typeKey: z.string().max(60).optional() }).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Dữ liệu không hợp lệ.");
    res.json(engineOrFail().spawnTestTop(parsed.data.name ?? "tester", parsed.data.typeKey ?? null));
  }),
);

router.post(
  "/test/buff",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z.object({ username: z.string().min(1).max(60), buff: z.string().min(1).max(60) }).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Dữ liệu không hợp lệ.");
    res.json(engineOrFail().testBuff(parsed.data.username, parsed.data.buff));
  }),
);

router.post(
  "/test/gift",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z
      .object({ username: z.string().min(1).max(60), giftName: z.string().min(1).max(120), quantity: z.number().int().min(1).max(99).optional(), coins: z.number().int().min(0).max(1_000_000).optional() })
      .safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Dữ liệu không hợp lệ.");
    res.json(engineOrFail().handleGift(parsed.data.username, parsed.data.giftName, parsed.data.quantity ?? 1, parsed.data.coins ?? null));
  }),
);

router.post(
  "/test/command",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = z.object({ username: z.string().min(1).max(60), command: z.string().min(1).max(200) }).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Dữ liệu không hợp lệ.");
    res.json(engineOrFail().handleCommand(parsed.data.username, parsed.data.command));
  }),
);

// ---------------------------------------------------------------------------
// Cấu hình (admin)
// ---------------------------------------------------------------------------

const topSchema = z.object({
  key: z.string().min(1).max(60),
  name: z.string().min(1).max(80),
  family: z.string().min(1).max(40).default("balance"),
  description: z.string().max(300).optional(),
  stats: z.object({
    hp: z.number().min(1).max(10000),
    attack: z.number().min(0).max(1000),
    defense: z.number().min(0).max(1000),
    speed: z.number().min(0.1).max(10),
    spin_power: z.number().min(0.1).max(10),
    stamina: z.number().min(0.1).max(10),
    weight: z.number().min(0.1).max(10),
    crit_rate: z.number().min(0).max(1),
  }),
  design: z.record(z.unknown()),
  enabled: z.boolean().optional(),
});

router.get(
  "/tops",
  ...operatorOnly,
  asyncHandler((_req, res) => {
    res.json({ tops: spinStore.load().tops });
  }),
);

router.post(
  "/tops",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = topSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Con quay không hợp lệ.");
    spinStore.saveTop({ ...parsed.data, design: parsed.data.design as SpinTopType["design"] });
    spinManager.reloadConfig();
    audit(req.user!.id, "spin.top.save", { key: parsed.data.key });
    res.json({ ok: true, tops: spinStore.load().tops });
  }),
);

router.delete(
  "/tops/:key",
  ...operatorOnly,
  asyncHandler((req, res) => {
    spinStore.deleteTop(req.params.key ?? "");
    spinManager.reloadConfig();
    res.json({ ok: true, tops: spinStore.load().tops });
  }),
);

const buffSchema = z.object({
  key: z.string().min(1).max(60),
  name: z.string().min(1).max(80),
  duration: z.number().min(0.5).max(600),
  max_stack: z.number().int().min(1).max(20),
  stack_rule: z.enum(["stack", "refresh", "replace"]),
  params: z.record(z.unknown()),
  color: z.string().max(20),
  enabled: z.boolean().optional(),
});

router.get(
  "/buffs",
  ...operatorOnly,
  asyncHandler((_req, res) => {
    res.json({ buffs: spinStore.load().buffs });
  }),
);

router.post(
  "/buffs",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = buffSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Buff không hợp lệ.");
    spinStore.saveBuff(parsed.data);
    spinManager.reloadConfig();
    audit(req.user!.id, "spin.buff.save", { key: parsed.data.key });
    res.json({ ok: true, buffs: spinStore.load().buffs });
  }),
);

router.delete(
  "/buffs/:key",
  ...operatorOnly,
  asyncHandler((req, res) => {
    spinStore.deleteBuff(req.params.key ?? "");
    spinManager.reloadConfig();
    res.json({ ok: true, buffs: spinStore.load().buffs });
  }),
);

const giftSchema = z.object({
  gift_key: z.string().min(1).max(80),
  gift_name: z.string().min(1).max(120),
  tier: z.enum(["small", "medium", "large", "special"]),
  coins: z.number().int().min(0).max(10_000_000),
  action: z.enum(["summon_top", "upgrade_top", "activate_buff", "join_slot", "heal_top"]),
  payload: z.record(z.unknown()),
  enabled: z.boolean().optional(),
});

router.get(
  "/gifts",
  ...operatorOnly,
  asyncHandler((_req, res) => {
    res.json({ gifts: spinStore.load().gifts });
  }),
);

router.post(
  "/gifts",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = giftSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Gift mapping không hợp lệ.");
    spinStore.saveGift(parsed.data);
    spinManager.reloadConfig();
    audit(req.user!.id, "spin.gift.save", { key: parsed.data.gift_key });
    res.json({ ok: true, gifts: spinStore.load().gifts });
  }),
);

router.delete(
  "/gifts/:key",
  ...operatorOnly,
  asyncHandler((req, res) => {
    spinStore.deleteGift(req.params.key ?? "");
    spinManager.reloadConfig();
    res.json({ ok: true, gifts: spinStore.load().gifts });
  }),
);

const settingsSchema = z.object({
  rounds: z.record(z.unknown()).optional(),
  arena: z.record(z.unknown()).optional(),
  tiktok: z.record(z.unknown()).optional(),
});

router.get(
  "/settings",
  ...operatorOnly,
  asyncHandler((_req, res) => {
    res.json(spinStore.load().settings);
  }),
);

router.put(
  "/settings",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = settingsSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Cấu hình không hợp lệ.");
    const current = spinStore.load().settings;
    for (const key of ["rounds", "arena", "tiktok"] as const) {
      const patch = parsed.data[key];
      if (patch) spinStore.saveSetting(key, { ...(current[key] as unknown as Record<string, unknown>), ...patch });
    }
    spinManager.reloadConfig();
    audit(req.user!.id, "spin.settings", parsed.data);
    res.json({ ok: true, settings: spinStore.load().settings });
  }),
);

export const spinRouter = router;
