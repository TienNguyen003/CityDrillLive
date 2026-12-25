/**
 * TIKTOK LIVE BRIDGE
 * ------------------
 * Kết nối TikTok Live thật bằng thư viện `tiktok-live-connector` và phát sự kiện
 * cho VIETNAM LIVE GAMES qua WebSocket (đúng định dạng bridge của dự án).
 *
 *   TikTok Live  ->  connector này  ->  ws://localhost:4010  ->  app chính
 *
 * Chạy:  npm run bridge:tiktok   (cần TIKTOK_USERNAME trong .env)
 * Không lưu mật khẩu TikTok; chỉ tuỳ chọn dùng cookie phiên nếu bạn tự cấu hình.
 */
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { WebSocket, WebSocketServer } from "ws";
import { TikTokLiveConnection } from "tiktok-live-connector";
import type { TikTokLiveConstructorConnectionOptions } from "tiktok-live-connector";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");
dotenv.config({ path: path.join(repoRoot, ".env") });

const PORT = Number(process.env.BRIDGE_PORT ?? 4010);
const TOKEN = process.env.BRIDGE_TOKEN ?? "";
const USERNAME = (process.env.TIKTOK_USERNAME ?? "").replace(/^@/, "").trim();
const SESSION_ID = process.env.TIKTOK_SESSION_ID ?? "";
const SESSION_IDC = process.env.TIKTOK_IDC ?? "";
const TEST_MODE = process.env.BRIDGE_TEST_MODE === "1";

interface BridgeEvent {
  id: string;
  type: "comment" | "gift" | "like" | "follow" | "share";
  viewerId: string;
  viewerName: string;
  avatar?: string;
  comment?: string;
  giftId?: string;
  giftName?: string;
  giftCount?: number;
  diamondCount?: number;
  likeCount?: number;
  ts: number;
}

const log = (...args: unknown[]) => console.log("[tiktok-bridge]", ...args);

// ---------------------------------------------------------------------------
// WebSocket bridge
// ---------------------------------------------------------------------------

const clients = new Set<WebSocket>();
const seen = new Set<string>();
const seenOrder: string[] = [];
const counts: Record<string, number> = {};
let lastEventAt = 0;
let tiktokState = USERNAME ? "starting" : "no-username";

const broadcast = (event: BridgeEvent): void => {
  if (seen.has(event.id)) return;
  seen.add(event.id);
  seenOrder.push(event.id);
  if (seenOrder.length > 5000) {
    const old = seenOrder.shift();
    if (old) seen.delete(old);
  }
  counts[event.type] = (counts[event.type] ?? 0) + 1;
  lastEventAt = Date.now();
  const payload = JSON.stringify({ event });
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) client.send(payload);
  }
};

const readBody = (req: http.IncomingMessage): Promise<string> =>
  new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        tiktok: tiktokState,
        username: USERNAME || null,
        clients: clients.size,
        lastEventAt,
        counts,
      }),
    );
    return;
  }
  // Chỉ bật khi BRIDGE_TEST_MODE=1: bơm sự kiện giả để kiểm tra đường truyền bridge.
  if (TEST_MODE && req.method === "POST" && url.pathname === "/inject") {
    try {
      const body = JSON.parse(await readBody(req)) as Partial<BridgeEvent>;
      broadcast({
        id: body.id ?? `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        type: body.type ?? "comment",
        viewerId: body.viewerId ?? "test-viewer",
        viewerName: body.viewerName ?? "Test Viewer",
        ...(body.avatar ? { avatar: body.avatar } : {}),
        comment: body.comment,
        giftId: body.giftId,
        giftName: body.giftName,
        giftCount: body.giftCount,
        diamondCount: body.diamondCount,
        likeCount: body.likeCount,
        ts: Date.now(),
      });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch {
      res.writeHead(400);
      res.end("invalid json");
    }
    return;
  }
  res.writeHead(404);
  res.end("not found");
});

const wss = new WebSocketServer({ server });
wss.on("connection", (socket, req) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  if (TOKEN && url.searchParams.get("token") !== TOKEN) {
    socket.close(4001, "invalid token");
    return;
  }
  clients.add(socket);
  log(`client kết nối (${clients.size} tổng)`);
  socket.on("close", () => {
    clients.delete(socket);
    log(`client ngắt (${clients.size} còn lại)`);
  });
});

server.listen(PORT, () => {
  log(`WebSocket bridge: ws://localhost:${PORT}${TOKEN ? " (cần token)" : ""}`);
  if (TEST_MODE) log(`TEST MODE: POST http://localhost:${PORT}/inject để bơm sự kiện giả.`);
  void connectTikTok();
});

// ---------------------------------------------------------------------------
// TikTok Live connector
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;

const record = (value: unknown): Raw => (value && typeof value === "object" ? (value as Raw) : {});
const str = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : fallback);
const num = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) ? value : undefined);

const userOf = (data: Raw): { viewerId: string; viewerName: string; avatar?: string } => {
  const user = record(data.user);
  const avatar = str(user.profilePictureUrl) || str(user.avatarThumb);
  return {
    viewerId: str(user.userId) || str(user.uniqueId) || "unknown",
    viewerName: str(user.nickname) || str(user.uniqueId) || "Khán giả",
    ...(avatar ? { avatar } : {}),
  };
};

const eventId = (data: Raw, prefix: string): string => {
  const common = record(data.common);
  return str(common.msgId) || str(data.msgId) || `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

let connection: TikTokLiveConnection | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;
let stopped = false;

const scheduleRetry = (reason: string): void => {
  if (stopped || !USERNAME) return;
  if (retryTimer) clearTimeout(retryTimer);
  retryAttempt++;
  const delay = Math.min(60_000, 5000 * Math.pow(1.6, Math.min(6, retryAttempt)));
  tiktokState = `retry-${Math.round(delay / 1000)}s`;
  log(`${reason} - thử lại sau ${Math.round(delay / 1000)}s (lần ${retryAttempt}).`);
  retryTimer = setTimeout(() => void connectTikTok(), delay);
};

const connectTikTok = async (): Promise<void> => {
  if (!USERNAME) {
    tiktokState = "no-username";
    log("Chưa có TIKTOK_USERNAME trong .env - bridge vẫn chạy nhưng chưa nối TikTok.");
    return;
  }
  tiktokState = "connecting";
  log(`Đang kết nối tới @${USERNAME}...`);
  const options: TikTokLiveConstructorConnectionOptions = {
    processInitialData: false,
    enableExtendedGiftInfo: true,
  };
  if (SESSION_ID) {
    options.session = {
      cookie: { type: "cookie", value: { sessionId: SESSION_ID, ttTargetIdc: SESSION_IDC } },
    };
  }

  connection = new TikTokLiveConnection(USERNAME, options);

  // Thư viện là TypedEventEmitter lúc chạy nhưng .on không lộ trong .d.ts của bản này.
  const events = connection as unknown as {
    on: (name: string, handler: (payload: unknown) => void) => void;
  };

  events.on("connected", (state) => {
    retryAttempt = 0;
    tiktokState = "connected";
    log(`Đã kết nối phòng live (roomId: ${str(record(state).roomId, "?")}).`);
  });
  events.on("disconnected", () => {
    tiktokState = "disconnected";
    scheduleRetry("Mất kết nối TikTok");
  });
  events.on("streamEnd", () => {
    tiktokState = "stream-ended";
    scheduleRetry("Buổi live đã kết thúc");
  });
  events.on("error", (error) => {
    tiktokState = "error";
    log("Lỗi TikTok connector:", error instanceof Error ? error.message : String(error));
    scheduleRetry("Lỗi connector");
  });

  events.on("chat", (raw) => {
    const data = record(raw);
    broadcast({
      id: eventId(data, "chat"),
      type: "comment",
      ...userOf(data),
      comment: str(data.comment),
      ts: Date.now(),
    });
  });

  events.on("gift", (raw) => {
    const data = record(raw);
    // Quà combo gửi nhiều lần: chỉ chốt khi kết thúc chuỗi để không nhân đôi.
    const giftType = num(data.giftType) ?? 0;
    const repeatEnd = data.repeatEnd !== false;
    if (giftType === 1 && !repeatEnd) return;
    const extended = record(data.extendedGiftInfo);
    broadcast({
      id: eventId(data, "gift"),
      type: "gift",
      ...userOf(data),
      giftId: str(data.giftId) || str(extended.id),
      giftName: str(extended.name) || str(data.giftName) || "Quà",
      giftCount: num(data.repeatCount) ?? num(data.comboCount) ?? 1,
      diamondCount: num(extended.diamond_count) ?? num(data.diamondCount) ?? 0,
      ts: Date.now(),
    });
  });

  events.on("like", (raw) => {
    const data = record(raw);
    broadcast({
      id: eventId(data, "like"),
      type: "like",
      ...userOf(data),
      likeCount: num(data.likeCount) ?? 1,
      ts: Date.now(),
    });
  });

  events.on("follow", (raw) => {
    const data = record(raw);
    broadcast({ id: eventId(data, "follow"), type: "follow", ...userOf(data), ts: Date.now() });
  });

  events.on("share", (raw) => {
    const data = record(raw);
    broadcast({ id: eventId(data, "share"), type: "share", ...userOf(data), ts: Date.now() });
  });

  try {
    await connection.connect();
  } catch (error) {
    tiktokState = "error";
    log("Không kết nối được:", error instanceof Error ? error.message : String(error));
    scheduleRetry("Kết nối thất bại");
  }
};

const shutdown = (): void => {
  stopped = true;
  if (retryTimer) clearTimeout(retryTimer);
  void connection?.disconnect();
  for (const client of clients) client.close();
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
