import { Router } from "express";
import { z } from "zod";
import { LIKE_TEAM_POLICIES, SOCKET_EVENTS } from "@vlg/shared";
import type { BattleConfig, MatchHistoryRow, TeamSide } from "@vlg/shared";
import { all, one } from "../db/index.js";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, notFound } from "../lib/http.js";
import { battleEngine } from "../services/battleEngine.js";
import { makeBattleConfig } from "../services/battleDefaults.js";
import { getSetting, SETTING_KEYS } from "../services/settings.js";
import { gameEvents } from "../lib/events.js";
import { audit } from "../lib/audit.js";

const router = Router();

const scoringSchema = z
  .object({
    pointsPerLike: z.number().min(0).max(1000),
    pointsPerComment: z.number().min(0).max(1000),
    pointsPerFollow: z.number().min(0).max(1000),
    pointsPerShare: z.number().min(0).max(1000),
    pointsPerGiftUnit: z.number().min(0).max(1000),
    likeTeamPolicy: z.enum(LIKE_TEAM_POLICIES),
    maxLikesPerUserPerSecond: z.number().int().min(1).max(500),
    maxEventsPerUserPerMinute: z.number().int().min(1).max(5000),
    duplicateCommentWindowMs: z.number().int().min(0).max(60_000),
  })
  .partial();

const startSchema = z.object({
  provinceA: z.string().min(1),
  provinceB: z.string().min(1),
  durationSec: z.number().int().min(30).max(7200).optional(),
  overtimeSec: z.number().int().min(0).max(600).optional(),
  targetScore: z.number().int().positive().max(1_000_000).nullable().optional(),
  theme: z.enum(["heritage", "royal", "neon"]).optional(),
  autoSpotlight: z.boolean().optional(),
  keywordsA: z.array(z.string().min(1).max(40)).max(30).optional(),
  keywordsB: z.array(z.string().min(1).max(40)).max(30).optional(),
  scoring: scoringSchema.optional(),
});

const gameAction = <T>(fn: () => T): T => {
  try {
    return fn();
  } catch (error) {
    throw badRequest(error instanceof Error ? error.message : "Thao tác thất bại.");
  }
};

router.get(
  "/state",
  asyncHandler((_req, res) => {
    res.json(battleEngine.getState());
  }),
);

router.get(
  "/defaults",
  requireAdmin,
  asyncHandler((_req, res) => {
    res.json(getSetting<BattleConfig>(SETTING_KEYS.battleDefaultConfig, makeBattleConfig("ha-noi", "ho-chi-minh")));
  }),
);

router.post(
  "/start",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = startSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Cấu hình trận đấu không hợp lệ.");
    const d = parsed.data;
    const overrides: Partial<BattleConfig> = {};
    if (d.durationSec !== undefined) overrides.durationSec = d.durationSec;
    if (d.overtimeSec !== undefined) overrides.overtimeSec = d.overtimeSec;
    if (d.targetScore !== undefined) overrides.targetScore = d.targetScore;
    if (d.theme) overrides.theme = d.theme;
    if (d.autoSpotlight !== undefined) overrides.autoSpotlight = d.autoSpotlight;
    if (d.keywordsA) overrides.teamA = { provinceId: d.provinceA, keywords: d.keywordsA };
    if (d.keywordsB) overrides.teamB = { provinceId: d.provinceB, keywords: d.keywordsB };
    if (d.scoring) overrides.scoring = d.scoring as BattleConfig["scoring"];
    const config = makeBattleConfig(d.provinceA, d.provinceB, overrides);
    audit(req.user!.id, "battle.start", { a: d.provinceA, b: d.provinceB, duration: config.durationSec });
    res.json(gameAction(() => battleEngine.start(config)));
  }),
);

router.post(
  "/pause",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "battle.pause");
    res.json(gameAction(() => battleEngine.pause()));
  }),
);

router.post(
  "/resume",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "battle.resume");
    res.json(gameAction(() => battleEngine.resume()));
  }),
);

router.post(
  "/end",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "battle.end");
    res.json(gameAction(() => battleEngine.end("manual")));
  }),
);

router.post(
  "/reset",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    audit(req.user!.id, "battle.reset");
    res.json(battleEngine.reset());
  }),
);

const scoreSchema = z.object({
  side: z.enum(["A", "B"]),
  delta: z.number().int().min(-1_000_000).max(1_000_000).optional(),
  value: z.number().int().min(0).max(1_000_000).optional(),
});

router.post(
  "/score",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const parsed = scoreSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Dữ liệu điểm không hợp lệ.");
    const { side, delta, value } = parsed.data;
    if (delta === undefined && value === undefined) throw badRequest("Cần truyền delta hoặc value.");
    audit(req.user!.id, "battle.score", { side, delta, value });
    res.json(gameAction(() =>
      value !== undefined ? battleEngine.setScore(side as TeamSide, value) : battleEngine.adjustScore(side as TeamSide, delta!),
    ));
  }),
);

router.post(
  "/spotlight",
  requireAdmin,
  requireRole("owner", "operator"),
  asyncHandler((req, res) => {
    const provinceId = typeof req.body?.provinceId === "string" ? req.body.provinceId : "";
    if (!provinceId) throw badRequest("Thiếu provinceId.");
    gameAction(() => battleEngine.triggerSpotlight(provinceId));
    gameEvents.emitEvent(SOCKET_EVENTS.battleSpotlight, battleEngine.getState().spotlight);
    res.json({ spotlight: battleEngine.getState().spotlight });
  }),
);

router.get(
  "/history",
  requireAdmin,
  asyncHandler((req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const rows = all<{
      id: string; province_a: string; province_b: string; score_a: number; score_b: number;
      winner: string | null; status: string; started_at: number | null; ended_at: number | null; config: string;
    }>("SELECT * FROM matches ORDER BY created_at DESC LIMIT ?", limit);
    const history: MatchHistoryRow[] = rows.map((r) => {
      let durationSec = 0;
      try {
        durationSec = (JSON.parse(r.config) as BattleConfig).durationSec ?? 0;
      } catch {
        durationSec = 0;
      }
      const interactions =
        one<{ c: number }>("SELECT COALESCE(SUM(likes + comments + gifts + follows + shares), 0) AS c FROM match_scores WHERE match_id = ?", r.id)?.c ?? 0;
      const giftValue =
        one<{ c: number }>("SELECT COALESCE(SUM(gift_value), 0) AS c FROM match_scores WHERE match_id = ?", r.id)?.c ?? 0;
      return {
        id: r.id,
        provinceA: r.province_a,
        provinceB: r.province_b,
        scoreA: r.score_a,
        scoreB: r.score_b,
        winner: (r.winner as MatchHistoryRow["winner"]) ?? null,
        status: r.status as MatchHistoryRow["status"],
        startedAt: r.started_at,
        endedAt: r.ended_at,
        durationSec,
        interactions,
        giftValue,
      };
    });
    res.json({ matches: history });
  }),
);

router.get(
  "/history/:id/events",
  requireAdmin,
  asyncHandler((req, res) => {
    const id = req.params.id!;
    const match = one<{ id: string }>("SELECT id FROM matches WHERE id = ?", id);
    if (!match) throw notFound("Không tìm thấy trận đấu.");
    const events = all<Record<string, unknown>>(
      "SELECT * FROM match_events WHERE match_id = ? ORDER BY created_at DESC LIMIT 500",
      id,
    );
    res.json({ events });
  }),
);

export const battleRouter = router;
