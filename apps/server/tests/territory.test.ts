import test from "node:test";
import assert from "node:assert/strict";
import { SOCKET_EVENTS } from "@vlg/shared";
import type {
  LivestreamEvent,
  TerritoryFrame,
  TerritoryRoundSummary,
  TerritorySnapshot,
} from "@vlg/shared";
import { assignTeamColors, TERRITORY_DEFAULT_CONFIG } from "@vlg/territory-data";
import { colorDistance, TerritoryEngine } from "../src/services/territoryEngine.js";
import type { TerritoryViewerStore, TerritoryViewerStoreEntry } from "../src/services/territoryEngine.js";

interface Harness {
  engine: TerritoryEngine;
  frames: TerritoryFrame[];
  states: TerritorySnapshot[];
  rounds: TerritoryRoundSummary[];
  advance: (ticks?: number) => void;
}

const setup = (
  options: Parameters<TerritoryEngine["start"]>[0] = {},
  viewerStore?: TerritoryViewerStore,
): Harness => {
  let clock = 1_700_000_000_000;
  const frames: TerritoryFrame[] = [];
  const states: TerritorySnapshot[] = [];
  const rounds: TerritoryRoundSummary[] = [];
  const engine = new TerritoryEngine({
    enableTimer: false,
    now: () => clock,
    viewerStore,
    emit: (name, payload) => {
      if (name === SOCKET_EVENTS.territoryFrame) frames.push(payload as TerritoryFrame);
      if (name === SOCKET_EVENTS.territoryState) states.push(payload as TerritorySnapshot);
      if (name === SOCKET_EVENTS.territoryRound) rounds.push(payload as TerritoryRoundSummary);
    },
  });
  engine.start({ edition: "provinces", teamIds: ["ha-noi", "ho-chi-minh"], ...options });
  const advance = (ticks = 1) => {
    for (let i = 0; i < ticks; i++) {
      clock += 50;
      engine.tick(50);
    }
  };
  return { engine, frames, states, rounds, advance };
};

test("bắt đầu trận tạo đúng số đội và sân sạch khi tắt vùng nhà", () => {
  const { engine } = setup({
    config: { ...TERRITORY_DEFAULT_CONFIG, homeZonePct: 0, startBallsPerTeam: 0 },
  });
  const state = engine.getState();
  assert.equal(state.status, "running");
  assert.equal(state.teams.length, 2);
  assert.equal(state.totals.paintedPct, 0);
  assert.ok(state.teams.every((t) => t.pct === 0 && t.cells === 0));
});

test("mỗi đội có vùng nhà khi bắt đầu ván và có trọng tâm nhãn", () => {
  const { engine } = setup();
  const state = engine.getState();
  assert.ok(state.teams.every((t) => t.pct > 2), "mỗi đội phải có vùng nhà");
  assert.ok(state.teams.every((t) => t.labelX !== null && t.labelY !== null));
  assert.ok(state.teams.every((t) => (t.labelX ?? -1) >= 0 && (t.labelX ?? 2) <= 1));
});

test("like thả bóng nhỏ và bóng tô màu khi tick", () => {
  const { engine, advance } = setup();
  const result = engine.mock({ action: "like", teamId: "ha-noi", likeCount: 10 });
  assert.equal(result.ok, true);
  advance(10);
  const state = engine.getState();
  const hn = state.teams.find((t) => t.id === "ha-noi")!;
  assert.ok(hn.cells > 0, "Hà Nội phải tô được ô nào đó");
  assert.ok(hn.pct > 0);
  const total = state.teams.reduce((n, t) => n + t.pct, 0);
  assert.ok(total > 0 && total <= 100.01);
});

test("không vượt quá số bóng tối đa trên sân", () => {
  const { engine, frames, advance } = setup({ config: { ...TERRITORY_DEFAULT_CONFIG, maxBalls: 5 } });
  for (let i = 0; i < 20; i++) {
    engine.mock({ action: "like", teamId: i % 2 === 0 ? "ha-noi" : "ho-chi-minh", likeCount: 10, viewerId: `v${i}` });
  }
  advance(1);
  const last = frames[frames.length - 1]!;
  assert.ok(last.balls.length <= 5, `có ${last.balls.length} bóng, tối đa là 5`);
});

test("comment khớp mã/tên đội có dấu và không dấu", () => {
  const { engine } = setup();
  assert.equal(engine.matchTeamByComment("HN cố lên"), 0);
  assert.equal(engine.matchTeamByComment("Hà Nội muôn năm"), 0);
  assert.equal(engine.matchTeamByComment("ha noi vo dich"), 0);
  assert.equal(engine.matchTeamByComment("HCM dẫn đầu"), 1);
  assert.equal(engine.matchTeamByComment("Sài Gòn vô địch"), 1);
  assert.equal(engine.matchTeamByComment("xin chào cả nhà"), null);
});

test("giới hạn đổi đội mỗi trận theo cấu hình", () => {
  const { engine } = setup();
  const first = engine.mock({ action: "comment", viewerId: "v1", viewerName: "An", comment: "HN" });
  assert.equal(first.teamId, "ha-noi");
  const second = engine.mock({ action: "comment", viewerId: "v1", viewerName: "An", comment: "HCM" });
  assert.equal(second.teamId, "ho-chi-minh");
  // Đã dùng hết 1 lượt đổi -> comment thứ ba không đổi được nữa.
  const third = engine.mock({ action: "comment", viewerId: "v1", viewerName: "An", comment: "HN" });
  assert.equal(third.teamId, "ho-chi-minh");
});

test("quà bậc lớn ném bom, tô vùng rộng và phát hiệu ứng", () => {
  const { engine, frames, advance } = setup();
  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerId: "g1", viewerName: "Đại gia" });
  advance(1);
  const last = frames[frames.length - 1]!;
  assert.ok(last.fx.some((f) => f.kind === "bomb"));
  const hn = engine.getState().teams.find((t) => t.id === "ha-noi")!;
  assert.ok(hn.cells > 100, `bom phải tô vùng rộng, hiện ${hn.cells} ô`);
});

test("quà đặc biệt xoá lãnh thổ đưa sân về 0%", () => {
  const { engine, advance } = setup();
  engine.mock({ action: "like", teamId: "ha-noi", likeCount: 10 });
  advance(6);
  assert.ok(engine.getState().totals.paintedPct > 0);
  engine.mock({ action: "gift", teamId: "ha-noi", giftName: "Ngân hà", viewerId: "g2", viewerName: "Khổng lồ" });
  assert.equal(engine.getState().totals.paintedPct, 0);
});

test("đội yếu nhận bóng to hơn theo hệ số bù", () => {
  const { engine, frames, advance } = setup({
    config: { ...TERRITORY_DEFAULT_CONFIG, startBallsPerTeam: 0, homeZonePct: 0 },
  });
  engine.mock({ action: "like", teamId: "ha-noi", likeCount: 10, viewerId: "v1" });
  advance(1);
  const ball = frames[frames.length - 1]!.balls[0]!;
  const expected =
    Math.round(
      TERRITORY_DEFAULT_CONFIG.ballKinds.small.radius *
        TERRITORY_DEFAULT_CONFIG.buff.weakTeamBallScale *
        10,
    ) / 10;
  assert.equal(ball[4], expected);
});

test("mỗi ván bắt đầu với bóng khởi động sẵn cho từng đội", () => {
  const { engine, frames, advance } = setup();
  advance(1);
  const last = frames[frames.length - 1]!;
  assert.equal(last.balls.length, 2 * TERRITORY_DEFAULT_CONFIG.startBallsPerTeam);
  // Bóng khởi động không gắn với viewer nào - bảng xếp hạng viewer vẫn trống.
  assert.equal(engine.getState().topViewers.length, 0);
});

test("mask hình chữ S giảm số ô hoạt động nhưng vẫn chơi được", () => {
  const { engine } = setup({ config: { ...TERRITORY_DEFAULT_CONFIG, arenaShape: "vietnam" } });
  const config = engine.getState().config!;
  assert.equal(config.arenaShape, "vietnam");
  // activeCells không lộ trực tiếp; bắn bom và kiểm tra % vẫn hợp lệ.
  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerId: "x", viewerName: "X" });
  const pct = engine.getState().teams.reduce((n, t) => n + t.pct, 0);
  assert.ok(pct > 0 && pct < 100);
});

test("bảng màu gán theo khoảng cách hue, không trùng màu", () => {
  const colors12 = assignTeamColors(12);
  assert.equal(new Set(colors12).size, 12);
  const colors2 = assignTeamColors(2);
  assert.equal(new Set(colors2).size, 2);
  assert.ok(colorDistance(colors2[0]!, colors2[1]!) > 150, "hai đội phải nhận hai màu cách xa nhau");
});

test("frame gửi nhãn viewer gắn với bóng", () => {
  const { engine, frames, advance } = setup();
  engine.mock({ action: "like", teamId: "ha-noi", likeCount: 10, viewerId: "lbl1", viewerName: "Người Chơi" });
  advance(1);
  const labels = frames[frames.length - 1]!.ballLabels;
  assert.ok(labels.some((l) => l[1] === "Người Chơi"));
});

test("nhãn tên viewer xuất hiện tại điểm tác động", () => {
  const { engine, frames, advance } = setup();
  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerName: "Bom Thủ", viewerId: "b1" });
  advance(1);
  const labels = frames[frames.length - 1]!.labels;
  assert.ok(labels.some((l) => l.name === "Bom Thủ" && l.kind === "bomb"), "phải có nhãn tên cho vụ nổ");
});

test("bảng xếp hạng viewer tổng hợp và theo đội", () => {
  const { engine, advance } = setup();
  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerName: "To Lớn", viewerId: "v9" });
  advance(2);
  const state = engine.getState();
  assert.equal(state.topViewers[0]?.name, "To Lớn");
  assert.equal(state.topViewers[0]?.teamCode, "HN");
  assert.ok((state.topViewers[0]?.cells ?? 0) > 0);
  const hn = state.teams.find((t) => t.id === "ha-noi")!;
  assert.equal(hn.topSupporters[0]?.name, "To Lớn");
});

test("avatar viewer được truyền vào bảng xếp hạng", () => {
  const { engine } = setup();
  engine.mock({
    action: "gift",
    teamId: "ha-noi",
    giftTier: 3,
    viewerName: "Có Ảnh",
    viewerId: "av1",
    avatar: "https://example.com/a.png",
  });
  assert.equal(engine.getState().topViewers[0]?.avatar, "https://example.com/a.png");
});

test("sự kiện livestream thật được quy đổi thành hành động Territory", () => {
  const { engine, frames, advance } = setup();
  let n = 0;
  const event = (partial: Partial<LivestreamEvent>): LivestreamEvent => ({
    id: `live-${++n}`,
    provider: "bridge",
    type: "comment",
    viewerId: "u1",
    viewerName: "Live User",
    ts: Date.now(),
    ...partial,
  });

  const comment = engine.ingestLive(event({ type: "comment", comment: "HN cố lên" }));
  assert.equal(comment?.teamId, "ha-noi");

  // 120 kim cương -> bậc 3 (bom).
  engine.ingestLive(event({ type: "gift", giftName: "Hoa hồng", giftCount: 1, diamondCount: 120 }));
  advance(1);
  assert.ok(frames[frames.length - 1]!.fx.some((f) => f.kind === "bomb"), "120 kim cương phải là bom");

  // 1 kim cương -> bậc 1 (bóng nhỏ), không có bom.
  const before = frames.length;
  engine.ingestLive(event({ type: "gift", giftName: "Hoa hồng", giftCount: 1, diamondCount: 1 }));
  advance(1);
  const after = frames.slice(before);
  assert.ok(after.every((f) => !f.fx.some((x) => x.kind === "bomb")));
});

test("danh hiệu viewer được nạp từ kho lưu trữ và ghi lại khi kết thúc ván", () => {
  const saved: TerritoryViewerStoreEntry[] = [];
  const store: TerritoryViewerStore = {
    load: (viewerId) => (viewerId === "veteran" ? { totalCells: 6000 } : null),
    addMany: (entries) => {
      saved.push(...entries);
    },
  };
  const { engine, advance } = setup({ config: fastWinConfig }, store);

  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerId: "veteran", viewerName: "Kỳ Cựu" });
  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerId: "newbie", viewerName: "Tân Binh" });
  const title = engine.getState().topViewers.find((v) => v.name === "Kỳ Cựu")?.title;
  assert.equal(title, "Thống soái");

  advance(21);
  assert.equal(engine.getState().status, "finished");
  assert.ok(saved.some((e) => e.viewerId === "veteran" && e.cells > 0), "phải ghi đóng góp của veteran");
  assert.ok(saved.some((e) => e.viewerId === "newbie"));
});

const fastWinConfig = {
  ...TERRITORY_DEFAULT_CONFIG,
  startBallsPerTeam: 0,
  homeZonePct: 0,
  win: { thresholdPct: 1, holdSec: 1, autoNextRoundSec: 2 },
};

test("đạt 51% (ngưỡng cấu hình) và giữ đủ thời gian thì thắng ván", () => {
  const { engine, rounds, advance } = setup({ config: fastWinConfig });
  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerId: "a", viewerName: "A" });
  advance(1);
  const holding = engine.getState();
  assert.equal(holding.holdTeamId, "ha-noi");
  assert.ok(holding.holdRemainingMs > 0 && holding.holdRemainingMs <= 1000, `còn ${holding.holdRemainingMs}ms`);

  advance(20);
  const finished = engine.getState();
  assert.equal(finished.status, "finished");
  assert.equal(finished.winnerTeamId, "ha-noi");
  assert.equal(rounds.length, 1);
  assert.equal(rounds[0]!.winnerCode, "HN");
  assert.equal(finished.teams.find((t) => t.id === "ha-noi")!.roundWins, 1);
});

test("mất ngưỡng thì đếm ngược đặt lại và đội khác có thể giữ ngưỡng", () => {
  const config = {
    ...TERRITORY_DEFAULT_CONFIG,
    startBallsPerTeam: 0,
    homeZonePct: 0,
    win: { thresholdPct: 5, holdSec: 5, autoNextRoundSec: 10 },
  };
  const { engine, advance } = setup({ config });
  for (let i = 0; i < 3; i++) {
    engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerId: "a", viewerName: "A" });
  }
  advance(1);
  assert.equal(engine.getState().holdTeamId, "ha-noi");

  for (let i = 0; i < 6; i++) {
    engine.mock({ action: "gift", teamId: "ho-chi-minh", giftTier: 3, viewerId: "b", viewerName: "B" });
  }
  advance(1);
  const state = engine.getState();
  assert.equal(state.holdTeamId, "ho-chi-minh");
  assert.equal(state.status, "running");
});

test("tạm dừng không ăn vào thời gian đếm ngược", () => {
  const config = {
    ...TERRITORY_DEFAULT_CONFIG,
    startBallsPerTeam: 0,
    homeZonePct: 0,
    win: { thresholdPct: 1, holdSec: 10, autoNextRoundSec: 10 },
  };
  const { engine, advance } = setup({ config });
  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerId: "a", viewerName: "A" });
  advance(1);
  engine.pause();
  advance(100); // 5 giây đồng hồ trôi qua khi tạm dừng
  engine.resume();
  const remaining = engine.getState().holdRemainingMs;
  assert.ok(remaining > 9000, `đếm ngược phải còn gần 10 giây, hiện ${remaining}ms`);
});

test("tự chuyển ván sau 10 giây và giữ số ván thắng", () => {
  const { engine, advance } = setup({ config: { ...fastWinConfig, win: { thresholdPct: 1, holdSec: 1, autoNextRoundSec: 2 } } });
  engine.mock({ action: "gift", teamId: "ha-noi", giftTier: 3, viewerId: "a", viewerName: "A" });
  advance(21);
  assert.equal(engine.getState().status, "finished");
  advance(40); // 2 giây chờ
  const next = engine.getState();
  assert.equal(next.status, "running");
  assert.equal(next.roundNo, 2);
  assert.equal(next.totals.paintedPct, 0);
  assert.equal(next.teams.find((t) => t.id === "ha-noi")!.roundWins, 1);
});
