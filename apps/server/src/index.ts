import { config, ensureRuntimeDirs } from "./config.js";
import { createHttpServer, setupRealtime } from "./app.js";
import { migrate } from "./db/migrate.js";
import { seed, seedSummary } from "./db/seed.js";
import { pruneOldData } from "./db/index.js";
import { logger } from "./lib/audit.js";
import { drillEngine } from "./services/drillEngine.js";
import { battleEngine } from "./services/battleEngine.js";
import { territoryEngine } from "./services/territoryEngine.js";
import { territoryViewerStore } from "./services/territoryViewerStore.js";
import { arenaEngine } from "./services/arenaEngine.js";
import { hubManager } from "./services/hub/manager.js";
import { spinManager } from "./services/spin/manager.js";
import { tikplayManager } from "./services/tikplay/manager.js";
import { miniworldManager } from "./services/miniworld/manager.js";
import { livestreamManager } from "./services/livestream/manager.js";

ensureRuntimeDirs();
migrate();

if (config.isProduction) {
  if (config.sessionSecret === "dev-only-secret-change-me") {
    logger.warn("CẢNH BÁO: SESSION_SECRET đang dùng giá trị mặc định. Hãy đổi trước khi mở công khai!");
  }
  if (config.adminPassword === "ChangeMe123!") {
    logger.warn("CẢNH BÁO: ADMIN_PASSWORD đang dùng giá trị mặc định. Đổi ngay sau lần đăng nhập đầu tiên!");
  }
}

const seedResult = seed();
logger.info(`Dữ liệu khởi tạo: ${seedSummary(seedResult)}.`);
if (seedResult.adminCreated) {
  logger.info(`Tài khoản quản trị đầu tiên: "${config.adminUsername}" (mật khẩu lấy từ ADMIN_PASSWORD trong .env).`);
}

const { server } = createHttpServer();
setupRealtime(server);

if (battleEngine.restoreFromDb()) {
  logger.info("Đã khôi phục trận Vietnam Battle đang dở từ cơ sở dữ liệu (trạng thái tạm dừng).");
}
drillEngine.startLoop();
territoryEngine.setViewerStore(territoryViewerStore);
territoryEngine.startLoop();
arenaEngine.startLoop();
hubManager.startLoop();
void spinManager.start();
tikplayManager.start();
miniworldManager.start();
livestreamManager.restoreDefaultConnection();

pruneOldData();
const pruneTimer = setInterval(() => pruneOldData(), 6 * 3_600_000);
pruneTimer.unref();

server.listen(config.port, () => {
  logger.info(`VIETNAM LIVE GAMES server: http://localhost:${config.port} (${config.nodeEnv})`);
  logger.info(`Cơ sở dữ liệu: ${config.databasePath}`);
});

const shutdown = (signal: string) => {
  logger.info(`Nhận ${signal} - đang dừng máy chủ...`);
  territoryEngine.stopLoop();
  arenaEngine.stopLoop();
  hubManager.stopLoop();
  spinManager.stop();
  tikplayManager.stop();
  miniworldManager.stop();
  try {
    drillEngine.save(true);
  } catch (error) {
    logger.error("Không lưu được trạng thái Deep Drill", error);
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
