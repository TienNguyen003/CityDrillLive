import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = path.dirname(fileURLToPath(import.meta.url));
/** apps/server (hoạt động cả khi chạy src/ lẫn dist/). */
export const serverRoot = path.resolve(here, "..");
export const repoRoot = path.resolve(serverRoot, "../..");

// .env ở thư mục gốc repo; biến môi trường thật luôn được ưu tiên.
dotenv.config({ path: path.join(repoRoot, ".env") });
dotenv.config({ path: path.join(serverRoot, ".env") });

const int = (value: string | undefined, fallback: number): number => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const NODE_ENV = process.env.NODE_ENV ?? "development";

export const config = {
  nodeEnv: NODE_ENV,
  isProduction: NODE_ENV === "production",
  port: int(process.env.PORT, 4000),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  sessionSecret: process.env.SESSION_SECRET ?? "dev-only-secret-change-me",
  sessionTtlMs: int(process.env.SESSION_TTL_HOURS, 12) * 3_600_000,
  adminUsername: process.env.ADMIN_USERNAME ?? "admin",
  adminPassword: process.env.ADMIN_PASSWORD ?? "ChangeMe123!",
  databasePath: path.resolve(serverRoot, process.env.DATABASE_PATH ?? "data/vietnam-live-games.db"),
  uploadsDir: path.resolve(serverRoot, "data/uploads"),
  overlayToken: process.env.OVERLAY_TOKEN ?? "overlay-demo-token",
  livestreamMode: (process.env.LIVESTREAM_MODE ?? "demo") as "demo" | "bridge",
  bridgeUrl: process.env.LIVESTREAM_BRIDGE_URL ?? "",
  bridgeSecret: process.env.LIVESTREAM_BRIDGE_SECRET ?? "",
  cookieName: "vlg_session",
};

export const ensureRuntimeDirs = (): void => {
  for (const dir of [path.dirname(config.databasePath), config.uploadsDir]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
};
