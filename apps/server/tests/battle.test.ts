import test from "node:test";
import assert from "node:assert/strict";
import { BattleEngine, computeLeader, matchKeywordSide } from "../src/services/battleEngine.js";
import { makeBattleConfig } from "../src/services/battleDefaults.js";
import type { GiftMapping, LivestreamEvent, BattleConfig, LikeTeamPolicy } from "@vlg/shared";

let eventCounter = 0;
const makeEvent = (partial: Partial<LivestreamEvent>): LivestreamEvent => ({
  id: partial.id ?? `evt-${++eventCounter}`,
  provider: "demo",
  type: partial.type ?? "comment",
  viewerId: partial.viewerId ?? "viewer-1",
  viewerName: partial.viewerName ?? "Khán giả",
  comment: partial.comment,
  giftId: partial.giftId,
  giftName: partial.giftName,
  giftCount: partial.giftCount,
  likeCount: partial.likeCount,
  ts: partial.ts ?? Date.now(),
});

const makeGiftMapping = (points: number): GiftMapping => ({
  id: "demo:lion",
  provider: "demo",
  giftId: "lion",
  giftName: "Sư tử",
  image: null,
  points,
  target: "both",
  actionType: "battle_points",
  drillActionId: null,
  enabled: true,
});

interface Harness {
  engine: BattleEngine;
  config: BattleConfig;
  advance: (ms: number) => void;
}

const setup = (overrides: Partial<BattleConfig> = {}, policy: LikeTeamPolicy = "last-team"): Harness => {
  let clock = 1_700_000_000_000;
  const engine = new BattleEngine({
    persist: false,
    enableTimer: false,
    now: () => clock,
    giftTeamPolicy: () => policy,
  });
  const config = makeBattleConfig("ha-noi", "ho-chi-minh", { durationSec: 600, targetScore: null, ...overrides });
  engine.start(config);
  return { engine, config, advance: (ms) => { clock += ms; } };
};

test("computeLeader trả về đúng trạng thái dẫn đầu", () => {
  assert.equal(computeLeader(10, 5), "A");
  assert.equal(computeLeader(5, 10), "B");
  assert.equal(computeLeader(7, 7), "tie");
});

test("matchKeywordSide khớp tên đầy đủ, có dấu, và token 2 ký tự", () => {
  const config = makeBattleConfig("ha-noi", "ho-chi-minh");
  assert.equal(matchKeywordSide("HN cố lên!", config)?.side, "A");
  assert.equal(matchKeywordSide("Hà Nội muôn năm", config)?.side, "A");
  assert.equal(matchKeywordSide("hcm dẫn đầu", config)?.side, "B");
  assert.equal(matchKeywordSide("Sài Gòn vô địch", config)?.side, "B");
  assert.equal(matchKeywordSide("xin chào cả nhà", config), null);
  // "HNA" không được khớp nhầm với HN
  assert.equal(matchKeywordSide("HNA", config), null);
});

test("bình luận, lượt thích, quà tặng cập nhật điểm và đổi spotlight khi đổi người dẫn đầu", () => {
  const { engine } = setup();
  const first = engine.ingest(makeEvent({ viewerId: "v1", comment: "HN cố lên" }));
  assert.equal(first.accepted, true);
  assert.equal(first.side, "A");
  assert.equal(engine.getState().teamA?.score, 3);

  engine.ingest(makeEvent({ viewerId: "v1", type: "like", likeCount: 2 }));
  assert.equal(engine.getState().teamA?.score, 5);
  assert.equal(engine.getState().teamA?.likes, 2);

  engine.ingest(makeEvent({ viewerId: "v2", comment: "HCM dẫn đầu" }));
  // A vẫn dẫn 5-3 sau bình luận của B.
  assert.equal(engine.getState().leader, "A");

  const gift = engine.ingest(makeEvent({ viewerId: "v2", type: "gift", giftId: "lion", giftName: "Sư tử", giftCount: 1 }), makeGiftMapping(100));
  assert.equal(gift.leaderChanged, true);
  const state = engine.getState();
  assert.equal(state.leader, "B");
  assert.equal(state.spotlight?.provinceId, "ho-chi-minh");
  assert.equal(state.spotlight?.reason, "leader");
  assert.equal(state.teamB?.score, 103);
  assert.equal(state.teamB?.giftValue, 100);
});

test("chống trùng lặp event id", () => {
  const { engine } = setup();
  const event = makeEvent({ id: "same-id", viewerId: "v1", comment: "HN" });
  assert.equal(engine.ingest(event).accepted, true);
  assert.equal(engine.ingest(event).accepted, false);
  assert.equal(engine.ingest(event).reason, "duplicate");
  assert.equal(engine.getState().teamA?.score, 3);
});

test("giới hạn lượt thích mỗi người mỗi giây", () => {
  const { engine } = setup();
  engine.ingest(makeEvent({ viewerId: "v1", comment: "HN" }));
  const first = engine.ingest(makeEvent({ viewerId: "v1", type: "like", likeCount: 100 }));
  assert.equal(first.accepted, true);
  // Tối đa 5 tim/giây -> chỉ 5 tim được tính cho đội A.
  assert.equal(engine.getState().teamA?.score, 8);
  assert.equal(engine.getState().teamA?.likes, 5);
  const second = engine.ingest(makeEvent({ viewerId: "v1", type: "like", likeCount: 5 }));
  assert.equal(second.accepted, false);
  assert.equal(second.reason, "rate-limited");
});

test("chính sách auto chia đôi khi khán giả chưa chọn đội", () => {
  const { engine } = setup({}, "auto");
  const result = engine.ingest(makeEvent({ viewerId: "newbie", type: "like", likeCount: 4 }));
  assert.equal(result.accepted, true);
  assert.equal(engine.getState().teamA?.score, 2);
  assert.equal(engine.getState().teamB?.score, 2);
});

test("chặn spam bình luận trùng nội dung", () => {
  const { engine } = setup();
  assert.equal(engine.ingest(makeEvent({ viewerId: "v1", comment: "HN" })).accepted, true);
  const second = engine.ingest(makeEvent({ viewerId: "v1", comment: "HN" }));
  assert.equal(second.accepted, false);
  assert.equal(second.reason, "spam");
});

test("không nhận sự kiện khi trận chưa chạy", () => {
  const engine = new BattleEngine({ persist: false, enableTimer: false });
  const result = engine.ingest(makeEvent({ comment: "HN" }));
  assert.equal(result.accepted, false);
  assert.equal(result.reason, "not-running");
});

test("chính sách chia đôi quà tặng", () => {
  const { engine } = setup({}, "split");
  engine.ingest(makeEvent({ viewerId: "v9", type: "gift", giftId: "lion", giftName: "Sư tử" }), makeGiftMapping(10));
  const state = engine.getState();
  assert.equal(state.teamA?.score, 5);
  assert.equal(state.teamB?.score, 5);
});

test("chỉnh điểm thủ công và kết thúc trận", () => {
  const { engine } = setup();
  engine.adjustScore("B", 40);
  assert.equal(engine.getState().leader, "B");
  engine.adjustScore("A", 100);
  assert.equal(engine.getState().leader, "A");
  const ended = engine.end("manual");
  assert.equal(ended.status, "finished");
  assert.equal(ended.winner, "A");
  assert.throws(() => engine.pause(), /không ở trạng thái/);
});

test("không cho bắt đầu khi đang có trận chạy", () => {
  const { engine, config } = setup();
  assert.throws(() => engine.start(config), /Đang có trận đấu chạy/);
});
