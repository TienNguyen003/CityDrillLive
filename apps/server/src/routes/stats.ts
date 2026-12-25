import { Router } from "express";
import os from "node:os";
import { all, one, parseJson } from "../db/index.js";
import { requireAdmin } from "../lib/auth.js";
import { asyncHandler } from "../lib/http.js";
import { runtime } from "../lib/runtime.js";
import { battleEngine } from "../services/battleEngine.js";
import { drillEngine } from "../services/drillEngine.js";
import { livestreamManager } from "../services/livestream/manager.js";

const router = Router();

router.get(
  "/overview",
  requireAdmin,
  asyncHandler((_req, res) => {
    const battle = battleEngine.getState();
    const drill = drillEngine.getState();
    const live = livestreamManager.getState();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const provinces = one<{ c: number }>("SELECT COUNT(*) AS c FROM provinces")?.c ?? 0;
    const matches = one<{ c: number }>("SELECT COUNT(*) AS c FROM matches")?.c ?? 0;
    const matchesToday = one<{ c: number }>("SELECT COUNT(*) AS c FROM matches WHERE created_at >= ?", todayStart.getTime())?.c ?? 0;
    const eventsToday = one<{ c: number }>("SELECT COUNT(*) AS c FROM viewer_events WHERE received_at >= ?", todayStart.getTime())?.c ?? 0;
    const gifts = one<{ c: number }>("SELECT COUNT(*) AS c FROM gifts WHERE enabled = 1")?.c ?? 0;
    const logs = all<{ id: string; category: string; level: string; message: string; created_at: number }>(
      "SELECT id, category, level, message, created_at FROM event_logs ORDER BY created_at DESC LIMIT 8",
    );
    const viewerEvents = all<{ id: string; type: string; viewer_name: string; gift_id: string | null; payload: string; received_at: number }>(
      "SELECT id, type, viewer_name, gift_id, payload, received_at FROM viewer_events ORDER BY received_at DESC LIMIT 8",
    );
    res.json({
      server: {
        status: "online",
        version: runtime.version,
        uptimeSec: Math.round((Date.now() - runtime.startedAt) / 1000),
        socketClients: runtime.socketClients,
        memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
        platform: os.platform(),
        node: process.version,
      },
      battle: {
        status: battle.status,
        matchId: battle.matchId,
        leader: battle.leader,
        scoreA: battle.teamA?.score ?? 0,
        scoreB: battle.teamB?.score ?? 0,
        provinceA: battle.teamA?.provinceId ?? null,
        provinceB: battle.teamB?.provinceId ?? null,
        remainingSec: battle.remainingSec,
        interactions: battle.totals.interactions,
      },
      drill: {
        status: drill.status,
        depth: drill.machine.depth,
        maxDepth: drill.machine.maxDepthReached,
        layer: drill.layerName,
        money: drill.money,
        fuel: drill.machine.fuel,
        maxFuel: drill.machine.maxFuel,
        durability: drill.machine.durability,
        health: drill.machine.health,
      },
      live,
      counts: { provinces, matches, matchesToday, eventsToday, gifts },
      recentLogs: logs.map((l) => ({ id: l.id, category: l.category, level: l.level, message: l.message, createdAt: l.created_at })),
      recentEvents: viewerEvents.map((e) => ({
        id: e.id,
        type: e.type,
        viewerName: e.viewer_name,
        giftId: e.gift_id,
        receivedAt: e.received_at,
        payload: parseJson<Record<string, unknown>>(e.payload, {}),
      })),
    });
  }),
);

export const statsRouter = router;
