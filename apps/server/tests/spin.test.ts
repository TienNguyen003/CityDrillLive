import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SPIN_SETTINGS, DEFAULT_SPIN_TOP_TYPES } from "@vlg/shared";
import { GameConfig, normalizeKey } from "../src/services/spin/config.js";
import { resolveContact } from "../src/services/spin/combat.js";
import { RoundManager } from "../src/services/spin/rounds.js";
import { TopInstance } from "../src/services/spin/tops.js";

const makeTop = (id: string): TopInstance =>
  new TopInstance({
    id,
    username: id,
    displayName: id,
    typeKey: "crimson_fang",
    typeName: "Nanh Đỏ",
    family: "attack",
    design: { shape: "fang", primary: "#fff", secondary: "#000", accent: "#fff", glow: "#ff2e4d" },
    statsCfg: {
      hp: 100,
      attack: 12,
      defense: 6,
      speed: 1,
      spin_power: 1,
      stamina: 1,
      weight: 1,
      crit_rate: 0.2,
    },
    buffsDefs: {},
    joinedAt: 0,
  });

test("normalizeKey bỏ dấu tiếng Việt và chuẩn hoá dấu câu", () => {
  assert.equal(normalizeKey("Hoa Hồng"), "hoa hong");
  assert.equal(normalizeKey("Lucky-Cat"), "lucky cat");
  assert.equal(normalizeKey("  Đá Quý_01 "), "da quy 01");
});

test("GameConfig khớp quà theo tên không dấu và trả về public view", () => {
  const cfg = new GameConfig({
    tops: DEFAULT_SPIN_TOP_TYPES,
    buffs: [],
    gifts: [
      { gift_key: "rose", gift_name: "Rose", tier: "small", coins: 1, action: "summon_top", payload: {} },
    ],
    settings: DEFAULT_SPIN_SETTINGS,
  });
  assert.equal(cfg.findGift("Rose")?.gift_key, "rose");
  assert.equal(cfg.findGift("rose")?.gift_key, "rose");
  assert.equal(cfg.findGift("Không tồn tại"), undefined);
  assert.equal(cfg.publicView().tops.length, DEFAULT_SPIN_TOP_TYPES.length);
});

test("RoundManager đếm thời gian còn lại theo pha", () => {
  const round = new RoundManager({ battle_max_seconds: 10 }, 0);
  round.setPhase("battle", 0);
  assert.equal(round.inBattle(), true);
  assert.equal(round.timeLeft(4), 6);
  assert.equal(round.timeLeft(99), 0);
});

test("resolveContact gây sát thương hai chiều và giảm HP", () => {
  const a = makeTop("a");
  const b = makeTop("b");
  const events = resolveContact(a, b, 900, () => 0.5);
  assert.equal(events.length, 2);
  assert.ok(a.hp < a.maxHp);
  assert.ok(b.hp < b.maxHp);
  assert.ok(events.every((e) => e.damage >= 0));
});

test("TopInstance nâng cấp tăng cấp và HP tối đa", () => {
  const top = makeTop("x");
  const before = top.maxHp;
  const gained = top.upgrade(2);
  assert.equal(top.level, 3);
  assert.ok(top.maxHp > before);
  assert.ok(gained > 0);
});
