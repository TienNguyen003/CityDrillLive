import {
  clamp,
  DRILL_ACTION_BY_ID,
  DRILL_ACTIONS,
  DRILL_LAYERS,
  DRILL_MAX_DEPTH,
  DRILL_UPGRADES,
  DEFAULT_MACHINE,
  EMPTY_UPGRADES,
  layerAtDepth,
  randomId,
  RESOURCE_BY_ID,
  RESOURCE_CATALOG,
  round1,
  SOCKET_EVENTS,
} from "@vlg/shared";
import type {
  DrillBossState,
  DrillEffect,
  DrillLogEntry,
  DrillSnapshot,
  DrillStatus,
  DrillUpgradeId,
  DrillUpgradesState,
  DrillLayerDef,
} from "@vlg/shared";
import { one, all, run, parseJson, toJson, transaction } from "../db/index.js";
import { getSetting, setSetting, SETTING_KEYS } from "./settings.js";
import { gameEvents } from "../lib/events.js";

// ---------------------------------------------------------------------------
// Thống kê suy ra từ cấp nâng cấp
// ---------------------------------------------------------------------------

export interface DrillStats {
  drillPower: number;
  maxFuel: number;
  maxStorage: number;
  maxDurability: number;
  maxHealth: number;
  ascendSpeed: number;
}

export const drillStats = (u: DrillUpgradesState): DrillStats => ({
  drillPower: round1(DEFAULT_MACHINE.baseDrillPower * (1 + 0.18 * u.drill)),
  maxFuel: DEFAULT_MACHINE.baseFuel + 20 * u.fuel,
  maxStorage: DEFAULT_MACHINE.baseStorage + 25 * u.storage,
  maxDurability: DEFAULT_MACHINE.baseDurability + 25 * u.durability,
  maxHealth: 100 + 15 * u.health,
  ascendSpeed: DEFAULT_MACHINE.ascendSpeed * (1 + 0.15 * u.cargo),
});

export const upgradeCost = (id: DrillUpgradeId, level: number): number => {
  const def = DRILL_UPGRADES.find((u) => u.id === id);
  if (!def) return Infinity;
  return Math.round(def.baseCost * Math.pow(def.costScale, level));
};

interface DrillRuntime {
  sessionId: string;
  status: DrillStatus;
  depth: number;
  maxDepthReached: number;
  fuel: number;
  durability: number;
  health: number;
  cargo: Record<string, number>;
  resources: Record<string, number>;
  money: number;
  upgrades: DrillUpgradesState;
  discovered: Set<string>;
  cooldowns: Record<string, number>;
  effects: DrillEffect[];
  log: DrillLogEntry[];
  boss: DrillBossState | null;
  startedAt: number | null;
  tick: number;
  progress: number;
  lastSavedAt: number;
  actionsEnabled: Record<string, boolean>;
  storageWarning: boolean;
  noFuelWarning: boolean;
  bossSpawned: Set<number>;
}

export interface DrillEngineOptions {
  persist?: boolean;
  emit?: (name: string, payload: unknown) => void;
  now?: () => number;
  random?: () => number;
  actionsEnabled?: Record<string, boolean>;
}

const sumUnits = (bag: Record<string, number>): number =>
  Object.values(bag).reduce((total, n) => total + n, 0);

const bagValue = (bag: Record<string, number>): number =>
  Object.entries(bag).reduce((total, [id, n]) => total + (RESOURCE_BY_ID[id]?.value ?? 0) * n, 0);

const addToBag = (bag: Record<string, number>, id: string, amount: number): void => {
  bag[id] = (bag[id] ?? 0) + amount;
};

const removeFromBag = (bag: Record<string, number>, id: string, amount: number): void => {
  const next = (bag[id] ?? 0) - amount;
  if (next <= 0) delete bag[id];
  else bag[id] = next;
};

const logEntry = (rt: DrillRuntime, kind: DrillLogEntry["kind"], text: string): DrillLogEntry => {
  const entry: DrillLogEntry = { id: randomId("dlog"), ts: Date.now(), kind, text };
  rt.log.unshift(entry);
  if (rt.log.length > 40) rt.log.length = 40;
  return entry;
};

const weightedPick = <T extends { weight: number }>(items: T[], random: () => number): T | null => {
  const total = items.reduce((s, i) => s + Math.max(0, i.weight), 0);
  if (total <= 0) return null;
  let roll = random() * total;
  for (const item of items) {
    roll -= Math.max(0, item.weight);
    if (roll <= 0) return item;
  }
  return items[items.length - 1] ?? null;
};

const BOSS_NAMES: Record<number, string> = {
  680: "Kỳ nhông tinh thể",
  850: "Cổ ngải thạch",
  950: "Lõi vệ thần",
};

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

export class DrillEngine {
  private rt: DrillRuntime | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private tickCount = 0;
  private readonly persist: boolean;
  private readonly emit: (name: string, payload: unknown) => void;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly presetActions?: Record<string, boolean>;

  constructor(options: DrillEngineOptions = {}) {
    this.persist = options.persist ?? false;
    this.emit = options.emit ?? (() => undefined);
    this.now = options.now ?? (() => Date.now());
    this.random = options.random ?? Math.random;
    this.presetActions = options.actionsEnabled;
  }

  // ---- vòng đời ----

  startLoop(): void {
    if (this.timer) return;
    this.ensure();
    this.timer = setInterval(() => {
      this.advance(0.1);
      this.tickCount++;
      if (this.tickCount % 2 === 0) this.broadcast();
      if (this.tickCount % 30 === 0) this.save(false);
    }, 100);
    if (typeof this.timer === "object" && "unref" in this.timer) this.timer.unref();
  }

  stopLoop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  ensure(): DrillRuntime {
    if (this.rt) return this.rt;
    this.rt = this.persist ? this.loadFromDb() : this.createRuntime(randomId("drl"), true);
    return this.rt;
  }

  private createRuntime(sessionId: string, fresh: boolean): DrillRuntime {
    const upgrades: DrillUpgradesState = { ...EMPTY_UPGRADES };
    const stats = drillStats(upgrades);
    return {
      sessionId,
      status: "at-base",
      depth: 0,
      maxDepthReached: 0,
      fuel: stats.maxFuel,
      durability: stats.maxDurability,
      health: stats.maxHealth,
      cargo: {},
      resources: {},
      money: fresh ? 120 : 0,
      upgrades,
      discovered: new Set(),
      cooldowns: {},
      effects: [],
      log: [],
      boss: null,
      startedAt: null,
      tick: 0,
      progress: 0,
      lastSavedAt: 0,
      actionsEnabled:
        this.presetActions ??
        (this.persist
          ? getSetting<Record<string, boolean>>(
              SETTING_KEYS.drillActionsEnabled,
              Object.fromEntries(DRILL_ACTIONS.map((a) => [a.id, a.enabled])),
            )
          : Object.fromEntries(DRILL_ACTIONS.map((a) => [a.id, true]))),
      storageWarning: false,
      noFuelWarning: false,
      bossSpawned: new Set(),
    };
  }

  // ---- DB ----

  private loadFromDb(): DrillRuntime {
    const row = one<Record<string, string | number | null>>(
      "SELECT * FROM drill_sessions ORDER BY updated_at DESC LIMIT 1",
    );
    if (!row) {
      const rt = this.createRuntime(randomId("drl"), true);
      this.rt = rt;
      this.save(true);
      return rt;
    }
    const upgrades: DrillUpgradesState = { ...EMPTY_UPGRADES };
    for (const u of all<{ upgrade_id: string; level: number }>("SELECT upgrade_id, level FROM drill_upgrades WHERE session_id = ?", String(row.id))) {
      if (u.upgrade_id in upgrades) upgrades[u.upgrade_id as DrillUpgradeId] = u.level;
    }
    const actionsEnabled =
      this.presetActions ??
      getSetting<Record<string, boolean>>(
        SETTING_KEYS.drillActionsEnabled,
        Object.fromEntries(DRILL_ACTIONS.map((a) => [a.id, a.enabled])),
      );
    return {
      sessionId: String(row.id),
      status: (row.status as DrillStatus) ?? "at-base",
      depth: Number(row.depth ?? 0),
      maxDepthReached: Number(row.max_depth ?? 0),
      fuel: Number(row.fuel ?? 100),
      durability: Number(row.durability ?? 120),
      health: Number(row.health ?? 100),
      cargo: parseJson<Record<string, number>>(row.cargo as string, {}),
      resources: parseJson<Record<string, number>>(row.resources as string, {}),
      money: Number(row.money ?? 0),
      upgrades,
      discovered: new Set(parseJson<string[]>(row.discovered as string, [])),
      cooldowns: parseJson<Record<string, number>>(row.cooldowns as string, {}),
      effects: [],
      log: parseJson<DrillLogEntry[]>(row.log as string, []),
      boss: parseJson<DrillBossState | null>(row.boss as string | null, null),
      startedAt: row.started_at ? Number(row.started_at) : null,
      tick: 0,
      progress: 0,
      lastSavedAt: 0,
      actionsEnabled,
      storageWarning: false,
      noFuelWarning: false,
      bossSpawned: new Set(),
    };
  }

  save(force = false): void {
    if (!this.persist) return;
    const rt = this.rt;
    if (!rt) return;
    const now = this.now();
    if (!force && now - rt.lastSavedAt < 3000) return;
    rt.lastSavedAt = now;
    const stats = drillStats(rt.upgrades);
    transaction(() => {
      run(
        `INSERT INTO drill_sessions (id, status, depth, max_depth, fuel, max_fuel, durability, max_durability,
           health, max_health, storage, max_storage, money, resources, cargo, discovered, actions_enabled,
           cooldowns, boss, log, started_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status=excluded.status, depth=excluded.depth, max_depth=excluded.max_depth,
           fuel=excluded.fuel, max_fuel=excluded.max_fuel, durability=excluded.durability,
           max_durability=excluded.max_durability, health=excluded.health, max_health=excluded.max_health,
           storage=excluded.storage, max_storage=excluded.max_storage, money=excluded.money,
           resources=excluded.resources, cargo=excluded.cargo, discovered=excluded.discovered,
           actions_enabled=excluded.actions_enabled, cooldowns=excluded.cooldowns, boss=excluded.boss,
           log=excluded.log, started_at=excluded.started_at, updated_at=excluded.updated_at`,
        rt.sessionId, rt.status, round1(rt.depth), round1(rt.maxDepthReached), round1(rt.fuel), stats.maxFuel,
        round1(rt.durability), stats.maxDurability, round1(rt.health), stats.maxHealth,
        sumUnits(rt.cargo), stats.maxStorage, rt.money, toJson(rt.resources), toJson(rt.cargo),
        toJson([...rt.discovered]), toJson(rt.actionsEnabled), toJson(rt.cooldowns),
        rt.boss ? toJson(rt.boss) : null, toJson(rt.log.slice(0, 20)), rt.startedAt, now,
      );
      for (const [id, level] of Object.entries(rt.upgrades)) {
        run(
          `INSERT INTO drill_upgrades (session_id, upgrade_id, level, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(session_id, upgrade_id) DO UPDATE SET level=excluded.level, updated_at=excluded.updated_at`,
          rt.sessionId, id, level, now,
        );
      }
    });
  }

  // ---- hành động ----

  start(): DrillSnapshot {
    const rt = this.ensure();
    if (rt.status === "running" || rt.status === "ascending") throw new Error("Máy khoan đang hoạt động.");
    if (rt.status === "paused") throw new Error("Đang tạm dừng - hãy tiếp tục thay vì khởi động lại.");
    rt.status = "running";
    rt.startedAt = rt.startedAt ?? this.now();
    this.log(rt, "info", `Bắt đầu khoan từ độ sâu ${Math.round(rt.depth)} m.`);
    this.emit(SOCKET_EVENTS.drillStarted, this.snapshot());
    this.afterChange(true);
    return this.snapshot();
  }

  pause(): DrillSnapshot {
    const rt = this.ensure();
    if (rt.status !== "running" && rt.status !== "ascending") throw new Error("Không có hoạt động để tạm dừng.");
    rt.status = "paused";
    this.log(rt, "info", "Tạm dừng máy khoan.");
    this.afterChange(true);
    return this.snapshot();
  }

  resume(): DrillSnapshot {
    const rt = this.ensure();
    if (rt.status !== "paused") throw new Error("Máy khoan không ở trạng thái tạm dừng.");
    rt.status = "running";
    this.log(rt, "info", "Tiếp tục khoan.");
    this.afterChange(true);
    return this.snapshot();
  }

  ascend(): DrillSnapshot {
    const rt = this.ensure();
    if (rt.status === "ascending") return this.snapshot();
    if (rt.status === "at-base") throw new Error("Máy khoan đang ở căn cứ.");
    rt.status = "ascending";
    this.log(rt, "info", "Quay về căn cứ bằng thang nâng.");
    this.afterChange(true);
    return this.snapshot();
  }

  sellAll(): DrillSnapshot {
    const rt = this.ensure();
    if (rt.status !== "at-base") throw new Error("Chỉ bán quặng khi đã về căn cứ.");
    const total = bagValue(rt.resources);
    if (total <= 0) throw new Error("Không có quặng nào để bán.");
    rt.money += total;
    rt.resources = {};
    this.log(rt, "good", `Bán quặng được ${total} vàng.`);
    this.afterChange(true);
    return this.snapshot();
  }

  buyUpgrade(id: DrillUpgradeId): DrillSnapshot {
    const rt = this.ensure();
    if (rt.status !== "at-base") throw new Error("Chỉ nâng cấp khi máy khoan ở căn cứ.");
    const def = DRILL_UPGRADES.find((u) => u.id === id);
    if (!def) throw new Error("Nâng cấp không tồn tại.");
    const level = rt.upgrades[id] ?? 0;
    if (level >= def.maxLevel) throw new Error("Đã đạt cấp tối đa.");
    const cost = upgradeCost(id, level);
    if (rt.money < cost) throw new Error(`Cần ${cost} vàng để nâng cấp.`);
    const before = drillStats(rt.upgrades);
    rt.money -= cost;
    rt.upgrades[id] = level + 1;
    const after = drillStats(rt.upgrades);
    rt.fuel = clamp(rt.fuel + (after.maxFuel - before.maxFuel), 0, after.maxFuel);
    rt.durability = clamp(rt.durability + (after.maxDurability - before.maxDurability), 0, after.maxDurability);
    rt.health = clamp(rt.health + (after.maxHealth - before.maxHealth), 0, after.maxHealth);
    this.log(rt, "good", `Nâng cấp ${def.name} lên cấp ${level + 1} (-${cost} vàng).`);
    this.emit(SOCKET_EVENTS.drillUpgradePurchased, { id, level: level + 1, cost, money: rt.money });
    this.afterChange(true);
    return this.snapshot();
  }

  repair(): DrillSnapshot {
    const rt = this.ensure();
    const stats = drillStats(rt.upgrades);
    const missing = stats.maxDurability - rt.durability;
    if (missing <= 0.5) throw new Error("Máy khoan đã ở trạng thái tốt nhất.");
    const cost = Math.round(missing * DEFAULT_MACHINE.repairCostPerPoint);
    if (rt.money < cost) throw new Error(`Cần ${cost} vàng để sửa chữa.`);
    rt.money -= cost;
    rt.durability = stats.maxDurability;
    this.log(rt, "good", `Sửa chữa toàn bộ (-${cost} vàng).`);
    this.afterChange(true);
    return this.snapshot();
  }

  refuel(): DrillSnapshot {
    const rt = this.ensure();
    const stats = drillStats(rt.upgrades);
    const missing = stats.maxFuel - rt.fuel;
    if (missing <= 0.5) throw new Error("Bình nhiên liệu đã đầy.");
    const cost = Math.round(missing * DEFAULT_MACHINE.refuelCostPerUnit);
    if (rt.money < cost) throw new Error(`Cần ${cost} vàng để nạp nhiên liệu.`);
    rt.money -= cost;
    rt.fuel = stats.maxFuel;
    this.log(rt, "good", `Nạp đầy nhiên liệu (-${cost} vàng).`);
    this.afterChange(true);
    return this.snapshot();
  }

  reset(): DrillSnapshot {
    if (this.persist) {
      transaction(() => {
        run("DELETE FROM drill_upgrades");
        run("DELETE FROM drill_sessions");
      });
    }
    this.rt = this.createRuntime(randomId("drl"), true);
    this.log(this.rt, "info", "Phiên khoan mới đã được tạo tại căn cứ.");
    this.save(true);
    this.broadcast();
    return this.snapshot();
  }

  // ---- quản trị ----

  adminSetDepth(depth: number): DrillSnapshot {
    const rt = this.ensure();
    rt.depth = clamp(depth, 0, DRILL_MAX_DEPTH);
    rt.maxDepthReached = Math.max(rt.maxDepthReached, rt.depth);
    this.log(rt, "info", `Quản trị đặt độ sâu ${Math.round(rt.depth)} m.`);
    this.afterChange(true);
    return this.snapshot();
  }

  adminAddMoney(amount: number): DrillSnapshot {
    const rt = this.ensure();
    rt.money = Math.max(0, rt.money + Math.round(amount));
    this.log(rt, "info", `Quản trị điều chỉnh vàng: ${amount >= 0 ? "+" : ""}${Math.round(amount)}.`);
    this.afterChange(true);
    return this.snapshot();
  }

  adminAddResource(resourceId: string, amount: number): DrillSnapshot {
    const rt = this.ensure();
    const def = RESOURCE_BY_ID[resourceId];
    if (!def) throw new Error("Tài nguyên không tồn tại.");
    addToBag(rt.resources, resourceId, Math.max(1, Math.round(amount)));
    rt.discovered.add(resourceId);
    this.log(rt, "good", `Quản trị thêm ${amount} ${def.name} vào kho.`);
    this.afterChange(true);
    return this.snapshot();
  }

  adminTrigger(actionId: string): { ok: boolean; message: string } {
    return this.triggerAction(actionId, "admin", true);
  }

  setActionEnabled(actionId: string, enabled: boolean): DrillSnapshot {
    const rt = this.ensure();
    if (!DRILL_ACTION_BY_ID[actionId]) throw new Error("Hành động không tồn tại.");
    rt.actionsEnabled[actionId] = enabled;
    if (this.persist) {
      const current = getSetting<Record<string, boolean>>(SETTING_KEYS.drillActionsEnabled, {});
      current[actionId] = enabled;
      setSetting(SETTING_KEYS.drillActionsEnabled, current);
    }
    this.afterChange(true);
    return this.snapshot();
  }

  // ---- tương tác khán giả ----

  triggerAction(
    actionId: string,
    source: "viewer" | "admin" | "hazard" = "viewer",
    force = false,
  ): { ok: boolean; message: string } {
    const rt = this.ensure();
    const def = DRILL_ACTION_BY_ID[actionId];
    if (!def) return { ok: false, message: "Hành động không tồn tại." };
    if (rt.status === "idle") return { ok: false, message: "Game chưa bắt đầu." };
    if (!force && rt.actionsEnabled[actionId] === false) {
      return { ok: false, message: `${def.name} đang bị tắt.` };
    }
    const now = this.now();
    if (!force && (rt.cooldowns[actionId] ?? 0) > now) {
      return { ok: false, message: `${def.name} đang hồi chiêu.` };
    }
    rt.cooldowns[actionId] = now + def.cooldownSec * 1000;
    const stats = drillStats(rt.upgrades);
    const mult = Math.max(1, def.strength);

    switch (actionId) {
      case "drone":
        rt.fuel = clamp(rt.fuel + stats.maxFuel * 0.15, 0, stats.maxFuel);
        rt.durability = clamp(rt.durability + 10 * mult, 0, stats.maxDurability);
        rt.health = clamp(rt.health + 5 * mult, 0, stats.maxHealth);
        this.addEffect(rt, "drone", "Drone tiếp tế", 5, 1);
        break;
      case "heavy_drone":
        rt.fuel = clamp(rt.fuel + stats.maxFuel * 0.3, 0, stats.maxFuel);
        rt.durability = clamp(rt.durability + 30 * mult, 0, stats.maxDurability);
        rt.health = clamp(rt.health + 15 * mult, 0, stats.maxHealth);
        this.addEffect(rt, "drone", "Drone hạng nặng", 8, 2);
        break;
      case "fuel_delivery":
        rt.fuel = clamp(rt.fuel + 25 * mult, 0, stats.maxFuel);
        break;
      case "repair":
        rt.durability = clamp(rt.durability + 25 * mult, 0, stats.maxDurability);
        break;
      case "cargo_elevator": {
        const moved = sumUnits(rt.cargo);
        for (const [id, n] of Object.entries(rt.cargo)) addToBag(rt.resources, id, n);
        rt.cargo = {};
        this.log(rt, "good", `Thang nâng hàng đưa ${moved} đơn vị quặng về kho.`);
        break;
      }
      case "flare":
        this.addEffect(rt, "flare", "Pháo sáng", 12, 1);
        break;
      case "resource_burst": {
        const layer = layerAtDepth(rt.depth);
        const pick = weightedPick(layer.resources, this.random);
        if (pick) {
          addToBag(rt.cargo, pick.id, 2);
          rt.discovered.add(pick.id);
          this.log(rt, "good", `Mạch quặng: +2 ${RESOURCE_BY_ID[pick.id]?.name ?? pick.id}.`);
        }
        break;
      }
      case "open_area":
        this.addEffect(rt, "boost", "Mở vùng mỏ", 10, 2);
        break;
      case "lava":
        rt.durability = clamp(rt.durability - 8 * mult, 0, stats.maxDurability);
        this.addEffect(rt, "lava", "Dung nham", 8, mult);
        this.emit(SOCKET_EVENTS.drillMachineDamaged, { amount: 8 * mult, cause: "lava" });
        break;
      case "gas":
        this.addEffect(rt, "gas", "Khí độc", 10, mult);
        break;
      case "rockfall": {
        const dmg = 15 * mult;
        rt.durability = clamp(rt.durability - dmg, 0, stats.maxDurability);
        this.emit(SOCKET_EVENTS.drillMachineDamaged, { amount: dmg, cause: "rockfall" });
        this.log(rt, "bad", `Đá sập! Độ bền -${dmg}.`);
        break;
      }
      case "creature": {
        const dmg = 12 * mult;
        rt.health = clamp(rt.health - dmg, 0, stats.maxHealth);
        this.emit(SOCKET_EVENTS.drillMachineDamaged, { amount: dmg, cause: "creature" });
        this.log(rt, "bad", `Sinh vật tấn công! Máu -${dmg}.`);
        break;
      }
      case "boss":
        this.spawnBoss(rt);
        break;
      default:
        break;
    }

    this.emit(SOCKET_EVENTS.drillEventTriggered, {
      actionId,
      label: def.name,
      kind: def.kind,
      source,
      icon: def.icon,
    });
    this.afterChange(true);
    return { ok: true, message: `${def.name} đã kích hoạt.` };
  }

  // ---- mô phỏng ----

  /** Bước mô phỏng - được gọi bởi vòng lặp 10Hz hoặc trực tiếp trong test. */
  advance(dt: number): void {
    const rt = this.rt;
    if (!rt) return;
    rt.tick++;
    if (rt.status !== "running" && rt.status !== "ascending") return;
    const stats = drillStats(rt.upgrades);
    this.decayEffects(rt, dt);

    if (rt.status === "ascending") {
      rt.depth = Math.max(0, rt.depth - stats.ascendSpeed * dt);
      if (rt.depth <= 0) this.arriveAtBase(rt);
      return;
    }

    // Hiệu ứng gây hại liên tục
    for (const effect of rt.effects) {
      if (effect.kind === "lava") {
        rt.durability = Math.max(0, rt.durability - 2.5 * dt * effect.intensity);
        rt.health = Math.max(0, rt.health - 0.8 * dt * effect.intensity);
      } else if (effect.kind === "gas") {
        rt.health = Math.max(0, rt.health - 0.4 * dt * effect.intensity);
      }
    }
    this.checkFailure(rt);
    if (rt.status !== "running") return;

    if (rt.boss) {
      this.fightBoss(rt, dt, stats);
      return;
    }

    const layer = layerAtDepth(rt.depth);

    if (rt.fuel <= 0) {
      if (!rt.noFuelWarning) {
        rt.noFuelWarning = true;
        this.log(rt, "bad", "Hết nhiên liệu! Cần tiếp tế hoặc quay về căn cứ.");
        this.emit(SOCKET_EVENTS.drillLog, rt.log[0]);
      }
      return;
    }
    if (sumUnits(rt.cargo) >= stats.maxStorage) {
      if (!rt.storageWarning) {
        rt.storageWarning = true;
        this.log(rt, "bad", "Khoang chứa đã đầy! Hãy dùng thang nâng hàng hoặc quay về căn cứ.");
        this.emit(SOCKET_EVENTS.drillLog, rt.log[0]);
      }
      return;
    }
    rt.storageWarning = false;
    rt.noFuelWarning = false;

    const gasPenalty = rt.effects.some((e) => e.kind === "gas") ? 0.6 : 1;
    const boost = rt.effects.some((e) => e.kind === "boost") ? 1.6 : 1;
    const speed = ((stats.drillPower * 2) / (1 + layer.hardness * 0.35)) * gasPenalty * boost;

    const prevDepth = rt.depth;
    rt.depth = Math.min(DRILL_MAX_DEPTH, rt.depth + speed * dt);
    rt.maxDepthReached = Math.max(rt.maxDepthReached, rt.depth);
    const moved = rt.depth - prevDepth;

    rt.fuel = Math.max(0, rt.fuel - DEFAULT_MACHINE.fuelPerMeter * dt * (0.6 + layer.hardness * 0.2) * (1 - 0.02 * rt.upgrades.fuel));
    rt.durability = Math.max(0, rt.durability - DEFAULT_MACHINE.wearPerMeter * dt * (0.4 + layer.hardness * 0.15) * (1 - 0.03 * rt.upgrades.durability));

    rt.progress += moved;
    while (rt.progress >= 2) {
      rt.progress -= 2;
      this.mineChunk(rt, layer);
    }

    this.maybeHazard(rt, layer, moved);
    this.maybeSpawnBoss(rt);
    this.checkFailure(rt);
  }

  private mineChunk(rt: DrillRuntime, layer: DrillLayerDef): void {
    const stats = drillStats(rt.upgrades);
    if (sumUnits(rt.cargo) >= stats.maxStorage) return;
    const flare = rt.effects.some((e) => e.kind === "flare");
    const items = layer.resources.map((r) => {
      const def = RESOURCE_BY_ID[r.id];
      const rarityBoost = flare && def && ["rare", "epic", "legendary"].includes(def.rarity) ? 3 : 1;
      return { ...r, weight: r.weight * rarityBoost };
    });
    const pick = weightedPick(items, this.random);
    if (!pick) return;
    const def = RESOURCE_BY_ID[pick.id];
    if (!def) return;
    addToBag(rt.cargo, pick.id, 1);
    const isNew = !rt.discovered.has(pick.id);
    if (isNew) {
      rt.discovered.add(pick.id);
      this.log(rt, def.rarity === "common" ? "info" : "epic", `Phát hiện ${def.name} lần đầu tại ${Math.round(rt.depth)} m!`);
    }
    this.emit(SOCKET_EVENTS.drillResourceCollected, {
      resourceId: pick.id,
      name: def.name,
      amount: 1,
      depth: round1(rt.depth),
      rarity: def.rarity,
    });
  }

  private maybeHazard(rt: DrillRuntime, layer: DrillLayerDef, moved: number): void {
    if (moved <= 0) return;
    const hazardWeight = layer.hazards.reduce((s, h) => s + h.weight, 0);
    if (hazardWeight <= 0) return;
    const chance = 0.0008 * hazardWeight * moved;
    if (this.random() > chance) return;
    const pick = weightedPick(layer.hazards, this.random);
    if (!pick) return;
    if (pick.id === "lava") {
      this.addEffect(rt, "lava", "Túi dung nham", 6, 1);
      this.log(rt, "bad", "Chạm túi dung nham! Độ bền và máu giảm dần.");
    } else if (pick.id === "gas") {
      this.addEffect(rt, "gas", "Khí độc", 8, 1);
      this.log(rt, "bad", "Khí độc rò rỉ! Sức khoan giảm.");
    } else if (pick.id === "rockfall") {
      const dmg = 10;
      rt.durability = Math.max(0, rt.durability - dmg);
      this.emit(SOCKET_EVENTS.drillMachineDamaged, { amount: dmg, cause: "rockfall" });
      this.log(rt, "bad", `Đá rơi! Độ bền -${dmg}.`);
    } else if (pick.id === "creature") {
      const dmg = 8;
      rt.health = Math.max(0, rt.health - dmg);
      this.emit(SOCKET_EVENTS.drillMachineDamaged, { amount: dmg, cause: "creature" });
      this.log(rt, "bad", `Sinh vật lòng đất tấn công! Máu -${dmg}.`);
    } else if (pick.id === "boss") {
      this.spawnBoss(rt);
    }
  }

  private maybeSpawnBoss(rt: DrillRuntime): void {
    for (const threshold of [680, 850, 950]) {
      if (rt.depth >= threshold && !rt.bossSpawned.has(threshold) && !rt.boss) {
        rt.bossSpawned.add(threshold);
        this.spawnBoss(rt, threshold);
        return;
      }
    }
  }

  private spawnBoss(rt: DrillRuntime, threshold?: number): void {
    if (rt.boss) return;
    const depth = threshold ?? Math.max(85, Math.round(rt.depth));
    const tier = depth >= 900 ? 3 : depth >= 800 ? 2 : 1;
    const bossKey = depth >= 950 ? 950 : depth >= 850 ? 850 : 680;
    const name = BOSS_NAMES[bossKey] ?? "Quái thú lòng đất";
    const maxHp = 90 * tier + Math.round(depth * 0.25);
    rt.boss = { name, hp: maxHp, maxHp, depth: round1(rt.depth) };
    this.log(rt, "epic", `${name} xuất hiện tại ${Math.round(rt.depth)} m!`);
    this.emit(SOCKET_EVENTS.drillEventTriggered, { actionId: "boss", label: name, kind: "harm", source: "hazard", icon: "boss" });
  }

  private fightBoss(rt: DrillRuntime, dt: number, stats: DrillStats): void {
    const boss = rt.boss;
    if (!boss) return;
    boss.hp = Math.max(0, boss.hp - stats.drillPower * 5 * dt);
    rt.health = Math.max(0, rt.health - 1.2 * dt);
    rt.durability = Math.max(0, rt.durability - 2 * dt);
    if (boss.hp <= 0) {
      const reward = 150 + Math.round(boss.depth * 0.4);
      rt.money += reward;
      const layer = layerAtDepth(rt.depth);
      const pick = weightedPick(layer.resources, this.random);
      if (pick) {
        addToBag(rt.cargo, pick.id, 3);
        rt.discovered.add(pick.id);
      }
      rt.boss = null;
      rt.health = Math.min(stats.maxHealth, rt.health + 20);
      this.log(rt, "epic", `Hạ gục ${boss.name}! +${reward} vàng và quặng quý.`);
      this.emit(SOCKET_EVENTS.drillEventTriggered, { actionId: "boss_defeated", label: boss.name, kind: "help", source: "hazard", icon: "trophy" });
    }
    this.checkFailure(rt);
  }

  private checkFailure(rt: DrillRuntime): void {
    const stats = drillStats(rt.upgrades);
    if (rt.health <= 0) {
      rt.health = 15;
      this.emergencyReturn(rt, "Phi hành đoàn bị thương nặng");
    } else if (rt.durability <= 0) {
      rt.durability = 5;
      this.emergencyReturn(rt, "Máy khoan hỏng nặng");
    }
    rt.health = clamp(rt.health, 0, stats.maxHealth);
    rt.durability = clamp(rt.durability, 0, stats.maxDurability);
  }

  private emergencyReturn(rt: DrillRuntime, reason: string): void {
    if (rt.status === "ascending" || rt.status === "at-base") return;
    let lost = 0;
    for (const [id, amount] of Object.entries(rt.cargo)) {
      const drop = Math.ceil(amount * 0.3);
      lost += drop;
      removeFromBag(rt.cargo, id, drop);
    }
    rt.status = "ascending";
    rt.boss = null;
    this.log(rt, "bad", `${reason}! Quay về căn cứ khẩn cấp, mất ${lost} đơn vị quặng.`);
    this.emit(SOCKET_EVENTS.drillLog, rt.log[0]);
  }

  private arriveAtBase(rt: DrillRuntime): void {
    rt.status = "at-base";
    rt.depth = 0;
    rt.boss = null;
    let moved = 0;
    for (const [id, n] of Object.entries(rt.cargo)) {
      addToBag(rt.resources, id, n);
      moved += n;
    }
    rt.cargo = {};
    this.log(rt, "good", `Đã về căn cứ. ${moved} đơn vị quặng được đưa vào kho - hãy bán và nâng cấp!`);
    this.afterChange(true);
  }

  private addEffect(rt: DrillRuntime, kind: DrillEffect["kind"], label: string, sec: number, intensity: number): void {
    const existing = rt.effects.find((e) => e.kind === kind);
    if (existing) {
      existing.remainingSec = Math.max(existing.remainingSec, sec);
      existing.intensity = Math.max(existing.intensity, intensity);
    } else {
      rt.effects.push({ id: randomId("fx"), kind, label, remainingSec: sec, intensity });
    }
  }

  private decayEffects(rt: DrillRuntime, dt: number): void {
    for (const e of rt.effects) e.remainingSec -= dt;
    rt.effects = rt.effects.filter((e) => e.remainingSec > 0);
  }

  // ---- xuất trạng thái ----

  getState(): DrillSnapshot {
    return this.snapshot();
  }

  snapshot(): DrillSnapshot {
    const rt = this.ensure();
    const stats = drillStats(rt.upgrades);
    const layer = layerAtDepth(rt.depth);
    const now = this.now();
    const cooldowns: Record<string, number> = {};
    for (const [id, until] of Object.entries(rt.cooldowns)) {
      cooldowns[id] = Math.max(0, Math.ceil((until - now) / 1000));
    }
    return {
      sessionId: rt.sessionId,
      status: rt.status,
      machine: {
        depth: round1(rt.depth),
        maxDepthReached: round1(rt.maxDepthReached),
        fuel: round1(rt.fuel),
        maxFuel: stats.maxFuel,
        durability: round1(rt.durability),
        maxDurability: stats.maxDurability,
        drillPower: stats.drillPower,
        storage: sumUnits(rt.cargo),
        maxStorage: stats.maxStorage,
        health: round1(rt.health),
        maxHealth: stats.maxHealth,
      },
      money: rt.money,
      resources: rt.resources,
      cargo: rt.cargo,
      upgrades: rt.upgrades,
      layerIndex: layer.index,
      layerName: layer.name,
      palette: layer.palette,
      discovered: [...rt.discovered],
      cooldowns,
      effects: rt.effects.map((e) => ({ ...e, remainingSec: Math.max(0, Math.ceil(e.remainingSec)) })),
      log: rt.log.slice(0, 30),
      actionsEnabled: rt.actionsEnabled,
      boss: rt.boss,
      startedAt: rt.startedAt,
      tick: rt.tick,
      serverTime: now,
    };
  }

  private broadcast(): void {
    this.emit(SOCKET_EVENTS.drillState, this.snapshot());
  }

  private afterChange(forceSave: boolean): void {
    this.save(forceSave);
    this.broadcast();
  }

  private log(rt: DrillRuntime, kind: DrillLogEntry["kind"], text: string): void {
    logEntry(rt, kind, text);
  }
}

export const drillEngine = new DrillEngine({
  persist: true,
  emit: (name, payload) => gameEvents.emitEvent(name, payload),
});

export const drillCatalog = {
  layers: DRILL_LAYERS,
  resources: RESOURCE_CATALOG,
  upgrades: DRILL_UPGRADES,
  actions: DRILL_ACTIONS,
  maxDepth: DRILL_MAX_DEPTH,
};
