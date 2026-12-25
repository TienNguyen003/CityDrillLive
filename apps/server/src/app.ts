import express from "express";
import type { NextFunction, Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "node:http";
import type { Server as HttpServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import { SOCKET_EVENTS, TIKPLAY_EVENTS, TIKPLAY_GAME_IDS } from "@vlg/shared";
import { config, repoRoot } from "./config.js";
import { runtime } from "./lib/runtime.js";
import { ApiError } from "./lib/http.js";
import { requireCsrf } from "./lib/auth.js";
import { gameEvents } from "./lib/events.js";
import { getSessionUser, sessionIdFromCookieHeader } from "./lib/sessions.js";
import { getOverlayToken } from "./services/settings.js";
import { safeEqual } from "./lib/tokens.js";
import { battleEngine } from "./services/battleEngine.js";
import { drillEngine } from "./services/drillEngine.js";
import { territoryEngine } from "./services/territoryEngine.js";
import { arenaEngine } from "./services/arenaEngine.js";
import { hubManager } from "./services/hub/manager.js";
import { spinManager } from "./services/spin/manager.js";
import { tikplayManager } from "./services/tikplay/manager.js";
import { MINIWORLD_EVENT, miniworldManager } from "./services/miniworld/manager.js";
import { livestreamManager } from "./services/livestream/manager.js";
import { authRouter } from "./routes/auth.js";
import { battleRouter } from "./routes/battle.js";
import { provincesRouter } from "./routes/provinces.js";
import { drillRouter } from "./routes/drill.js";
import { territoryRouter } from "./routes/territory.js";
import { arenaRouter } from "./routes/arena.js";
import { hubRouter } from "./routes/hub.js";
import { spinRouter } from "./routes/spin.js";
import { tikplayRouter } from "./routes/tikplay.js";
import { createTikplayGameRouter } from "./routes/tikplayGame.js";
import { miniworldRouter } from "./routes/miniworld.js";
import { detectiveRouter } from "./routes/detective.js";
import { detectiveAdminRouter } from "./routes/detectiveAdmin.js";
import { giftsRouter } from "./routes/gifts.js";
import { connectionsRouter } from "./routes/connections.js";
import { overlaysRouter } from "./routes/overlays.js";
import { settingsRouter } from "./routes/settings.js";
import { historyRouter } from "./routes/history.js";
import { statsRouter } from "./routes/stats.js";
import { uploadsRouter } from "./routes/uploads.js";

export const createApp = (): express.Express => {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(express.json({ limit: "1mb" }));
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, app: "VIETNAM LIVE GAMES", version: runtime.version, uptimeSec: Math.round((Date.now() - runtime.startedAt) / 1000) });
  });

  app.use("/api", requireCsrf);
  app.use("/api/auth", authRouter);
  app.use("/api/battle", battleRouter);
  app.use("/api/provinces", provincesRouter);
  app.use("/api/drill", drillRouter);
  app.use("/api/territory", territoryRouter);
  app.use("/api/arena", arenaRouter);
  app.use("/api/hub", hubRouter);
  app.use("/api/spin", spinRouter);
  app.use("/api/tikplay", tikplayRouter);
  // Mỗi game TIKPLAY có API riêng: /api/tank-clash, /api/blox-racers, ...
  for (const gameId of TIKPLAY_GAME_IDS) app.use(`/api/${gameId}`, createTikplayGameRouter(gameId));
  app.use("/api/miniworld", miniworldRouter);
  app.use("/api/detective/admin", detectiveAdminRouter);
  app.use("/api/detective", detectiveRouter);
  app.use("/api/gifts", giftsRouter);
  app.use("/api/connections", connectionsRouter);
  app.use("/api/overlays", overlaysRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/history", historyRouter);
  app.use("/api/stats", statsRouter);
  app.use("/api/uploads", uploadsRouter);

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API không tồn tại." });
  });

  app.use(
    "/uploads",
    express.static(config.uploadsDir, {
      maxAge: "1d",
      setHeaders: (res) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Security-Policy", "default-src 'none'");
      },
    }),
  );

  const webDist = path.resolve(repoRoot, "apps/web/dist");
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist, { maxAge: "1h", index: false }));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api") || req.path.startsWith("/socket.io") || req.path.startsWith("/uploads")) {
        return next();
      }
      // index.html trỏ tới các chunk có hash đổi sau mỗi lần build - không được cache
      // để trình duyệt/OBS không nạp nhầm chunk cũ đã bị xoá.
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.sendFile(path.join(webDist, "index.html"));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    const e = err as { name?: string; message?: string; status?: number };
    if (e?.name === "MulterError" || e?.message?.includes("Chỉ chấp nhận ảnh")) {
      res.status(400).json({ error: e.message ?? "Tệp tải lên không hợp lệ." });
      return;
    }
    if (e?.status === 400 && e.message?.includes("JSON")) {
      res.status(400).json({ error: "JSON không hợp lệ." });
      return;
    }
    console.error("[vlg] Lỗi không xử lý:", err);
    res.status(500).json({ error: "Lỗi máy chủ nội bộ." });
  });

  return app;
};

export const createHttpServer = (): { server: HttpServer; app: express.Express } => {
  const app = createApp();
  return { app, server: createServer(app) };
};

export const setupRealtime = (server: HttpServer): SocketServer => {
  const io = new SocketServer(server, {
    serveClient: false,
    cors: config.isProduction ? undefined : { origin: config.webOrigin, credentials: true },
    maxHttpBufferSize: 256 * 1024,
  });

  io.use((socket, next) => {
    const cookieUser = getSessionUser(sessionIdFromCookieHeader(socket.handshake.headers.cookie));
    const tokenRaw = socket.handshake.auth?.token ?? socket.handshake.query.token;
    const token = typeof tokenRaw === "string" ? tokenRaw : "";
    if (cookieUser) {
      socket.data.role = "admin";
      socket.data.username = cookieUser.username;
    } else if (token && safeEqual(token, getOverlayToken())) {
      socket.data.role = "overlay";
    } else {
      socket.data.role = "public";
    }
    // Kênh realtime chỉ để đọc trạng thái công khai; mọi thao tác ghi đều qua REST có xác thực.
    next();
  });

  io.on("connection", (socket) => {
    runtime.socketClients = io.engine.clientsCount;
    socket.emit(SOCKET_EVENTS.battleState, battleEngine.getState());
    socket.emit(SOCKET_EVENTS.drillState, drillEngine.getState());
    socket.emit(SOCKET_EVENTS.territoryState, territoryEngine.getState());
    const territoryInit = territoryEngine.getInit();
    if (territoryInit) socket.emit(SOCKET_EVENTS.territoryInit, territoryInit);
    socket.emit(SOCKET_EVENTS.arenaState, arenaEngine.getState());
    socket.emit(SOCKET_EVENTS.hubSnapshot, hubManager.getSnapshot());
    socket.emit(SOCKET_EVENTS.hubStatus, hubManager.getSystemStatus());
    if (spinManager.engine) socket.emit(SOCKET_EVENTS.spinState, spinManager.engine.snapshot());
    for (const gameId of TIKPLAY_GAME_IDS) {
      socket.emit(TIKPLAY_EVENTS.state(gameId), tikplayManager.snapshotOf(gameId));
    }
    socket.emit(TIKPLAY_EVENTS.dashboard, tikplayManager.dashboard());
    socket.on("tikplay:input", (message: unknown) => {
      // Chỉ admin đang đăng nhập mới được điều khiển xẻng của streamer.
      if (socket.data.role !== "admin") return;
      tikplayManager.handleShovelInput(message, String(socket.data.username ?? "Streamer"));
    });
    socket.emit(MINIWORLD_EVENT, miniworldManager.getHello());
    socket.on("miniworld:client", (message: Record<string, unknown>) => {
      miniworldManager.handleClientMessage(message ?? {});
    });
    socket.emit(SOCKET_EVENTS.liveState, livestreamManager.getState());
    socket.on("disconnect", () => {
      runtime.socketClients = io.engine.clientsCount;
    });
  });

  gameEvents.subscribe(({ name, payload }) => {
    io.emit(name, payload);
  });

  return io;
};
