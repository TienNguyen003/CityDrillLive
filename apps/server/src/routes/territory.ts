import { Router } from "express";
import { z } from "zod";
import type { TerritoryCatalog } from "@vlg/shared";
import {
  TERRITORY_DEFAULT_CONFIG,
  TERRITORY_EDITION_INFO,
  TERRITORY_PALETTE,
  TERRITORY_TEAMS,
} from "@vlg/territory-data";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, gameAction } from "../lib/http.js";
import { territoryEngine } from "../services/territoryEngine.js";
import { audit } from "../lib/audit.js";

const router = Router();

export const buildTerritoryCatalog = (): TerritoryCatalog => ({
  editions: (["provinces", "countries"] as const).map((id) => ({
    id,
    label: TERRITORY_EDITION_INFO[id].label,
    description: TERRITORY_EDITION_INFO[id].description,
    teams: TERRITORY_TEAMS[id],
  })),
  config: TERRITORY_DEFAULT_CONFIG,
  palette: TERRITORY_PALETTE,
});

router.get(
  "/catalog",
  asyncHandler((_req, res) => {
    res.json(buildTerritoryCatalog());
  }),
);

router.get(
  "/state",
  asyncHandler((_req, res) => {
    res.json(territoryEngine.getState());
  }),
);

const startSchema = z.object({
  edition: z.enum(["provinces", "countries"]).optional(),
  teamIds: z.array(z.string().min(1).max(80)).min(2).max(12).optional(),
  teamCount: z.number().int().min(2).max(12).optional(),
  spawnMode: z.enum(["tactical", "chaos"]).optional(),
  arenaShape: z.enum(["rectangle", "vietnam"]).optional(),
});

router.post(
  "/start",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = startSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Cấu hình trận không hợp lệ.");
    const d = parsed.data;
    audit(req.user!.id, "territory.start", {
      edition: d.edition,
      teams: d.teamIds?.length ?? d.teamCount,
      spawnMode: d.spawnMode,
      arenaShape: d.arenaShape,
    });
    res.json(gameAction(() => territoryEngine.start(d)));
  }),
);

router.post(
  "/pause",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "territory.pause");
    res.json(gameAction(() => territoryEngine.pause()));
  }),
);

router.post(
  "/resume",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "territory.resume");
    res.json(gameAction(() => territoryEngine.resume()));
  }),
);

router.post(
  "/reset",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "territory.reset");
    res.json(territoryEngine.reset());
  }),
);

router.post(
  "/next-round",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "territory.nextRound");
    res.json(gameAction(() => territoryEngine.nextRound()));
  }),
);

const mockSchema = z.object({
  action: z.enum(["like", "comment", "follow", "share", "gift"]),
  teamId: z.string().max(80).optional(),
  viewerId: z.string().max(80).optional(),
  viewerName: z.string().max(60).optional(),
  avatar: z.string().max(500).optional(),
  comment: z.string().max(200).optional(),
  giftName: z.string().max(80).optional(),
  giftTier: z.number().int().min(1).max(4).optional(),
  likeCount: z.number().int().min(1).max(999).optional(),
  giftCount: z.number().int().min(1).max(99).optional(),
});

router.post(
  "/mock",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = mockSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Dữ liệu mô phỏng không hợp lệ.");
    const result = territoryEngine.mock({
      ...parsed.data,
      giftTier: parsed.data.giftTier as 1 | 2 | 3 | 4 | undefined,
    });
    if (!result.ok) throw badRequest(result.message ?? "Không thể mô phỏng.");
    res.json(result);
  }),
);

const botSchema = z.object({
  enabled: z.boolean(),
  eventsPerSec: z.number().int().min(1).max(50).optional(),
});

router.post(
  "/bot",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = botSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest("Cấu hình bot không hợp lệ.");
    audit(req.user!.id, "territory.bot", parsed.data);
    territoryEngine.setBot(parsed.data.enabled, parsed.data.eventsPerSec);
    res.json({ enabled: territoryEngine.getBotEnabled(), eventsPerSec: territoryEngine.getBotIntensity() });
  }),
);

export const territoryRouter = router;
