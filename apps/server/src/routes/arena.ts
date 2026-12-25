import { Router } from "express";
import { z } from "zod";
import { ARENA_SKILLS, HERITAGE_CATEGORIES, HERITAGE_CATEGORY_LABEL, VIEWER_RANKS } from "@vlg/shared";
import { PROVINCES } from "@vlg/province-data";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, gameAction } from "../lib/http.js";
import { arenaEngine, DEFAULT_ARENA_CONFIG } from "../services/arenaEngine.js";
import { audit } from "../lib/audit.js";

const router = Router();

const captureSchema = z
  .object({
    threshold: z.number().min(10).max(1_000),
    lockSec: z.number().min(1).max(300),
  })
  .partial();

const scoringSchema = z
  .object({
    perLike: z.number().min(0).max(1_000),
    perComment: z.number().min(0).max(1_000),
    perFollow: z.number().min(0).max(1_000),
    perShare: z.number().min(0).max(1_000),
    perGiftDiamond: z.number().min(0).max(100),
    goldenMultiplier: z.number().min(1).max(10),
    endgameMultiplier: z.number().min(1).max(10),
    comebackLeadPct: z.number().min(50).max(95),
    comebackFactor: z.number().min(1).max(3),
  })
  .partial();

const giftTierSchema = z.object({
  tier: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  minDiamonds: z.number().int().min(0).max(10_000_000),
  power: z.number().int().min(1).max(100_000),
  label: z.string().min(1).max(40),
  skill: z.enum(["lockdown", "blitz", "ambush", "reinforce", "rally"]).nullable().optional(),
});

const startSchema = z.object({
  provinceA: z.string().min(1).max(80).optional(),
  provinceB: z.string().min(1).max(80).optional(),
  durationSec: z.number().int().min(30).max(7_200).optional(),
  punishment: z.string().max(240).optional(),
  capture: captureSchema.optional(),
  scoring: scoringSchema.optional(),
  rallyTarget: z.number().int().min(100).max(100_000).optional(),
  giftTiers: z.array(giftTierSchema).length(4).optional(),
  milestones: z.array(z.number().int().min(100).max(10_000_000)).max(12).optional(),
});

router.get(
  "/catalog",
  asyncHandler((_req, res) => {
    res.json({
      config: DEFAULT_ARENA_CONFIG,
      provinces: PROVINCES.map((p) => ({
        id: p.id,
        name: p.name,
        region: p.region,
        primaryColor: p.primary_color,
        secondaryColor: p.secondary_color,
        aliases: p.aliases,
      })),
      categories: HERITAGE_CATEGORIES.map((id) => ({ id, label: HERITAGE_CATEGORY_LABEL[id] })),
      skills: ARENA_SKILLS,
      ranks: VIEWER_RANKS,
    });
  }),
);

router.get(
  "/state",
  asyncHandler((_req, res) => {
    res.json(arenaEngine.getState());
  }),
);

router.get(
  "/viewers",
  asyncHandler((req, res) => {
    const limit = Number(req.query.limit ?? 10);
    res.json({ viewers: arenaEngine.getViewerLeaderboard(Number.isFinite(limit) ? limit : 10) });
  }),
);

router.post(
  "/start",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = startSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Cấu hình trận không hợp lệ.");
    audit(req.user!.id, "arena.start", parsed.data);
    res.json(gameAction(() => arenaEngine.start(parsed.data)));
  }),
);

router.post(
  "/pause",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "arena.pause");
    res.json(gameAction(() => arenaEngine.pause()));
  }),
);

router.post(
  "/resume",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "arena.resume");
    res.json(gameAction(() => arenaEngine.resume()));
  }),
);

router.post(
  "/end",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "arena.end");
    res.json(gameAction(() => arenaEngine.end()));
  }),
);

router.post(
  "/next",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "arena.next");
    res.json(gameAction(() => arenaEngine.next()));
  }),
);

const autoNextSchema = z.object({ enabled: z.boolean() });

router.post(
  "/auto-next",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = autoNextSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Cấu hình tự động trận mới không hợp lệ.");
    audit(req.user!.id, "arena.autoNext", parsed.data);
    res.json(arenaEngine.setAutoNext(parsed.data.enabled));
  }),
);

router.post(
  "/reset",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "arena.reset");
    res.json(arenaEngine.reset());
  }),
);

const skillSchema = z.object({
  side: z.enum(["A", "B"]),
  skillId: z.enum(["lockdown", "blitz", "ambush", "reinforce", "rally"]),
  tileIndex: z.number().int().min(0).max(4).optional(),
  viewerName: z.string().max(60).optional(),
});

router.post(
  "/skill",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = skillSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Kỹ năng không hợp lệ.");
    const { side, skillId, tileIndex, viewerName } = parsed.data;
    audit(req.user!.id, "arena.skill", { side, skillId, tileIndex });
    res.json(gameAction(() => arenaEngine.useSkill(side, skillId, tileIndex, viewerName)));
  }),
);

const mockSchema = z.object({
  action: z.enum(["like", "comment", "follow", "share", "gift"]),
  side: z.enum(["A", "B"]).optional(),
  tileIndex: z.number().int().min(0).max(4).optional(),
  viewerName: z.string().max(60).optional(),
  comment: z.string().max(200).optional(),
  likeCount: z.number().int().min(1).max(999).optional(),
  giftTier: z.number().int().min(1).max(4).optional(),
  giftCount: z.number().int().min(1).max(99).optional(),
});

router.post(
  "/mock",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = mockSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Dữ liệu mô phỏng không hợp lệ.");
    const result = arenaEngine.mock({
      ...parsed.data,
      giftTier: parsed.data.giftTier as 1 | 2 | 3 | 4 | undefined,
    });
    if (!result.ok) throw badRequest(result.message ?? "Không thể mô phỏng.");
    res.json(result);
  }),
);

export const arenaRouter = router;
