import test from "node:test";
import assert from "node:assert/strict";
import { DrillEngine, drillStats, upgradeCost } from "../src/services/drillEngine.js";
import { DRILL_ACTIONS, EMPTY_UPGRADES } from "@vlg/shared";

const makeEngine = () => {
  let clock = 1_700_000_000_000;
  let seed = 42;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const engine = new DrillEngine({
    persist: false,
    now: () => clock,
    random,
    actionsEnabled: Object.fromEntries(DRILL_ACTIONS.map((a) => [a.id, true])),
  });
  return { engine, advanceClock: (ms: number) => { clock += ms; } };
};

test("drillStats tăng theo cấp nâng cấp", () => {
  const base = drillStats(EMPTY_UPGRADES);
  const upgraded = drillStats({ ...EMPTY_UPGRADES, drill: 3, fuel: 2, storage: 1, durability: 1, health: 2, cargo: 2 });
  assert.ok(upgraded.drillPower > base.drillPower);
  assert.ok(upgraded.maxFuel > base.maxFuel);
  assert.ok(upgraded.maxStorage > base.maxStorage);
  assert.ok(upgraded.maxHealth > base.maxHealth);
  assert.ok(upgraded.ascendSpeed > base.ascendSpeed);
  assert.ok(upgradeCost("drill", 3) > upgradeCost("drill", 0));
});

test("trạng thái khởi tạo ở căn cứ", () => {
  const { engine } = makeEngine();
  const state = engine.getState();
  assert.equal(state.status, "at-base");
  assert.equal(state.machine.depth, 0);
  assert.equal(state.money, 120);
  assert.equal(state.layerIndex, 0);
});

test("khoan làm tăng độ sâu, tiêu hao nhiên liệu và thu quặng", () => {
  const { engine } = makeEngine();
  engine.start();
  engine.advance(1);
  assert.ok(engine.getState().machine.depth > 0);
  engine.advance(4);
  const state = engine.getState();
  assert.ok(state.machine.depth > 5);
  assert.ok(state.machine.fuel < state.machine.maxFuel);
  assert.ok(state.machine.storage > 0);
  assert.ok(state.machine.durability < state.machine.maxDurability);
});

test("tạm dừng đóng băng mô phỏng", () => {
  const { engine } = makeEngine();
  engine.start();
  engine.advance(1);
  engine.pause();
  const depth = engine.getState().machine.depth;
  engine.advance(5);
  assert.equal(engine.getState().machine.depth, depth);
});

test("hành động tiếp nhiên liệu có hiệu lực và hồi chiêu", () => {
  const { engine } = makeEngine();
  engine.start();
  engine.advance(5);
  const before = engine.getState().machine.fuel;
  const result = engine.triggerAction("fuel_delivery", "viewer");
  assert.equal(result.ok, true);
  assert.ok(engine.getState().machine.fuel > before);
  const again = engine.triggerAction("fuel_delivery", "viewer");
  assert.equal(again.ok, false);
  assert.match(again.message, /hồi chiêu/);
});

test("có thể tắt từng hành động", () => {
  const { engine } = makeEngine();
  engine.setActionEnabled("lava", false);
  const result = engine.triggerAction("lava", "viewer");
  assert.equal(result.ok, false);
  assert.match(result.message, /đang bị tắt/);
  // admin có thể ép chạy để kiểm thử
  assert.equal(engine.adminTrigger("lava").ok, true);
});

test("nâng cấp thiết bị khi ở căn cứ", () => {
  const { engine } = makeEngine();
  engine.adminAddMoney(2000);
  const moneyBefore = engine.getState().money;
  engine.buyUpgrade("drill");
  const state = engine.getState();
  assert.equal(state.upgrades.drill, 1);
  assert.ok(state.machine.drillPower > 1.6);
  assert.ok(state.money < moneyBefore);
});

test("không nâng cấp khi đang khoan", () => {
  const { engine } = makeEngine();
  engine.adminAddMoney(2000);
  engine.start();
  engine.advance(1);
  assert.throws(() => engine.buyUpgrade("fuel"), /căn cứ/);
});

test("nâng lên: quay về căn cứ, đưa quặng vào kho và bán được", () => {
  const { engine } = makeEngine();
  engine.start();
  engine.advance(4);
  assert.ok(engine.getState().machine.storage > 0);
  engine.ascend();
  engine.advance(30);
  const state = engine.getState();
  assert.equal(state.status, "at-base");
  assert.equal(state.machine.depth, 0);
  assert.ok(Object.keys(state.resources).length > 0);
  const moneyBefore = state.money;
  engine.sellAll();
  assert.ok(engine.getState().money > moneyBefore);
});

test("hiểm hoạ dung nham tạo hiệu ứng đang chạy", () => {
  const { engine } = makeEngine();
  engine.start();
  engine.advance(2);
  engine.triggerAction("lava", "viewer");
  const state = engine.getState();
  assert.ok(state.effects.some((e) => e.kind === "lava"));
});

test("đặt độ sâu chuyển đúng tầng địa chất", () => {
  const { engine } = makeEngine();
  engine.adminSetDepth(500);
  const state = engine.getState();
  assert.equal(state.machine.depth, 500);
  assert.equal(state.layerIndex, 5);
  assert.equal(state.layerName, "Mạch sắt");
});

test("mở trùm khi tới độ sâu quy định", () => {
  const { engine } = makeEngine();
  engine.adminSetDepth(680);
  engine.start();
  engine.advance(0.5);
  assert.ok(engine.getState().boss);
});
