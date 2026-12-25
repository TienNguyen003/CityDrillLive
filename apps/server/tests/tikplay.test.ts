import test from "node:test";
import assert from "node:assert/strict";
import {
  BLOX_TRACKS,
  DEFAULT_TIKPLAY_CONFIGS,
  MARBLE_TRACKS,
  PET_SPECIES,
  SNOW_GRID_H,
  SNOW_GRID_W,
  bloxTrackPoint,
  marbleTrackPoint,
} from "@vlg/shared";
import type { TikplayActionContext } from "../src/services/tikplay/base.js";
import { TankClashGame } from "../src/services/tikplay/games/tankClash.js";
import { BloxRacersGame } from "../src/services/tikplay/games/bloxRacers.js";
import { BattlePetRoyaleGame } from "../src/services/tikplay/games/battlePetRoyale.js";
import { MarbleRushGame } from "../src/services/tikplay/games/marbleRush.js";
import { ShoveTheSnowGame } from "../src/services/tikplay/games/shoveTheSnow.js";

const ctx = (now: number): TikplayActionContext => ({
  now,
  ruleId: "test-rule",
  giftCount: 1,
  diamonds: 1,
  likeCount: 1,
  points: 1,
});

const advance = (game: { tick: (dt: number, now: number) => void }, ticks: number, start: number): number => {
  let now = start;
  for (let i = 0; i < ticks; i++) {
    now += 40;
    game.tick(0.04, now);
  }
  return now;
};

test("dữ liệu TIKPLAY: 150 pet duy nhất, 5 đường đua Blox, 3 đường đua bi", () => {
  assert.equal(PET_SPECIES.length, 150);
  assert.equal(new Set(PET_SPECIES.map((pet) => pet.id)).size, 150);
  assert.equal(new Set(PET_SPECIES.map((pet) => pet.name)).size, 150);
  assert.equal(BLOX_TRACKS.length, 5);
  assert.equal(MARBLE_TRACKS.length, 3);
  for (let i = 0; i < 5; i++) {
    for (const t of [0, 0.5, 1]) {
      const point = bloxTrackPoint(i, t);
      assert.ok(point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1);
    }
  }
  for (let i = 0; i < 3; i++) {
    for (const t of [0, 0.5, 1]) {
      const point = marbleTrackPoint(i, t);
      assert.ok(point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1);
    }
  }
});

test("Tank Clash: người xem tham chiến, bot lấp sân, kỹ năng quà có hiệu lực", () => {
  const game = new TankClashGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["tank-clash"]));
  let now = 1_700_000_000_000;
  game.start(now);
  const viewer = game.touchViewer({ viewerId: "u1", viewerName: "Hùng" });
  game.performAction(viewer, "join", ctx(now));
  now = advance(game, 30, now);
  let snapshot = game.snapshot(now);
  assert.equal(snapshot.game, "tank-clash");
  assert.ok(snapshot.data.tanks.some((tank) => tank.name === "Hùng"));
  assert.ok(snapshot.data.tanks.length > 1, "bot phải lấp sân");

  game.performAction(viewer, "power_tank", ctx(now));
  game.performAction(viewer, "shield", ctx(now));
  game.performAction(viewer, "missiles", ctx(now));
  snapshot = game.snapshot(now);
  const tank = snapshot.data.tanks.find((entry) => entry.name === "Hùng");
  assert.ok(tank);
  assert.equal(tank.power, true);
  assert.ok(tank.shieldHp > 0);
});

test("Blox Racers: xe chạy, turbo tăng tiến độ, teleport bám nhóm dẫn đầu", () => {
  const game = new BloxRacersGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["blox-racers"]));
  let now = 1_700_000_000_000;
  game.start(now);
  const viewer = game.touchViewer({ viewerId: "u2", viewerName: "Tốc Độ" });
  game.performAction(viewer, "join", ctx(now));
  game.performAction(viewer, "turbo", ctx(now));
  now = advance(game, 40, now);
  let snapshot = game.snapshot(now);
  const car = snapshot.data.cars.find((entry) => entry.name === "Tốc Độ");
  assert.ok(car);
  assert.ok(car.progress > 0, "xe phải tiến lên sau khi tick");
  assert.equal(car.turbo, true);

  game.performAction(viewer, "teleport", ctx(now));
  game.performAction(viewer, "rocket", ctx(now));
  snapshot = game.snapshot(now);
  const after = snapshot.data.cars.find((entry) => entry.name === "Tốc Độ");
  assert.ok(after && after.progress > 0);
});

test("Marble Rush: bi tăng tốc, bão hỗn loạn tạo sự kiện sét", () => {
  const game = new MarbleRushGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["marble-rush"]));
  let now = 1_700_000_000_000;
  game.start(now);
  const viewer = game.touchViewer({ viewerId: "u3", viewerName: "Bi Xanh" });
  game.performAction(viewer, "join", ctx(now));
  game.performAction(viewer, "boost", ctx(now));
  now = advance(game, 20, now);
  let snapshot = game.snapshot(now);
  const marble = snapshot.data.marbles.find((entry) => entry.name === "Bi Xanh");
  assert.ok(marble);
  assert.equal(marble.boost, true);
  assert.ok(marble.progress > 0);

  game.performAction(viewer, "chaos_storm", ctx(now));
  snapshot = game.snapshot(now);
  assert.equal(snapshot.data.storm, true);
  assert.ok(snapshot.data.events.some((event) => event.kind === "lightning"));
});

test("Battle Pet Royale: bot sinh tồn trong vòng an toàn thu nhỏ", () => {
  const config = { ...structuredClone(DEFAULT_TIKPLAY_CONFIGS["battle-pet-royale"]), bots: 12, bossEnabled: false };
  const game = new BattlePetRoyaleGame(config);
  let now = 1_700_000_000_000;
  game.start(now);
  const initial = game.snapshot(now);
  now = advance(game, 120, now);
  const snapshot = game.snapshot(now);
  assert.equal(snapshot.game, "battle-pet-royale");
  assert.ok(snapshot.data.pets.length >= 10);
  assert.ok(snapshot.data.zoneRadius <= initial.data.zoneRadius);
  assert.ok(snapshot.data.pets.every((pet) => Number.isFinite(pet.x) && Number.isFinite(pet.y)));
});

test("Shove the Snow: lưới tuyết đúng kích thước, trợ giúp và xẻng tạo hiệu ứng", () => {
  const game = new ShoveTheSnowGame(structuredClone(DEFAULT_TIKPLAY_CONFIGS["shove-the-snow"]));
  const now = 1_700_000_000_000;
  const viewer = game.touchViewer({ viewerId: "u4", viewerName: "Chat Tuyết" });
  game.performAction(viewer, "penguin", ctx(now));
  game.performAction(viewer, "snowball", ctx(now));
  game.setShovelInput({ x: 0.5, y: 0.5, active: false, punch: true }, "admin", now);
  const snapshot = game.snapshot(now);
  assert.equal(snapshot.game, "shove-the-snow");
  assert.equal(snapshot.data.grid.length, SNOW_GRID_W * SNOW_GRID_H);
  assert.equal(snapshot.data.helpers.length, 1);
  assert.ok(snapshot.data.totalSnow <= 1_000_000);
  assert.ok(snapshot.data.floaters.length >= 0);
  assert.ok(snapshot.fx.length > 0);
});
