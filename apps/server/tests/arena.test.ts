import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ARENA_CAPTURE,
  arenaApplyPower,
  arenaComebackFactor,
  arenaPhaseMultiplier,
  arenaTileCounts,
  arenaWeakestTileIndex,
  createArenaTiles,
  parseArenaCommand,
} from "@vlg/shared";
import { ArenaEngine } from "../src/services/arenaEngine.js";
import type { ArenaStartOptions } from "../src/services/arenaEngine.js";

const setup = (options: ArenaStartOptions = {}) => {
  let clock = 1_700_000_000_000;
  const engine = new ArenaEngine({ persist: false, enableTimer: false, autoNext: false, now: () => clock });
  engine.start({ durationSec: 600, ...options });
  return {
    engine,
    advance: (ms: number) => {
      clock += ms;
    },
  };
};

const TEAMS = [
  { side: "A" as const, aliases: ["HN", "Hà Nội", "Hanoi"] },
  { side: "B" as const, aliases: ["SG", "HCM", "TP.HCM", "Sài Gòn"] },
];

test("parseArenaCommand nhận diện tỉnh và số ô", () => {
  const hn = parseArenaCommand("HN 3", TEAMS);
  assert.equal(hn?.side, "A");
  assert.equal(hn?.tileIndex, 2);

  const sg = parseArenaCommand("sg 1", TEAMS);
  assert.equal(sg?.side, "B");
  assert.equal(sg?.tileIndex, 0);

  const fullName = parseArenaCommand("Hà Nội cố lên", TEAMS);
  assert.equal(fullName?.side, "A");
  assert.equal(fullName?.tileIndex, null);

  assert.equal(parseArenaCommand("hello cả nhà", TEAMS), null);
});

test("parseArenaCommand bỏ số ô ngoài phạm vi", () => {
  const command = parseArenaCommand("HN 9", TEAMS);
  assert.equal(command?.side, "A");
  assert.equal(command?.tileIndex, null);
});

test("arenaWeakestTileIndex chọn ô bất lợi nhất và tránh ô đang khoá", () => {
  const tiles = createArenaTiles();
  tiles[0] = { ...tiles[0]!, tug: 40 };
  tiles[1] = { ...tiles[1]!, tug: -60 };
  tiles[2] = { ...tiles[2]!, tug: -20 };

  assert.equal(arenaWeakestTileIndex(tiles, "A", 0), 1);
  assert.equal(arenaWeakestTileIndex(tiles, "B", 0), 0);

  tiles[1] = { ...tiles[1]!, lockedUntil: 10_000 };
  assert.equal(arenaWeakestTileIndex(tiles, "A", 0), 2);
  assert.equal(arenaWeakestTileIndex(tiles, "A", 20_000), 1);
});

test("arenaApplyPower cộng dồn và chiếm ô ở ngưỡng 100", () => {
  const now = 1_000_000;
  const first = arenaApplyPower(createArenaTiles()[0]!, "A", 60, DEFAULT_ARENA_CAPTURE, now);
  assert.equal(first.applied, true);
  assert.equal(first.captured, false);
  assert.equal(first.tile.tug, 60);

  const second = arenaApplyPower(first.tile, "A", 50, DEFAULT_ARENA_CAPTURE, now);
  assert.equal(second.captured, true);
  assert.equal(second.tile.owner, "A");
  assert.equal(second.tile.tug, 100);
  assert.equal(second.tile.lockedUntil, now + 30_000);
  assert.equal(second.tile.lockReason, "capture");
  assert.equal(second.previousOwner, null);
});

test("ô đang khoá từ chối mọi lực, hết khoá có thể bị cướp lại", () => {
  const now = 2_000_000;
  const captured = arenaApplyPower(createArenaTiles()[0]!, "A", 200, DEFAULT_ARENA_CAPTURE, now).tile;
  assert.equal(captured.owner, "A");

  const blocked = arenaApplyPower(captured, "B", 50, DEFAULT_ARENA_CAPTURE, now + 1_000);
  assert.equal(blocked.applied, false);
  assert.equal(blocked.tile.owner, "A");
  assert.equal(blocked.tile.tug, 100);

  const afterLock = arenaApplyPower(captured, "B", 120, DEFAULT_ARENA_CAPTURE, now + 30_001);
  assert.equal(afterLock.applied, true);
  assert.equal(afterLock.tile.owner, "A");
  assert.equal(afterLock.tile.tug, -20);
  assert.equal(afterLock.captured, false);

  const recapture = arenaApplyPower(afterLock.tile, "B", 80, DEFAULT_ARENA_CAPTURE, now + 30_002);
  assert.equal(recapture.captured, true);
  assert.equal(recapture.tile.owner, "B");
  assert.equal(recapture.tile.tug, -100);
  assert.equal(recapture.previousOwner, "A");
});

test("đội đã giữ ô không kích hoạt chiếm lại", () => {
  const now = 3_000_000;
  const captured = arenaApplyPower(createArenaTiles()[0]!, "A", 200, DEFAULT_ARENA_CAPTURE, now).tile;
  const again = arenaApplyPower({ ...captured, lockedUntil: null }, "A", 20, DEFAULT_ARENA_CAPTURE, now);
  assert.equal(again.captured, false);
  assert.equal(again.tile.tug, 100);
});

test("arenaTileCounts đếm chủ sở hữu", () => {
  const tiles = createArenaTiles();
  tiles[0] = { ...tiles[0]!, owner: "A" };
  tiles[1] = { ...tiles[1]!, owner: "B" };
  assert.deepEqual(arenaTileCounts(tiles), { A: 1, B: 1, neutral: 3 });
});

test("hệ số giai đoạn và bù lực hoạt động đúng", () => {
  assert.equal(arenaPhaseMultiplier("clash"), 1);
  assert.equal(arenaPhaseMultiplier("golden"), 2);
  assert.equal(arenaPhaseMultiplier("endgame"), 2);
  assert.equal(arenaComebackFactor("B", 80, 20), 1.35);
  assert.equal(arenaComebackFactor("A", 80, 20), 1);
  assert.equal(arenaComebackFactor("B", 55, 45), 1);
});

// ---------------------------------------------------------------------------
// Engine tích hợp
// ---------------------------------------------------------------------------

test("engine Arena: bắt đầu tạo 5 ô trung lập", () => {
  const { engine } = setup();
  const state = engine.getState();
  assert.equal(state.tiles.length, 5);
  assert.ok(state.tiles.every((tile) => tile.owner === null && tile.tug === 0));
  assert.equal(state.teamA?.score, 0);
  assert.equal(state.phase, "kickoff");
});

test("engine Arena: quà lớn chiếm ô, khoá 30 giây rồi bị cướp lại", () => {
  const { engine, advance } = setup();
  engine.mock({ action: "gift", side: "A", tileIndex: 0, giftTier: 3, viewerName: "Ngọc Anh" });
  engine.mock({ action: "gift", side: "A", tileIndex: 0, giftTier: 3, viewerName: "Ngọc Anh" });
  let state = engine.getState();
  assert.equal(state.tiles[0]?.owner, "A");
  assert.equal(state.tiles[0]?.guard?.name, "Ngọc Anh");
  assert.ok(state.tiles[0]?.heritage);
  assert.ok((state.tiles[0]?.lockedUntil ?? 0) > state.serverTime);

  engine.mock({ action: "gift", side: "B", tileIndex: 0, giftTier: 4, viewerName: "Minh Khoa" });
  state = engine.getState();
  assert.equal(state.tiles[0]?.owner, "A");

  advance(31_000);
  engine.mock({ action: "gift", side: "B", tileIndex: 0, giftTier: 4, viewerName: "Minh Khoa" });
  state = engine.getState();
  assert.equal(state.tiles[0]?.owner, "B");
  assert.equal(state.tiles[0]?.guard?.name, "Minh Khoa");
  assert.ok(state.recentEvents.some((event) => event.kind === "capture" && event.text.includes("cướp")));
});

test("engine Arena: like dồn vào ô yếu nhất của đội", () => {
  const { engine } = setup();
  for (let i = 0; i < 4; i++) {
    engine.mock({ action: "comment", side: "A", tileIndex: 0, viewerName: "Cường Võ" });
  }
  const before = engine.getState().tiles.map((tile) => tile.tug);
  engine.mock({ action: "like", side: "A", likeCount: 10, viewerName: "Lan Phương" });
  const after = engine.getState().tiles.map((tile) => tile.tug);
  assert.ok((after[1] ?? 0) > (before[1] ?? 0));
});

test("engine Arena: phong toả chặn đối phương, phục kích phản lực", () => {
  const { engine } = setup();
  engine.useSkill("A", "lockdown", 2);
  assert.ok(engine.getState().tiles[2]?.lockedUntil);
  engine.mock({ action: "gift", side: "B", tileIndex: 2, giftTier: 4, viewerName: "Minh Khoa" });
  assert.equal(engine.getState().tiles[2]?.tug, 0);

  engine.useSkill("A", "ambush", 1);
  engine.mock({ action: "comment", side: "B", tileIndex: 1, comment: "SG 2", viewerName: "Bảo Trân" });
  assert.ok((engine.getState().tiles[1]?.tug ?? 0) > 0);
  assert.ok(engine.getState().recentEvents.some((event) => event.text.includes("Phục kích")));
});

test("engine Arena: Giờ vàng nhân đôi lực", () => {
  const { engine, advance } = setup();
  advance(430_000);
  engine.mock({ action: "gift", side: "A", tileIndex: 4, giftTier: 1, viewerName: "Thu Hà" });
  assert.equal(engine.getState().tiles[4]?.tug, 16);
});

test("engine Arena: thanh Tổng lực đầy thì kích hoạt x2", () => {
  const { engine } = setup({ rallyTarget: 100 });
  engine.mock({ action: "gift", side: "A", tileIndex: 3, giftTier: 3, viewerName: "Ngọc Anh" });
  const rally = engine.getState().teamA?.rally;
  assert.equal(rally?.used, true);
  assert.ok(rally?.activeUntil);
});

test("engine Arena: hết giờ chốt thắng theo số ô", () => {
  const { engine, advance } = setup({ durationSec: 60 });
  engine.mock({ action: "gift", side: "A", tileIndex: 0, giftTier: 3, viewerName: "Ngọc Anh" });
  advance(61_000);
  engine.tick();
  const state = engine.getState();
  assert.equal(state.status, "finished");
  assert.equal(state.winner, "A");
});

test("engine Arena: sau khi kết thúc tự mở trận mới với cặp tỉnh khác", async () => {
  let clock = 1_700_000_000_000;
  const engine = new ArenaEngine({
    persist: false,
    enableTimer: false,
    now: () => clock,
    autoNextDelayMs: () => 0,
  });
  engine.start({ durationSec: 10 });
  const firstId = engine.getState().matchId;
  clock += 11_000;
  engine.tick();
  assert.equal(engine.getState().status, "finished");
  assert.ok(engine.getState().autoNext.nextAt !== null);
  await new Promise((resolve) => setTimeout(resolve, 15));
  const state = engine.getState();
  assert.equal(state.status, "running");
  assert.notEqual(state.matchId, firstId);
  assert.notEqual(state.teamA?.provinceId, state.teamB?.provinceId);
});
