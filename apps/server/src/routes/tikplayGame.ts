import { Router } from "express";
import { z } from "zod";
import { TIKPLAY_ACTIONS, TIKPLAY_GAMES } from "@vlg/shared";
import type { TikplayGameId } from "@vlg/shared";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { tikplayManager } from "../services/tikplay/manager.js";
import { tikplayStore } from "../services/tikplay/store.js";

const operatorOnly = [requireAdmin, requireRole("owner", "operator")] as const;

/**
 * API riêng cho một game TIKPLAY - mỗi game được mount tại /api/<game-id>
 * giống các game khác của nền tảng (spin, hub, territory...).
 */
export const createTikplayGameRouter = (gameId: TikplayGameId): Router => {
  const router = Router();
  const meta = TIKPLAY_GAMES[gameId];

  // -------------------------------------------------------------------------
  // Công khai (chỉ đọc)
  // -------------------------------------------------------------------------

  router.get(
    "/state",
    asyncHandler((_req, res) => {
      res.json(tikplayManager.snapshotOf(gameId));
    }),
  );

  router.get(
    "/leaderboard",
    asyncHandler((_req, res) => {
      const snapshot = tikplayManager.snapshotOf(gameId);
      res.json({ game: gameId, round: snapshot.round, leaderboard: snapshot.leaderboard, viewers: snapshot.viewers });
    }),
  );

  router.get(
    "/meta",
    asyncHandler((_req, res) => {
      res.json({ meta, actions: TIKPLAY_ACTIONS[gameId] });
    }),
  );

  // -------------------------------------------------------------------------
  // Điều khiển (admin)
  // -------------------------------------------------------------------------

  router.post(
    "/control",
    ...operatorOnly,
    asyncHandler((req, res) => {
      const parsed = z.object({ action: z.enum(["start", "pause", "resume", "stop", "reset"]) }).safeParse(req.body ?? {});
      if (!parsed.success) throw badRequest("Hành động điều khiển không hợp lệ.");
      const action = parsed.data.action;
      audit(req.user!.id, `tikplay.${gameId}.${action}`);
      const status =
        action === "start"
          ? tikplayManager.startGame(gameId)
          : action === "pause"
            ? tikplayManager.pauseGame(gameId)
            : action === "resume"
              ? tikplayManager.resumeGame(gameId)
              : action === "stop"
                ? tikplayManager.stopGame(gameId)
                : tikplayManager.resetGame(gameId);
      res.json({ ok: true, game: gameId, status });
    }),
  );

  // -------------------------------------------------------------------------
  // Cấu hình & mapping (admin)
  // -------------------------------------------------------------------------

  router.get(
    "/config",
    ...operatorOnly,
    asyncHandler((_req, res) => {
      res.json(tikplayStore.config(gameId));
    }),
  );

  const effectsSchema = z.object({
    particles: z.boolean().optional(),
    screenShake: z.boolean().optional(),
    banners: z.boolean().optional(),
    confetti: z.boolean().optional(),
  });

  const spamSchema = z.object({
    maxActionsPerUserPerMinute: z.number().int().min(1).max(5000).optional(),
    minActionIntervalMs: z.number().int().min(0).max(60_000).optional(),
    maxGiftBurst: z.number().int().min(1).max(500).optional(),
  });

  const configSchema = z.object({
    autoStart: z.boolean().optional(),
    roundSeconds: z.number().int().min(20).max(3600).optional(),
    maxViewers: z.number().int().min(2).max(500).optional(),
    maxEntities: z.number().int().min(1).max(200).optional(),
    bots: z.number().int().min(0).max(100).optional(),
    bossEnabled: z.boolean().optional(),
    effects: effectsSchema.optional(),
    spam: spamSchema.optional(),
    options: z.record(z.union([z.number(), z.string(), z.boolean()])).optional(),
  });

  router.put(
    "/config",
    ...operatorOnly,
    asyncHandler((req, res) => {
      const parsed = configSchema.safeParse(req.body ?? {});
      if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Cấu hình không hợp lệ.");
      const config = tikplayManager.updateConfig(gameId, parsed.data);
      audit(req.user!.id, `tikplay.${gameId}.config`);
      res.json({ ok: true, config });
    }),
  );

  router.post(
    "/config/reset",
    ...operatorOnly,
    asyncHandler((req, res) => {
      const config = tikplayManager.resetConfig(gameId);
      audit(req.user!.id, `tikplay.${gameId}.config.reset`);
      res.json({ ok: true, config });
    }),
  );

  const ruleSchema = z.object({
    id: z.string().min(1).max(160),
    trigger: z.enum(["gift", "like", "comment", "follow", "share"]),
    match: z.string().max(160),
    action: z.string().min(1).max(80),
    enabled: z.boolean(),
    cooldownSec: z.number().min(0).max(3600),
    points: z.number().min(1).max(10_000),
  });

  router.post(
    "/rules",
    ...operatorOnly,
    asyncHandler((req, res) => {
      const parsed = z.object({ rules: z.array(ruleSchema).max(200) }).safeParse(req.body ?? {});
      if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Bảng mapping không hợp lệ.");
      const config = tikplayManager.saveRules(gameId, parsed.data.rules);
      audit(req.user!.id, `tikplay.${gameId}.rules`, { count: parsed.data.rules.length });
      res.json({ ok: true, config });
    }),
  );

  // -------------------------------------------------------------------------
  // Công cụ test (admin)
  // -------------------------------------------------------------------------

  router.post(
    "/test/event",
    ...operatorOnly,
    asyncHandler((req, res) => {
      const parsed = z
        .object({
          type: z.enum(["comment", "like", "gift", "follow", "share"]),
          viewerName: z.string().min(1).max(60).default("Tester"),
          giftName: z.string().max(120).optional(),
          comment: z.string().max(300).optional(),
          likeCount: z.number().int().min(1).max(500).optional(),
        })
        .safeParse(req.body ?? {});
      if (!parsed.success) throw badRequest("Dữ liệu test không hợp lệ.");
      const event = tikplayManager.simulate(gameId, parsed.data);
      res.json({ ok: true, event, snapshot: tikplayManager.snapshotOf(gameId) });
    }),
  );

  return router;
};
