import { Router } from "express";
import { TIKPLAY_ACTIONS, TIKPLAY_GAMES, TIKPLAY_GAME_IDS } from "@vlg/shared";
import { asyncHandler } from "../lib/http.js";
import { tikplayManager } from "../services/tikplay/manager.js";
import { tikplayStore } from "../services/tikplay/store.js";

const router = Router();

/** Tổng quan TIKPLAY ARCADE - mỗi game có API, trang và overlay riêng. */
router.get(
  "/dashboard",
  asyncHandler((_req, res) => {
    res.json(tikplayManager.dashboard());
  }),
);

router.get(
  "/games",
  asyncHandler((_req, res) => {
    res.json({
      games: TIKPLAY_GAME_IDS.map((gameId) => ({
        meta: TIKPLAY_GAMES[gameId],
        actions: TIKPLAY_ACTIONS[gameId],
        config: tikplayStore.config(gameId),
        apiBase: `/api/${gameId}`,
        stagePath: `/${gameId}`,
        overlayPath: `/overlay/${gameId}`,
        adminPath: `/admin/${gameId}`,
      })),
    });
  }),
);

export const tikplayRouter = router;
