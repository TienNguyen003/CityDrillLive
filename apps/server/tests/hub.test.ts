import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";

// Mỗi tệp test chạy trong tiến trình riêng: trỏ DB sang tệp tạm trước khi import engine.
process.env.DATABASE_PATH = path.join(os.tmpdir(), `vlg-hub-test-${process.pid}-${Date.now()}.db`);

const { migrate } = await import("../src/db/migrate.js");
migrate();

const { ZombieGameEngine } = await import("../src/services/hub/zombie/ZombieGameEngine.js");
const { ViewerBattleEngine } = await import("../src/services/hub/battle/ViewerBattleEngine.js");

const noop = () => {};

const joinEvent = (userId = "u1") => ({
  id: `join-${userId}-${Math.random()}`,
  type: "join" as const,
  userId,
  username: userId,
  nickname: userId,
  timestamp: Date.now(),
});

test("Zombie: bắt đầu, nhận người chơi và sinh zombie theo đợt", () => {
  const engine = new ZombieGameEngine();
  engine.start();
  assert.equal(engine.status, "running");

  engine.applyAction(joinEvent("u1"), "spawn_player", 1, noop, noop);
  let snap = engine.getSnapshot();
  assert.equal(snap.totalPlayers, 1);
  assert.equal(snap.players[0]?.userId, "u1");

  for (let i = 0; i < 20; i++) engine.tick(100, noop, noop);
  snap = engine.getSnapshot();
  assert.ok(snap.zombies.length > 0, "phải sinh zombie sau khi có người chơi");
});

test("Zombie: quà tặng tăng sức mạnh và hồi máu cho người chơi", () => {
  const engine = new ZombieGameEngine();
  engine.start();
  engine.applyAction(joinEvent("u1"), "spawn_player", 1, noop, noop);
  const before = engine.getSnapshot().players[0]!;
  const beforePower = before.power;
  const beforeMaxHp = before.maxHp;

  engine.applyAction(
    {
      id: `gift-${Date.now()}`,
      type: "gift",
      userId: "u1",
      username: "u1",
      nickname: "u1",
      giftName: "Rose",
      giftCount: 1,
      diamondValue: 100,
      repeatEnd: true,
      timestamp: Date.now(),
    },
    "heal_player",
    100,
    noop,
    noop,
  );

  const after = engine.getSnapshot().players[0]!;
  assert.ok(after.power > beforePower, "power phải tăng khi nhận quà");
  assert.ok(after.maxHp >= beforeMaxHp, "maxHp không được giảm");
});

test("Zombie: đặt wave và triệu hồi boss thủ công", () => {
  const engine = new ZombieGameEngine();
  engine.start();
  engine.setWave(10);
  assert.equal(engine.getSnapshot().wave, 10);
  engine.forceSpawnBoss();
  assert.ok(engine.getSnapshot().zombies.some((z) => z.type === "boss"));
});

test("Viewer Battle: khởi chạy, spawn người chơi thử và kết thúc khi trao thắng", () => {
  const engine = new ViewerBattleEngine();
  engine.start("solo");
  assert.equal(engine.status, "running");

  const p = engine.spawnPlayer("test-1", "Bot 1", "Bot 1", undefined, "wizard", true);
  assert.ok(p);
  for (let i = 0; i < 10; i++) engine.tick(100, noop, noop, noop);

  const snap = engine.getSnapshot();
  assert.equal(snap.mode, "viewer-battle");
  assert.equal(snap.totalPlayers, 1);

  engine.forceWinner("test-1");
  assert.equal(engine.status, "ended");
  assert.equal(engine.getSnapshot().winners[0]?.userId, "test-1");
});

test("Viewer Battle: cấu hình an toàn được kẹp trong giới hạn", () => {
  const engine = new ViewerBattleEngine();
  const cfg = engine.updateConfig({ maxPlayers: 9999, safeZone: { stageCount: 99, minRadius: 1 } });
  assert.equal(cfg.maxPlayers, 100);
  assert.equal(cfg.safeZone.stageCount, 8);
  assert.equal(cfg.safeZone.minRadius, 60);
});
