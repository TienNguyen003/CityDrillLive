import { gameEvents } from "../../lib/events.js";
import { transaction } from "../../db/index.js";
import type { CameraSnapshot } from "./camera.js";
import { CityEngine } from "./city.js";
import { CitizenEngine } from "./citizen.js";
import { defaultGiftValue, giftTierMultiplier, resolveGiftEffect } from "./gifts.js";
import { NpcEngine } from "./npc.js";
import { tileKey } from "./pathfinding.js";
import { MiniworldSaveEngine } from "./save.js";
import { MINIWORLD_SETTINGS } from "./settings.js";
import * as store from "./store.js";
import type { CommandRequest, GiftRequest, LeaderboardItem, MiniworldSettings, PlayerOut } from "./types.js";

/** Tên sự kiện nội bộ mà mọi bản tin broadcast của miniworld phát ra. */
export const MINIWORLD_EVENT = "miniworld:message";

const COMBO_WINDOW_SECONDS = 8;
const COMBO_MAX = 5;
const FESTIVAL_SECONDS = 45;
const DRAGON_PET_SECONDS = 15 * 60;
const HOUSE_MAX_LEVEL = 3;

const monotonic = (): number => performance.now() / 1000;
const isoNow = (): string => new Date().toISOString();
const houseKey = (tileX: number, tileY: number): string => `${tileX},${tileY}`;

const toInt = (value: unknown, fallback: number): number => {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Math.trunc(Number(value));
  return fallback;
};

export interface GiftReward {
  coins: number;
  exp: number;
  popularity: number;
  gems: number;
  level: number | null;
  level_up: number;
  extension_seconds: number;
  kept_npc: string | null;
  combo: number;
  multiplier: number;
  house_level: number | null;
  festival_seconds: number;
  pet_seconds: number;
}

export interface GiftResult {
  ok: boolean;
  message: string;
  effect?: string;
  player?: PlayerOut | null;
  reward?: GiftReward;
}

export interface JoinResult {
  ok: boolean;
  message: string;
  created: boolean;
  player?: PlayerOut;
}

/**
 * Trung tâm điều phối Thế Giới Mini Live (port từ main.py của MiniWorldLive).
 * Giữ vòng lặp game 20Hz, thành phố/NPC/citizen runtime, gift perks, camera director,
 * đồng thời đọc/ghi trạng thái bền vững qua SQLite dùng chung của nền tảng.
 */
export class MiniworldManager {
  public readonly city: CityEngine;
  public readonly npcEngine: NpcEngine;
  public readonly citizens: CitizenEngine;
  public readonly saveEngine: MiniworldSaveEngine;
  public readonly settings: MiniworldSettings;

  private loop: ReturnType<typeof setInterval> | null = null;
  private lastTick = monotonic();
  private lastSaveAt: number | null = null;
  private seeded = false;

  private readonly giftCombo = new Map<string, { count: number; last: number }>();
  private readonly giftTotals = new Map<string, number>();
  private readonly dragonPets = new Map<string, number>();
  private readonly houseLevels = new Map<string, number>();
  private festival = { until: 0, by: "", gift: "" };
  private readonly rateLast = new Map<string, number>();
  private readonly eventQueue: Array<Record<string, unknown>> = [];

  constructor(settings: MiniworldSettings = MINIWORLD_SETTINGS) {
    this.settings = settings;
    this.city = new CityEngine(settings);
    this.npcEngine = new NpcEngine(
      this.city.widthTiles * this.city.tileSize,
      this.city.heightTiles * this.city.tileSize,
      settings.city.maxNpcs,
      this.city.tileSize,
      settings.presence.enabled ? settings.presence.npcIdleSeconds : 0,
    );
    this.npcEngine.setGrid(this.city.buildCollisionGrid());
    this.npcEngine.seedDefaults();
    this.citizens = new CitizenEngine({
      presenceEnabled: settings.presence.enabled,
      idleSeconds: settings.presence.citizenIdleSeconds,
      tileSize: this.city.tileSize,
      widthTiles: this.city.widthTiles,
      heightTiles: this.city.heightTiles,
    });
    this.saveEngine = new MiniworldSaveEngine();
  }

  // ------------------------------------------------------------ vòng đời
  public start(): void {
    if (this.loop) return;
    try {
      this.ensureSeeded();
      this.restoreSnapshot();
    } catch (error) {
      console.error("[miniworld] Không khôi phục được trạng thái ban đầu:", error);
    }
    this.lastTick = monotonic();
    const interval = 1000 / Math.max(5, Math.min(60, this.settings.game.tickRate));
    this.loop = setInterval(() => {
      try {
        this.tick();
      } catch (error) {
        console.error("[miniworld] Game tick failed", error);
      }
    }, interval);
    this.loop.unref?.();
    console.info(`[miniworld] Thế Giới Mini Live đang chạy ở ${this.settings.game.tickRate} TPS.`);
  }

  public stop(): void {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
    this.saveNow();
  }

  public isRunning(): boolean {
    return this.loop !== null;
  }

  private ensureSeeded(): void {
    if (this.seeded) return;
    store.ensureDefaultMap();
    this.seeded = true;
  }

  private restoreSnapshot(): void {
    const snapshot = this.saveEngine.loadLatest();
    const camera = snapshot?.camera;
    if (camera && typeof camera === "object") {
      this.city.camera.restore(camera as Partial<CameraSnapshot>);
    }

    // Khôi phục runtime từ DB: người chơi gần đây, nhà, vương miện quà tặng.
    try {
      const tile = this.city.tileSize;
      for (const row of store.listRecentPlayers(50)) {
        const hasHouse = row.house_tile_x !== null && row.house_tile_y !== null;
        this.citizens.upsert({
          playerId: row.id,
          username: row.username,
          displayName: row.display_name,
          x: hasHouse ? row.house_tile_x! * tile + tile / 2 : 400,
          y: hasHouse ? row.house_tile_y! * tile + tile + 8 : 300,
          direction: "down",
          state: "IDLE",
          houseKey: hasHouse ? houseKey(row.house_tile_x!, row.house_tile_y!) : null,
          level: row.level ?? 1,
          dragonPet: 0,
        });
        this.citizens.touchPresence(row.username);
        if (hasHouse && row.house_level !== null) {
          this.houseLevels.set(houseKey(row.house_tile_x!, row.house_tile_y!), row.house_level);
        }
        // Vương miện quà tặng sống sót qua lần khởi động lại nhờ popularity đã lưu.
        if (row.popularity && row.popularity > 0) {
          this.giftTotals.set(row.username, Math.max(this.giftTotals.get(row.username) ?? 0, row.popularity));
        }
      }
      this.city.state.totalPlayers = store.countPlayers();
      this.city.state.playersOnline = this.citizens.count();
    } catch (error) {
      console.error("[miniworld] Không khôi phục được người chơi gần đây", error);
    }
  }

  private tick(): void {
    const now = monotonic();
    const dt = Math.max(0, Math.min(1, now - this.lastTick));
    this.lastTick = now;

    this.city.tick(dt);

    // Hiện diện: nhân vật rời thành phố nếu lâu không được tặng quà.
    const expiredCitizens = this.citizens.expire(now);
    if (expiredCitizens.length > 0) this.city.state.playersOnline = this.citizens.count();
    const removedNpcs = this.npcEngine.expirePresence(dt);

    // Đếm ngược rồng con đi kèm.
    for (const [username, until] of [...this.dragonPets]) {
      if (until <= now) this.dragonPets.delete(username);
    }
    for (const citizen of this.citizens.all) {
      const until = this.dragonPets.get(citizen.username) ?? 0;
      citizen.dragonPet = until > now ? Math.max(0, until - now) : 0;
    }

    // Chỗ đang chiếm dùng chung cho né va chạm động.
    const occupied = new Set<string>();
    for (const citizen of this.citizens.all) {
      occupied.add(tileKey(Math.floor(citizen.x / this.city.tileSize), Math.floor(citizen.y / this.city.tileSize)));
    }
    for (const npc of this.npcEngine.npcs) {
      occupied.add(tileKey(Math.floor(npc.x / this.city.tileSize), Math.floor(npc.y / this.city.tileSize)));
    }

    const npcs = this.npcEngine.tick(dt, occupied);
    this.citizens.tick(dt, this.npcEngine.grid ?? this.city.buildCollisionGrid(), occupied);

    this.broadcast({
      type: "tick",
      server_time: isoNow(),
      city: this.city.snapshot(),
      camera: this.city.camera.snapshot(),
      npcs,
      citizens: this.citizens.snapshot(),
      stats: {
        players_online: this.citizens.count(),
        total_players: this.city.state.totalPlayers,
      },
      gift_king: this.giftKing(),
      festival: this.festivalSnapshot(now),
    });

    if (expiredCitizens.length > 0) {
      const names = expiredCitizens.map((citizen) => citizen.displayName).join(", ");
      const message = `${names} đã rời thành phố vì lâu không tặng quà. Tặng quà để giữ nhân vật ở lại!`;
      this.city.setAnnouncement(message);
      this.broadcast({ type: "citizens", citizens: this.citizens.snapshot() });
      this.broadcast({ type: "announcement", message, event: "leave" });
    }
    if (removedNpcs.length > 0) {
      const names = removedNpcs.map((npc) => npc.name).join(", ");
      const message = `${names} đã rời thành phố vì lâu không được tặng quà.`;
      this.city.setAnnouncement(message);
      this.broadcast({ type: "announcement", message, event: "leave" });
    }

    // Autosave định kỳ + đồng bộ vị trí citizen xuống DB.
    const nowMs = Date.now();
    if (this.lastSaveAt === null || nowMs - this.lastSaveAt >= this.settings.game.autosaveSeconds * 1000) {
      this.saveNow();
      this.lastSaveAt = nowMs;
      this.syncCitizensToDb();
    }
  }

  private broadcast(message: Record<string, unknown>): void {
    gameEvents.emitEvent(MINIWORLD_EVENT, message);
  }

  // ------------------------------------------------------------ snapshot công khai
  public getHello(): Record<string, unknown> {
    return {
      type: "hello",
      server_time: isoNow(),
      map: this.city.getMapState(),
      city: this.city.snapshot(),
      camera: this.city.camera.snapshot(),
      npcs: this.npcEngine.snapshot(),
      citizens: this.citizens.snapshot(),
      db: { ok: true, message: "SQLite connection OK" },
      gift_king: this.giftKing(),
      festival: this.festivalSnapshot(monotonic()),
      houses: this.housesObject(),
    };
  }

  public getMapState(): Record<string, unknown> {
    return this.city.getMapState();
  }

  public getState(): Record<string, unknown> {
    return {
      server_time: isoNow(),
      city: this.city.snapshot(),
      camera: this.city.camera.snapshot(),
      npcs: this.npcEngine.snapshot(),
      citizens: this.citizens.snapshot(),
      leaderboard: [],
      db: { ok: true, message: "SQLite connection OK" },
      settings: {
        title: this.settings.game.title,
        version: this.settings.game.version,
      },
    };
  }

  public getCameraZones(): Record<string, unknown> {
    return {
      zones: this.city.zones.map((zone) => ({ key: zone.key, name: zone.name })),
      active_zone: this.city.state.activeZone,
    };
  }

  public focusZone(zoneKey: string): Record<string, unknown> | null {
    const camera = this.city.focusZone(zoneKey);
    if (!camera) return null;
    this.broadcast({ type: "camera_focus", camera, zone: zoneKey });
    return { ok: true, camera, zone: zoneKey };
  }

  public resumeAutoCamera(): Record<string, unknown> {
    const camera = this.city.camera.resumeAuto();
    this.broadcast({ type: "camera_mode", camera });
    return { ok: true, camera };
  }

  public getLeaderboard(): Record<string, unknown> {
    try {
      this.ensureSeeded();
      return { ok: true, items: store.topPlayers(10) };
    } catch (error) {
      console.error("[miniworld] Leaderboard failed", error);
      return { ok: false, items: [], message: "Cơ sở dữ liệu chưa sẵn sàng" };
    }
  }

  public getPlayers(): Record<string, unknown> {
    try {
      this.ensureSeeded();
      const items = store.listPlayers(100).map((player) => store.makePlayerOut(player));
      return { ok: true, items, total: items.length };
    } catch (error) {
      console.error("[miniworld] Players failed", error);
      return { ok: false, items: [], message: "Cơ sở dữ liệu chưa sẵn sàng" };
    }
  }

  /** Xử lý message từ client Socket.IO (ping / focus_zone). Trả về phản hồi trực tiếp nếu có. */
  public handleClientMessage(message: Record<string, unknown>): Record<string, unknown> | null {
    if (message.type === "ping") return { type: "pong", server_time: isoNow() };
    if (message.type === "focus_zone" && typeof message.zone === "string") {
      const camera = this.city.focusZone(message.zone);
      if (camera) this.broadcast({ type: "camera_focus", camera, zone: message.zone });
    }
    return null;
  }

  // ------------------------------------------------------------ join / command
  public handleJoin(username: string, displayName?: string, source = "mock"): JoinResult {
    const uname = username.trim().toLowerCase();
    if (uname.length < 2) return { ok: false, message: "Username không hợp lệ.", created: false };
    try {
      this.ensureSeeded();
    } catch (error) {
      console.error("[miniworld] DB chưa sẵn sàng cho join", error);
      return { ok: false, message: "Cơ sở dữ liệu chưa sẵn sàng. Hãy chạy migration.", created: false };
    }

    let joined: { player: store.PlayerRow; created: boolean; house: store.HouseRow | null };
    try {
      joined = transaction(() => {
        const playerResult = store.getOrCreatePlayer(uname, displayName);
        const zoneId = store.getZoneIdByKey("residential");
        const house = store.assignHouse(playerResult.player.id, zoneId);
        this.houseLevels.set(houseKey(house.tile_x, house.tile_y), house.level);
        const liveEvent = store.logLiveEvent(uname, playerResult.created ? "join" : "chat", "!join", {
          created: playerResult.created,
          source,
        });
        store.logGameEvent(playerResult.created ? "player_join" : "player_return", source, playerResult.player.id, {
          username: uname,
          house_id: house.id,
          live_event_id: liveEvent.id,
        });
        store.touchPlayerSeen(playerResult.player.id);
        return { player: playerResult.player, created: playerResult.created, house };
      });
    } catch (error) {
      if (error instanceof Error && error.message === "CITY_FULL") {
        return { ok: false, message: "Thành phố đã đầy nhà. Hãy mở rộng khu dân cư.", created: false };
      }
      console.error("[miniworld] Join failed", error);
      return { ok: false, message: "Lỗi hệ thống khi xử lý !join.", created: false };
    }

    const playerOut = store.makePlayerOut(joined.player);
    try {
      this.city.state.totalPlayers = store.countPlayers();
    } catch {
      if (joined.created) this.city.state.totalPlayers += 1;
    }

    // Đặt/refresh citizen trong runtime.
    const spawnX = (playerOut.house_tile_x ?? 10) * this.city.tileSize + this.city.tileSize / 2;
    const spawnY = (playerOut.house_tile_y ?? 10) * this.city.tileSize + this.city.tileSize + 8;
    this.citizens.upsert({
      playerId: playerOut.id,
      username: playerOut.username,
      displayName: playerOut.display_name,
      x: spawnX,
      y: spawnY,
      direction: "down",
      state: "IDLE",
      houseKey: `${playerOut.house_tile_x},${playerOut.house_tile_y}`,
      level: playerOut.level,
      dragonPet: 0,
    });
    this.citizens.touchPresence(playerOut.username);
    this.city.state.playersOnline = this.citizens.count();

    const message = joined.created
      ? `${playerOut.display_name} đã gia nhập thành phố!`
      : `${playerOut.display_name} đã quay lại thành phố!`;
    this.city.setAnnouncement(message);
    this.broadcast({ type: "announcement", message, event: "join", player: playerOut });
    this.broadcast({ type: "citizens", citizens: this.citizens.snapshot() });
    this.broadcast({ type: "houses", levels: this.housesObject() });
    if (playerOut.house_tile_x !== null && playerOut.house_tile_y !== null) {
      const camera = this.city.camera.focus(
        playerOut.house_tile_x * this.city.tileSize + this.city.tileSize,
        playerOut.house_tile_y * this.city.tileSize + this.city.tileSize,
        1.3,
        `Nhà của ${playerOut.display_name}`,
      );
      this.broadcast({ type: "camera_focus", camera, zone: "residential" });
    }
    return { ok: true, message, created: joined.created, player: playerOut };
  }

  public handleCommand(input: CommandRequest): Record<string, unknown> {
    const command = input.command.trim().toLowerCase();
    const username = input.username.trim();
    const uname = username.toLowerCase();

    if (command === "!help") return { ok: true, message: "Lệnh: !join !home !top !rank !city !help" };
    if (command === "!city") {
      const zone = this.city.getZone(this.city.state.activeZone);
      return {
        ok: true,
        message: `Thành phố: ${this.city.state.totalPlayers} cư dân. Khu vực: ${zone?.name ?? this.city.state.activeZone}. Trạng thái: ${this.city.state.status}`,
      };
    }
    if (command === "!join") {
      return this.handleJoin(username, username, input.source ?? "mock") as unknown as Record<string, unknown>;
    }

    if (command.startsWith("!focus ")) {
      const key = command.slice("!focus ".length).trim();
      const camera = this.city.focusZone(key);
      if (!camera) return { ok: false, message: `Không tìm thấy khu vực: ${key}` };
      this.broadcast({ type: "camera_focus", camera, zone: key });
      return { ok: true, message: `Đã chuyển camera tới ${key}`, camera };
    }

    if (command === "!home" || command === "!rank" || command === "!top") {
      let player: store.PlayerRow | undefined;
      try {
        this.ensureSeeded();
        player = store.getPlayerByUsername(uname);
      } catch (error) {
        console.error("[miniworld] Command DB failed", error);
        return { ok: false, message: "Cơ sở dữ liệu chưa sẵn sàng." };
      }
      if (!player) return { ok: false, message: "Bạn chưa tham gia. Gõ !join để vào thành phố." };
      const out = store.makePlayerOut(player);
      if (command === "!home") {
        if (out.house_tile_x === null || out.house_tile_y === null) return { ok: false, message: "Bạn chưa có nhà." };
        const camera = this.city.camera.focus(
          out.house_tile_x * this.city.tileSize + this.city.tileSize,
          out.house_tile_y * this.city.tileSize + this.city.tileSize,
          1.4,
          `Nhà của ${out.display_name}`,
        );
        this.broadcast({ type: "camera_focus", camera, zone: "residential" });
        return {
          ok: true,
          message: `Nhà của ${out.display_name}: cấp ${out.house_level}, vị trí (${out.house_tile_x},${out.house_tile_y}).`,
          player: out,
        };
      }
      if (command === "!rank") {
        return {
          ok: true,
          message: `${out.display_name} - Lv.${out.level} | EXP ${out.exp} | Coins ${out.coins}`,
          player: out,
        };
      }
      const top: LeaderboardItem[] = store.topPlayers(10);
      return { ok: true, message: "Top cư dân", top };
    }

    return { ok: false, message: `Lệnh chưa hỗ trợ: ${command}` };
  }

  // ------------------------------------------------------------ quà tặng
  public handleGift(input: GiftRequest): GiftResult {
    const uname = input.username.trim().toLowerCase();
    if (!uname) return { ok: false, message: "Username không hợp lệ." };
    const giftName = input.gift_name.trim() || "Gift";
    const quantity = Math.max(1, Math.trunc(input.quantity || 1));
    let value = Math.max(0, Math.trunc(input.gift_value || 0));

    let mapping: Record<string, Record<string, unknown>> = {};
    try {
      this.ensureSeeded();
      mapping = store.getGiftMapping();
    } catch {
      mapping = {};
    }
    const cfg: Record<string, unknown> = mapping[giftName.toLowerCase()] ?? mapping[giftName] ?? {};
    const catalogValue = defaultGiftValue(giftName);
    if (catalogValue !== null) value = Math.max(value, catalogValue);
    value = toInt(cfg.value, value);
    let effect = typeof cfg.effect === "string" ? cfg.effect : "";
    if (!effect) effect = resolveGiftEffect(value, quantity);

    // Phần thưởng tăng theo giá trị quà và tier để người xem thấy tặng quà có ý nghĩa.
    const tierMultiplier = giftTierMultiplier(effect);
    let coinGain = toInt(cfg.coins, Math.max(1, Math.round((value * 2 + quantity * 2) * tierMultiplier)));
    let expGain = toInt(cfg.exp, Math.max(1, Math.round((value + quantity * 2) * tierMultiplier)));
    let popularityGain = toInt(cfg.popularity, Math.max(1, Math.round((Math.floor(value / 10) + quantity) * tierMultiplier)));
    const gemGain = toInt(cfg.gems, effect === "large" ? Math.floor(value / 100) : 0);

    // Quà liên tiếp tạo combo nhân thưởng.
    const { combo, multiplier } = this.comboFor(uname);
    if (multiplier > 1) {
      coinGain = Math.round(coinGain * multiplier);
      expGain = Math.round(expGain * multiplier);
      popularityGain = Math.round(popularityGain * multiplier);
    }

    let playerOut: PlayerOut | null = null;
    let levelUp = 0;
    let newLevel: number | null = null;
    let bonusCoins = 0;
    let houseGain = 0;
    let houseLevelNow: number | null = null;

    try {
      this.ensureSeeded();
      const dbResult = transaction(() => {
        let player = store.getPlayerByUsername(uname);
        if (!player) player = store.createPlayer(uname, uname);
        const score = store.getScore(player.id);
        const economy = store.getEconomy(player.id);
        const house = store.getHouseByPlayer(player.id);
        const safeExp = Math.max(1, expGain);
        const safeCoins = Math.max(1, coinGain);

        let newLevelLocal: number | null = null;
        let levelUpLocal = 0;
        let bonusCoinsLocal = 0;
        let houseGainLocal = 0;
        let houseLevelLocal: number | null = null;

        if (score) {
          const oldLevel = score.level;
          const exp = score.exp + safeExp;
          const level = 1 + Math.floor(exp / 100);
          store.updateScore(player.id, level, exp, score.popularity + popularityGain, score.total_actions + 1);
          newLevelLocal = level;
          levelUpLocal = Math.max(0, level - oldLevel);
          bonusCoinsLocal = levelUpLocal * 100;
        }
        if (economy) {
          store.updateEconomy(
            player.id,
            economy.coins + safeCoins + bonusCoinsLocal,
            economy.gems + gemGain,
            economy.total_earned + safeCoins + bonusCoinsLocal,
          );
        }
        if (house) {
          // Quà lớn (hoặc lên cấp mạnh) sẽ nâng cấp nhà trên bản đồ.
          const wantGain = effect === "large" ? 1 : levelUpLocal >= 2 ? 1 : 0;
          let level = house.level;
          if (wantGain > 0 && level < HOUSE_MAX_LEVEL) {
            level = Math.min(HOUSE_MAX_LEVEL, level + wantGain);
            store.updateHouseLevel(house.id, level);
            this.houseLevels.set(houseKey(house.tile_x, house.tile_y), level);
            houseGainLocal = wantGain;
          }
          houseLevelLocal = level;
        }

        const liveEvent = store.logLiveEvent(uname, "gift", giftName, {
          gift_name: giftName,
          qty: quantity,
          value,
          effect,
          level_up: levelUpLocal,
        });
        store.recordGiftHistory({
          liveEventId: liveEvent.id,
          playerId: player.id,
          username: uname,
          giftName,
          giftValue: value,
          quantity,
          effectKey: effect,
        });
        store.logGameEvent("gift_received", "mock", player.id, {
          gift_name: giftName,
          qty: quantity,
          value,
          effect,
          coins: safeCoins + bonusCoinsLocal,
          exp: safeExp,
          level_up: levelUpLocal,
        });
        store.touchPlayerSeen(player.id);
        return {
          playerOut: store.makePlayerOut(player),
          newLevel: newLevelLocal,
          levelUp: levelUpLocal,
          bonusCoins: bonusCoinsLocal,
          houseGain: houseGainLocal,
          houseLevelNow: houseLevelLocal,
        };
      });

      playerOut = dbResult.playerOut;
      newLevel = dbResult.newLevel;
      levelUp = dbResult.levelUp;
      bonusCoins = dbResult.bonusCoins;
      houseGain = dbResult.houseGain;
      houseLevelNow = dbResult.houseLevelNow;
    } catch (error) {
      console.error("[miniworld] Gift handling failed", error);
      return { ok: false, message: "Lỗi xử lý quà tặng." };
    }

    if (newLevel !== null) {
      const citizen = this.citizens.get(uname);
      if (citizen) citizen.level = newLevel;
    }

    // Gift perks: đại tiệc thành phố + rồng con cho quà lớn.
    const now = monotonic();
    this.giftTotals.set(uname, (this.giftTotals.get(uname) ?? 0) + value);
    const bigGift = effect === "large" || value >= 100;
    let festivalSeconds = 0;
    if (bigGift) {
      this.festival.until = Math.max(this.festival.until, now) + FESTIVAL_SECONDS;
      this.festival.by = uname;
      this.festival.gift = giftName;
      festivalSeconds = Math.floor(this.festival.until - now);
      this.dragonPets.set(uname, Math.max(this.dragonPets.get(uname) ?? 0, now) + DRAGON_PET_SECONDS);
    }

    // Quà giữ nhân vật của người tặng (và NPC gần nhất) ở thành phố lâu hơn.
    const tierExtension = (this.settings.presence.giftExtensionSeconds[effect] ?? 0) * Math.min(2, multiplier);
    const totalExtension = tierExtension + levelUp * 60;
    let keptNpc: string | null = null;
    if (this.settings.presence.enabled) {
      const sender = this.citizens.get(uname);
      if (sender) this.citizens.touchPresence(uname, totalExtension, now);
      const anchorX = sender?.x ?? this.city.camera.state.targetX;
      const anchorY = sender?.y ?? this.city.camera.state.targetY;
      const npc = this.npcEngine.refreshPresence(anchorX, anchorY, tierExtension);
      if (npc) keptNpc = npc.name;
      else if (this.settings.presence.spawnNpcOnEmpty) keptNpc = this.npcEngine.spawnWanderer(anchorX, anchorY)?.name ?? null;
    }

    const reward: GiftReward = {
      coins: coinGain + bonusCoins,
      exp: expGain,
      popularity: popularityGain,
      gems: gemGain,
      level: newLevel,
      level_up: levelUp,
      extension_seconds: Math.trunc(totalExtension),
      kept_npc: keptNpc,
      combo,
      multiplier,
      house_level: houseLevelNow,
      festival_seconds: festivalSeconds,
      pet_seconds: Math.trunc(Math.max(0, (this.dragonPets.get(uname) ?? 0) - now)),
    };

    let rewardBits = `+${reward.coins} xu, +${expGain} EXP`;
    if (gemGain) rewardBits += `, +${gemGain} gem`;
    let message = `${uname} tặng ${giftName} x${quantity}! (${effect}) ${rewardBits}`;
    if (combo > 1) message += ` 🔥 Combo x${combo}!`;
    if (levelUp) message += ` 🎉 Lên cấp ${newLevel}!`;
    if (festivalSeconds) message += " 🎆 Mở đại tiệc thành phố!";

    this.city.setAnnouncement(message);
    this.broadcast({
      type: "gift",
      message,
      username: uname,
      gift_name: giftName,
      quantity,
      value,
      effect,
      player: playerOut,
      reward,
    });
    this.broadcast({ type: "announcement", message });
    if (levelUp) {
      this.broadcast({ type: "level_up", username: uname, level: newLevel, message: `🎉 ${uname} lên cấp ${newLevel}!` });
    }
    if (festivalSeconds) {
      this.broadcast({ type: "festival", by: uname, gift_name: giftName, seconds: festivalSeconds });
    }
    if (houseGain) {
      this.broadcast({ type: "houses", levels: this.housesObject() });
    }

    return { ok: true, message, effect, player: playerOut, reward };
  }

  private comboFor(username: string): { combo: number; multiplier: number } {
    const now = monotonic();
    let record = this.giftCombo.get(username);
    if (record && now - record.last <= COMBO_WINDOW_SECONDS) {
      record.count = Math.min(COMBO_MAX, record.count + 1);
    } else {
      record = { count: 1, last: now };
      this.giftCombo.set(username, record);
    }
    record.last = now;
    return { combo: record.count, multiplier: 1 + (record.count - 1) * 0.5 };
  }

  private giftKing(): string | null {
    let best: string | null = null;
    let bestValue = Number.NEGATIVE_INFINITY;
    for (const [username, value] of this.giftTotals) {
      if (value > bestValue) {
        bestValue = value;
        best = username;
      }
    }
    return best;
  }

  private festivalSnapshot(now: number): Record<string, unknown> | null {
    const seconds = Math.floor(this.festival.until - now);
    if (seconds <= 0) return null;
    return { by: this.festival.by, gift_name: this.festival.gift, seconds };
  }

  private housesObject(): Record<string, number> {
    return Object.fromEntries(this.houseLevels);
  }

  // ------------------------------------------------------------ intake livestream
  public handleLiveEvent(payload: Record<string, unknown>): Record<string, unknown> {
    const eventType = String(payload.event_type ?? "chat").toLowerCase();
    const username = String(payload.username ?? "").trim();
    if (!username) return { ok: false, message: "username required" };
    // Giới hạn tần suất đơn giản.
    if (this.rateLimited(`${eventType}:${username.toLowerCase()}`, 0.8)) {
      return { ok: false, message: "Rate limited. Vui lòng chờ." };
    }
    if (this.eventQueue.length < 1000) {
      this.eventQueue.push({ ts: isoNow(), event_type: eventType, username, payload });
    }

    if (eventType === "gift") {
      const quantity = Number(payload.quantity ?? 1);
      const giftValue = Number(payload.gift_value ?? 0);
      return this.handleGift({
        username,
        gift_name: String(payload.gift_name ?? "Gift"),
        quantity: Number.isFinite(quantity) ? quantity : 1,
        gift_value: Number.isFinite(giftValue) ? giftValue : 0,
      }) as unknown as Record<string, unknown>;
    }
    const message = String(payload.message ?? "").trim();
    if (message.startsWith("!")) {
      return this.handleCommand({ username, command: message, source: "live-intake" });
    }
    return { ok: true, message: "ignored" };
  }

  private rateLimited(key: string, minIntervalSec: number): boolean {
    const now = monotonic();
    const last = this.rateLast.get(key);
    if (last !== undefined && now - last < minIntervalSec) return true;
    this.rateLast.set(key, now);
    return false;
  }

  // ------------------------------------------------------------ admin
  public pause(): Record<string, unknown> {
    this.city.state.status = "paused";
    return { ok: true, status: this.city.state.status };
  }

  public resume(): Record<string, unknown> {
    this.city.state.status = "running";
    return { ok: true, status: this.city.state.status };
  }

  public saveNow(): Record<string, unknown> {
    try {
      this.ensureSeeded();
      const saved = this.saveEngine.saveSnapshot(this.snapshotPayload());
      return { ok: true, ...saved };
    } catch (error) {
      console.error("[miniworld] Save failed", error);
      return { ok: false, message: "Lưu snapshot thất bại." };
    }
  }

  private snapshotPayload(): Record<string, unknown> {
    return {
      city: this.city.snapshot(),
      camera: this.city.camera.snapshot(),
      npcs: this.npcEngine.snapshot(),
      citizens: this.citizens.snapshot(),
    };
  }

  private syncCitizensToDb(): void {
    try {
      transaction(() => {
        for (const citizen of this.citizens.all) {
          store.syncCharacter(citizen.playerId, citizen.x, citizen.y, citizen.direction, citizen.state);
        }
      });
    } catch (error) {
      console.error("[miniworld] Không đồng bộ được vị trí citizen", error);
    }
  }

  public adminPlayers(limit = 200): Record<string, unknown> {
    try {
      this.ensureSeeded();
      return { ok: true, items: store.listPlayers(limit).map((player) => store.makePlayerOut(player)) };
    } catch (error) {
      console.error("[miniworld] Admin players failed", error);
      return { ok: false, items: [] };
    }
  }

  public adminHouses(): Record<string, unknown> {
    try {
      this.ensureSeeded();
      return { ok: true, items: store.listHouseDetails() };
    } catch (error) {
      console.error("[miniworld] Admin houses failed", error);
      return { ok: false, items: [] };
    }
  }

  public adminQueue(): Record<string, unknown> {
    return { ok: true, size: this.eventQueue.length, recent_limit_keys: this.rateLast.size };
  }

  public getSettings(): Record<string, unknown> {
    try {
      this.ensureSeeded();
      const items = store.getSettingRows().map((row) => ({
        key: row.key,
        value: row.value,
        value_type: row.value_type,
        description: row.description,
      }));
      return { ok: true, items };
    } catch (error) {
      console.error("[miniworld] Admin settings failed", error);
      return { ok: false, items: [] };
    }
  }

  public setSetting(key: string, value: string, valueType = "string", description?: string | null): Record<string, unknown> {
    this.ensureSeeded();
    store.upsertSetting(key, value, valueType, description);
    return { ok: true };
  }
}

export const miniworldManager = new MiniworldManager();
