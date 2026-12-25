import { SNOW_GRID_H, SNOW_GRID_W, SNOW_TARGET, TIKPLAY_GAMES } from "@vlg/shared";
import type {
  ShoveTheSnowData,
  ShoveTheSnowSnapshot,
  SnowHelperView,
  TikplayConfig,
  TikplayLeaderboardEntry,
  TikplayShovelInput,
} from "@vlg/shared";
import { TikplayGame, type TikplayActionContext } from "../base.js";
import { clamp, dist, rand, shortId, type ViewerRecord } from "../common.js";
import { tikplayStore } from "../store.js";

const W = SNOW_GRID_W;
const H = SNOW_GRID_H;
const CELLS = W * H;
const UNITS_PER_CELL = SNOW_TARGET / CELLS;
const SHOVEL_RADIUS = 0.042;

interface SnowHelper {
  id: string;
  kind: SnowHelperView["kind"];
  name: string;
  ownerId: string;
  ownerColor: string;
  x: number;
  y: number;
  bornAt: number;
  until: number;
  rate: number;
  mode: "remove" | "add";
  wander: number;
}

interface Floater {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  bornAt: number;
}

interface SnowProfile {
  wins: number;
}

export class ShoveTheSnowGame extends TikplayGame {
  private grid = new Float32Array(CELLS).fill(1);
  private shovel = { x: 0.5, y: 0.55, active: false, ownerName: "Streamer" };
  private helpers: SnowHelper[] = [];
  private floaters: Floater[] = [];
  private elf = { x: -0.1, y: 0.1, state: "hidden" as "hidden" | "chasing" | "stunned" | "fleeing", until: 0 };
  private blizzardUntil = 0;
  private lastBlizzardTick = 0;
  private wins = 0;
  private winsLoaded = false;
  private resetAt: number | null = null;
  private saveWindowUntil: number | null = null;
  private winResetAt: number | null = null;
  private winSaveWindowUntil: number | null = null;
  private frozenUntil = 0;
  private contributions = new Map<string, { name: string; color: string; cleared: number; added: number }>();
  private lastProfileSave = 0;

  public constructor(config: TikplayConfig) {
    super(TIKPLAY_GAMES["shove-the-snow"], config);
    this.endless = true;
  }

  protected override onConfigChanged(): void {
    /* không cần khởi động lại */
  }

  protected onReset(now: number): void {
    this.grid = new Float32Array(CELLS).fill(1);
    this.helpers = [];
    this.floaters = [];
    this.elf = { x: -0.1, y: 0.1, state: "hidden", until: 0 };
    this.blizzardUntil = 0;
    this.resetAt = null;
    this.winResetAt = null;
    this.saveWindowUntil = null;
    this.winSaveWindowUntil = null;
    this.frozenUntil = 0;
    this.contributions.clear();
    if (!this.winsLoaded) {
      this.winsLoaded = true;
      const profile = tikplayStore.loadProfile<SnowProfile>(this.id, "__snow_wins__");
      if (profile) this.wins = profile.wins;
    }
    this.shovel.active = false;
    void now;
  }

  public entityCount(): number {
    return this.helpers.length;
  }

  public setShovelInput(input: TikplayShovelInput, ownerName: string, now: number): void {
    this.shovel.x = clamp(input.x, 0, 1);
    this.shovel.y = clamp(input.y, 0, 1);
    this.shovel.active = input.active;
    if (ownerName) this.shovel.ownerName = ownerName;
    if (input.punch) this.punch(now);
  }

  public punch(now: number): void {
    if (this.elf.state === "chasing" && dist(this.elf.x, this.elf.y, this.shovel.x, this.shovel.y) < 0.1) {
      this.elf.state = "stunned";
      this.elf.until = now + 2200;
      this.addFloater(this.elf.x, this.elf.y, "ĐẤM TRÚNG!", "#fbbf24");
      this.pushFx("punch", this.elf.x, this.elf.y, "#fbbf24", now, 700, "BỐP!");
    } else {
      this.pushFx("punch", this.shovel.x, this.shovel.y, "#e2e8f0", now, 400);
    }
  }

  private addFloater(x: number, y: number, text: string, color: string): void {
    this.floaters.push({ id: shortId("flt"), x, y, text, color, bornAt: Date.now() });
    if (this.floaters.length > 40) this.floaters.shift();
  }

  private saveWins(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastProfileSave < 2000) return;
    this.lastProfileSave = now;
    tikplayStore.saveProfile(this.id, "__snow_wins__", "Shove the Snow", { wins: this.wins } satisfies SnowProfile);
  }

  private snowSum(): number {
    let sum = 0;
    for (let i = 0; i < CELLS; i++) sum += this.grid[i]!;
    return sum * UNITS_PER_CELL;
  }

  private cellIndex(x: number, y: number): number {
    const cx = clamp(Math.floor(x * W), 0, W - 1);
    const cy = clamp(Math.floor(y * H), 0, H - 1);
    return cy * W + cx;
  }

  private addSnowAt(x: number, y: number, radius: number, units: number): number {
    const rx = radius * W;
    const ry = radius * H;
    const cx = x * W;
    const cy = y * H;
    const minX = Math.max(0, Math.floor(cx - rx));
    const maxX = Math.min(W - 1, Math.ceil(cx + rx));
    const minY = Math.max(0, Math.floor(cy - ry));
    const maxY = Math.min(H - 1, Math.ceil(cy + ry));
    let weight = 0;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const d = Math.hypot(gx - cx, gy - cy);
        if (d > rx) continue;
        weight += 1 - d / rx;
      }
    }
    if (weight <= 0) return 0;
    let added = 0;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const d = Math.hypot(gx - cx, gy - cy);
        if (d > rx) continue;
        const index = gy * W + gx;
        const before = this.grid[index]!;
        const delta = ((units / weight) * (1 - d / rx)) / UNITS_PER_CELL;
        const after = Math.min(1, before + delta);
        this.grid[index] = after;
        added += (after - before) * UNITS_PER_CELL;
      }
    }
    return added;
  }

  private removeSnowAt(x: number, y: number, radius: number, units: number): number {
    const rx = radius * W;
    const ry = radius * H;
    const cx = x * W;
    const cy = y * H;
    const minX = Math.max(0, Math.floor(cx - rx));
    const maxX = Math.min(W - 1, Math.ceil(cx + rx));
    const minY = Math.max(0, Math.floor(cy - ry));
    const maxY = Math.min(H - 1, Math.ceil(cy + ry));
    let weight = 0;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const d = Math.hypot(gx - cx, gy - cy);
        if (d > rx) continue;
        weight += (1 - d / rx) * this.grid[gy * W + gx]!;
      }
    }
    if (weight <= 0) return 0;
    let removed = 0;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const d = Math.hypot(gx - cx, gy - cy);
        if (d > rx) continue;
        const index = gy * W + gx;
        const before = this.grid[index]!;
        if (before <= 0) continue;
        const delta = ((units / weight) * (1 - d / rx)) / UNITS_PER_CELL;
        const after = Math.max(0, before - delta);
        this.grid[index] = after;
        removed += (before - after) * UNITS_PER_CELL;
      }
    }
    return removed;
  }

  private findSnowSpot(): { x: number; y: number } {
    let best = { x: 0.5, y: 0.5, depth: -1 };
    for (let i = 0; i < 60; i++) {
      const x = rand(0.05, 0.95);
      const y = rand(0.08, 0.92);
      const depth = this.grid[this.cellIndex(x, y)]!;
      if (depth > best.depth) best = { x, y, depth };
    }
    return { x: best.x, y: best.y };
  }

  private trackContribution(viewerId: string, name: string, color: string, cleared: number, added: number): void {
    const entry = this.contributions.get(viewerId) ?? { name, color, cleared: 0, added: 0 };
    entry.cleared += cleared;
    entry.added += added;
    entry.name = name;
    entry.color = color;
    this.contributions.set(viewerId, entry);
  }

  // -------------------------------------------------------------------------
  // Hành động
  // -------------------------------------------------------------------------

  public applyAction(viewer: ViewerRecord, action: string, ctx: TikplayActionContext): void {
    const now = ctx.now;
    switch (action) {
      case "snowball": {
        const spot = { x: rand(0.25, 0.75), y: rand(0.3, 0.8) };
        const added = this.addSnowAt(spot.x, spot.y, 0.07, 2500);
        this.trackContribution(viewer.id, viewer.name, viewer.color, 0, added);
        this.addFloater(spot.x, spot.y, "+2.500 tuyết", "#93c5fd");
        this.pushFx("snowball", spot.x, spot.y, "#bfdbfe", now, 900, "2.500");
        break;
      }
      case "snow_gun": {
        const added = this.addSnowAt(this.shovel.x, this.shovel.y, 0.05, 10_000);
        this.trackContribution(viewer.id, viewer.name, viewer.color, 0, added);
        this.addFloater(this.shovel.x, this.shovel.y, "+10.000 tuyết", "#93c5fd");
        break;
      }
      case "snow_cloud": {
        const added = this.addSnowAt(this.shovel.x + rand(-0.15, 0.15), this.shovel.y + rand(-0.12, 0.12), 0.06, 10_000);
        this.trackContribution(viewer.id, viewer.name, viewer.color, 0, added);
        this.addFloater(this.shovel.x, this.shovel.y, "+10.000 mây tuyết", "#cbd5e1");
        break;
      }
      case "santa_sleigh": {
        this.helpers.push({
          id: shortId("hlp"), kind: "santa", name: viewer.name, ownerId: viewer.id, ownerColor: viewer.color, x: -0.1, y: 0.22,
          bornAt: now, until: now + 6500, rate: 50_000 / 6.5, mode: "add", wander: 0,
        });
        break;
      }
      case "penguin": {
        const spot = this.findSnowSpot();
        this.helpers.push({ id: shortId("hlp"), kind: "penguin", name: viewer.name, ownerId: viewer.id, ownerColor: viewer.color, x: spot.x, y: spot.y, bornAt: now, until: now + 3200, rate: 2500 / 3.2, mode: "remove", wander: 0 });
        break;
      }
      case "reindeer": {
        const spot = this.findSnowSpot();
        this.helpers.push({ id: shortId("hlp"), kind: "reindeer", name: viewer.name, ownerId: viewer.id, ownerColor: viewer.color, x: spot.x, y: spot.y, bornAt: now, until: now + 4500, rate: 10_000 / 4.5, mode: "remove", wander: rand(0, 6) });
        break;
      }
      case "elf_squad": {
        const spot = this.findSnowSpot();
        this.helpers.push({ id: shortId("hlp"), kind: "elf", name: viewer.name, ownerId: viewer.id, ownerColor: viewer.color, x: spot.x, y: spot.y, bornAt: now, until: now + 5200, rate: 50_000 / 5.2, mode: "remove", wander: 0 });
        break;
      }
      case "snow_plow": {
        const spot = this.findSnowSpot();
        this.helpers.push({ id: shortId("hlp"), kind: "plow", name: viewer.name, ownerId: viewer.id, ownerColor: viewer.color, x: spot.x, y: spot.y, bornAt: now, until: now + 5200, rate: 50_000 / 5.2, mode: "remove", wander: 0 });
        break;
      }
      case "prankster_elf": {
        this.elf = { x: rand(0, 1), y: 0, state: "chasing", until: now + 25_000 };
        this.pushFeed("action", viewer.name, "đã thả YÊU TINH TINH NGHỊCH đuổi theo streamer!", { action, color: viewer.color });
        break;
      }
      case "blizzard": {
        this.blizzardUntil = now + 30_000;
        this.lastBlizzardTick = 0;
        if (this.elf.state === "hidden") this.elf = { x: rand(0, 1), y: 0, state: "chasing", until: now + 25_000 };
        this.pushFeed("action", viewer.name, "đã gọi BÃO TUYẾT trong 30 giây!", { action, color: viewer.color });
        break;
      }
      case "win_plus": {
        this.wins += 1;
        this.addFloater(0.5, 0.15, "+1 TRẬN THẮNG", "#fbbf24");
        this.saveWins(true);
        break;
      }
      case "win_minus": {
        this.wins = Math.max(0, this.wins - 1);
        this.addFloater(0.5, 0.15, "-1 TRẬN THẮNG", "#f87171");
        this.saveWins(true);
        break;
      }
      case "save_snow": {
        if (this.resetAt !== null) {
          this.resetAt = null;
          this.addFloater(0.5, 0.1, "ĐÃ CỨU TUYẾT!", "#4ade80");
        } else {
          this.saveWindowUntil = now + 60_000;
          this.addFloater(0.5, 0.1, "CHẶN RESET TUYẾT 60s", "#4ade80");
        }
        break;
      }
      case "reset_snow": {
        if (this.saveWindowUntil !== null && now < this.saveWindowUntil) {
          this.addFloater(0.5, 0.1, "ĐANG ĐƯỢC CỨU - KHÔNG THỂ RESET", "#f87171");
        } else if (this.resetAt === null) {
          this.resetAt = now + 60_000;
          this.pushFeed("system", viewer.name, "kích hoạt RESET TUYẾT - gửi “Cứu tuyết” trong 60 giây!", { action, color: "#f87171" });
        }
        break;
      }
      case "save_wins": {
        if (this.winResetAt !== null) {
          this.winResetAt = null;
          this.addFloater(0.5, 0.12, "ĐÃ CỨU LẦN THẮNG!", "#4ade80");
        } else {
          this.winSaveWindowUntil = now + 60_000;
          this.addFloater(0.5, 0.12, "CHẶN RESET THẮNG 60s", "#4ade80");
        }
        break;
      }
      case "reset_wins": {
        if (this.winSaveWindowUntil !== null && now < this.winSaveWindowUntil) {
          this.addFloater(0.5, 0.12, "ĐANG ĐƯỢC CỨU - KHÔNG THỂ RESET", "#f87171");
        } else if (this.winResetAt === null) {
          this.winResetAt = now + 60_000;
          this.pushFeed("system", viewer.name, "kích hoạt RESET LẦN THẮNG - 60 giây để cứu!", { action, color: "#f87171" });
        }
        break;
      }
      default:
        break;
    }
  }

  // -------------------------------------------------------------------------
  // Mô phỏng
  // -------------------------------------------------------------------------

  protected step(dt: number, now: number): void {
    if (!this.winsLoaded) {
      this.winsLoaded = true;
      const profile = tikplayStore.loadProfile<SnowProfile>(this.id, "__snow_wins__");
      if (profile) this.wins = profile.wins;
    }

    // Xẻng của streamer.
    if (this.shovel.active && now > this.frozenUntil) {
      const removed = this.removeSnowAt(this.shovel.x, this.shovel.y, SHOVEL_RADIUS, 9000 * dt);
      if (removed > 0) this.trackContribution("__streamer__", this.shovel.ownerName, "#38bdf8", removed, 0);
    }

    // Trợ giúp từ chat.
    for (const helper of this.helpers) {
      helper.wander += dt * 2;
      if (helper.mode === "remove") {
        const removed = this.removeSnowAt(helper.x + Math.sin(helper.wander) * 0.02, helper.y + Math.cos(helper.wander) * 0.02, helper.kind === "plow" ? 0.075 : 0.05, helper.rate * dt);
        this.trackContribution(helper.ownerId, helper.name, helper.ownerColor, removed, 0);
      } else {
        helper.x += dt * 0.2;
        this.addSnowAt(helper.x, helper.y + Math.sin(helper.wander) * 0.05, 0.055, helper.rate * dt);
      }
    }
    this.helpers = this.helpers.filter((helper) => now < helper.until);

    // Bão tuyết: tuyết phủ lại các ô đã dọn cạnh vùng còn tuyết.
    if (now < this.blizzardUntil && now - this.lastBlizzardTick > 240) {
      this.lastBlizzardTick = now;
      for (let i = 0; i < 160; i++) {
        const x = Math.floor(Math.random() * W);
        const y = Math.floor(Math.random() * H);
        const index = y * W + x;
        if (this.grid[index]! > 0.2) continue;
        const neighbor =
          this.grid[Math.min(CELLS - 1, index + 1)]! > 0.35 ||
          this.grid[Math.max(0, index - 1)]! > 0.35 ||
          this.grid[Math.min(CELLS - 1, index + W)]! > 0.35 ||
          this.grid[Math.max(0, index - W)]! > 0.35;
        if (neighbor) this.grid[index] = Math.min(1, this.grid[index]! + 0.04);
      }
    }

    // Yêu tinh tinh nghịch.
    if (this.elf.state === "chasing") {
      const angle = Math.atan2(this.shovel.y - this.elf.y, this.shovel.x - this.elf.x);
      const speed = now < this.blizzardUntil ? 0.19 : 0.15;
      this.elf.x += Math.cos(angle) * speed * dt;
      this.elf.y += Math.sin(angle) * speed * dt;
      if (dist(this.elf.x, this.elf.y, this.shovel.x, this.shovel.y) < 0.045) {
        this.frozenUntil = now + 4000;
        this.elf.state = "fleeing";
        this.elf.until = now + 2500;
        this.addFloater(this.shovel.x, this.shovel.y, "BỊ TRỘM XẺNG 4s!", "#f87171");
      } else if (now > this.elf.until) {
        this.elf.state = "hidden";
      }
    } else if (this.elf.state !== "hidden" && now > this.elf.until) {
      this.elf.state = "hidden";
    }

    // Đếm ngược reset tuyết / lần thắng.
    if (this.resetAt !== null && now >= this.resetAt) {
      this.resetAt = null;
      this.grid.fill(1);
      this.addFloater(0.5, 0.3, "TUYẾT ĐÃ PHỦ LẠI!", "#f87171");
      this.finishRound(now, "CHAT", "đã phủ lại toàn bộ tuyết");
    }
    if (this.winResetAt !== null && now >= this.winResetAt) {
      this.winResetAt = null;
      this.wins = 0;
      this.addFloater(0.5, 0.2, "SỐ LẦN THẮNG VỀ 0!", "#f87171");
      this.saveWins(true);
    }

    const remaining = this.snowSum();
    if (remaining <= UNITS_PER_CELL && this.status === "running" && now - this.startedAt! > 2000) {
      this.wins += 1;
      this.saveWins(true);
      this.addFloater(0.5, 0.3, "DỌN SẠCH! +1 TRẬN THẮNG", "#fbbf24");
      this.finishRound(now, this.shovel.ownerName, "đã dọn sạch 1.000.000 tuyết");
    }

    this.floaters = this.floaters.filter((floater) => now - floater.bornAt < 2200);
  }

  protected leaderboard(): TikplayLeaderboardEntry[] {
    const entries = [...this.contributions.values()].sort((a, b) => b.cleared - a.cleared || a.added - b.added);
    if (entries.length === 0) {
      return [...this.viewers.values()].slice(0, 12).map((viewer, index) => ({
        rank: index + 1,
        id: viewer.id,
        name: viewer.name,
        avatar: viewer.avatar,
        color: viewer.color,
        score: viewer.points,
        detail: `${viewer.actions} hành động`,
        isBot: viewer.isBot || undefined,
      }));
    }
    return entries.slice(0, 12).map((entry, index) => ({
      rank: index + 1,
      id: `contrib_${index}`,
      name: entry.name,
      avatar: null,
      color: entry.color,
      score: Math.round(entry.cleared),
      detail: `Đã dọn ${Math.round(entry.cleared).toLocaleString("vi-VN")} · thêm ${Math.round(entry.added).toLocaleString("vi-VN")} tuyết`,
    }));
  }

  public snapshot(now: number): ShoveTheSnowSnapshot {
    const remaining = this.snowSum();
    const grid: number[] = [];
    for (let i = 0; i < CELLS; i++) grid.push(Math.round(this.grid[i]! * 100) / 100);
    const data: ShoveTheSnowData = {
      gridWidth: W,
      gridHeight: H,
      grid,
      totalSnow: Math.round(remaining),
      targetSnow: SNOW_TARGET,
      clearedPct: Math.round((1 - remaining / SNOW_TARGET) * 1000) / 10,
      shovel: { x: this.shovel.x, y: this.shovel.y, radius: SHOVEL_RADIUS, active: this.shovel.active, ownerName: this.shovel.ownerName },
      helpers: this.helpers.map<SnowHelperView>((helper) => ({
        id: helper.id,
        kind: helper.kind,
        name: helper.name,
        x: helper.x,
        y: helper.y,
        progress: clamp((now - helper.bornAt) / Math.max(1, helper.until - helper.bornAt), 0, 1),
        bornAt: helper.bornAt,
        until: helper.until,
      })),
      elf: { x: this.elf.x, y: this.elf.y, state: this.elf.state, until: this.elf.until },
      blizzardUntil: this.blizzardUntil,
      wins: this.wins,
      resetAt: this.resetAt,
      saveWindowUntil: this.saveWindowUntil,
      winResetAt: this.winResetAt,
      winSaveWindowUntil: this.winSaveWindowUntil,
      frozenUntil: this.frozenUntil,
      floaters: this.floaters.map((floater) => ({
        id: floater.id,
        x: floater.x,
        y: floater.y,
        text: floater.text,
        color: floater.color,
        bornAt: floater.bornAt,
      })),
    };
    return { ...this.commonState(now), game: "shove-the-snow", data };
  }
}
