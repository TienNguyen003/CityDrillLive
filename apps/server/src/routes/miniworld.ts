import { Router } from "express";
import { z } from "zod";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { miniworldManager } from "../services/miniworld/manager.js";

const router = Router();
const operatorOnly = [requireAdmin, requireRole("owner", "operator")] as const;

// ---------------------------------------------------------------------------
// Công khai (chỉ đọc)
// ---------------------------------------------------------------------------

router.get(
  "/map",
  asyncHandler((_req, res) => {
    res.json(miniworldManager.getMapState());
  }),
);

router.get(
  "/state",
  asyncHandler((_req, res) => {
    res.json(miniworldManager.getState());
  }),
);

router.get(
  "/leaderboard",
  asyncHandler((_req, res) => {
    res.json(miniworldManager.getLeaderboard());
  }),
);

router.get(
  "/players",
  asyncHandler((_req, res) => {
    res.json(miniworldManager.getPlayers());
  }),
);

router.get(
  "/camera/zones",
  asyncHandler((_req, res) => {
    res.json(miniworldManager.getCameraZones());
  }),
);

// ---------------------------------------------------------------------------
// Công khai (ghi) - frontend gửi kèm header x-vlg-csrf
// ---------------------------------------------------------------------------

const commandSchema = z.object({
  username: z.string().min(2).max(64),
  command: z.string().min(1).max(200),
  source: z.string().max(40).default("mock"),
});

router.post(
  "/command",
  asyncHandler((req, res) => {
    const parsed = commandSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Lệnh không hợp lệ.");
    res.json(miniworldManager.handleCommand(parsed.data));
  }),
);

const giftSchema = z.object({
  username: z.string().min(2).max(64),
  gift_name: z.string().min(1).max(100),
  quantity: z.coerce.number().int().min(1).max(100).default(1),
  gift_value: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

router.post(
  "/gift",
  asyncHandler((req, res) => {
    const parsed = giftSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Quà tặng không hợp lệ.");
    res.json(miniworldManager.handleGift(parsed.data));
  }),
);

const joinSchema = z.object({
  username: z.string().min(2).max(64),
  display_name: z.string().max(100).optional(),
});

router.post(
  "/join",
  asyncHandler((req, res) => {
    const parsed = joinSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Thông tin tham gia không hợp lệ.");
    res.json(miniworldManager.handleJoin(parsed.data.username, parsed.data.display_name ?? parsed.data.username, "api"));
  }),
);

router.post(
  "/camera/focus/:zone",
  asyncHandler((req, res) => {
    const zone = req.params.zone ?? "";
    const result = miniworldManager.focusZone(zone);
    if (!result) {
      res.status(404).json({ ok: false, message: "Zone not found" });
      return;
    }
    res.json(result);
  }),
);

router.post(
  "/camera/auto",
  asyncHandler((_req, res) => {
    res.json(miniworldManager.resumeAutoCamera());
  }),
);

router.post(
  "/live/event",
  asyncHandler((req, res) => {
    const parsed = z.record(z.unknown()).safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Sự kiện livestream không hợp lệ.");
    res.json(miniworldManager.handleLiveEvent(parsed.data));
  }),
);

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

router.post(
  "/admin/pause",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "miniworld.pause");
    res.json(miniworldManager.pause());
  }),
);

router.post(
  "/admin/resume",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "miniworld.resume");
    res.json(miniworldManager.resume());
  }),
);

router.post(
  "/admin/save",
  ...operatorOnly,
  asyncHandler((req, res) => {
    audit(req.user!.id, "miniworld.save");
    res.json(miniworldManager.saveNow());
  }),
);

router.get(
  "/admin/players",
  ...operatorOnly,
  asyncHandler((_req, res) => {
    res.json(miniworldManager.adminPlayers());
  }),
);

router.get(
  "/admin/houses",
  ...operatorOnly,
  asyncHandler((_req, res) => {
    res.json(miniworldManager.adminHouses());
  }),
);

router.get(
  "/admin/settings",
  ...operatorOnly,
  asyncHandler((_req, res) => {
    res.json(miniworldManager.getSettings());
  }),
);

const settingSchema = z.object({
  key: z.string().min(1).max(100),
  value: z.string().max(200_000),
  value_type: z.string().max(16).default("string"),
  description: z.string().max(255).optional(),
});

router.post(
  "/admin/settings",
  ...operatorOnly,
  asyncHandler((req, res) => {
    const parsed = settingSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Cấu hình không hợp lệ.");
    audit(req.user!.id, "miniworld.setting", { key: parsed.data.key });
    res.json(
      miniworldManager.setSetting(
        parsed.data.key,
        parsed.data.value,
        parsed.data.value_type,
        parsed.data.description ?? null,
      ),
    );
  }),
);

router.get(
  "/admin/queue",
  ...operatorOnly,
  asyncHandler((_req, res) => {
    res.json(miniworldManager.adminQueue());
  }),
);

export const miniworldRouter = router;
