import { all, one, parseJson, run, toJson, transaction } from "../../db/index.js";
import { DEFAULT_BUILDINGS, DEFAULT_ZONES } from "./city.js";
import type { LeaderboardItem, PlayerOut } from "./types.js";

export interface PlayerRow {
  id: number;
  username: string;
  display_name: string;
  platform: string;
  is_active: number;
  last_seen_at: number | null;
  joined_at: number;
  created_at: number;
  updated_at: number;
}

export interface HouseRow {
  id: number;
  player_id: number;
  zone_id: number | null;
  house_type: string;
  level: number;
  tile_x: number;
  tile_y: number;
  skin_key: string;
  is_active: number;
  created_at: number;
  updated_at: number;
}

export interface ScoreRow {
  id: number;
  player_id: number;
  level: number;
  exp: number;
  popularity: number;
  total_actions: number;
  created_at: number;
  updated_at: number;
}

export interface EconomyRow {
  id: number;
  player_id: number;
  coins: number;
  gems: number;
  total_earned: number;
  total_spent: number;
  created_at: number;
  updated_at: number;
}

export interface LiveSessionRow {
  id: number;
  platform: string;
  session_key: string;
  status: string;
  started_at: number | null;
  ended_at: number | null;
  meta: string | null;
  created_at: number;
  updated_at: number;
}

export interface LiveEventRow {
  id: number;
  session_id: number | null;
  platform: string;
  external_event_id: string | null;
  event_type: string;
  username: string | null;
  message: string | null;
  payload: string | null;
  processed: number;
  created_at: number;
  updated_at: number;
}

export interface GameSettingRow {
  id: number;
  key: string;
  value: string;
  value_type: string;
  description: string | null;
  created_at: number;
  updated_at: number;
}

export interface HouseDetail {
  id: number;
  player: string | null;
  level: number;
  tile_x: number;
  tile_y: number;
  skin_key: string;
}

export const HOUSE_SKINS = ["house_lv1_a", "house_lv1_b", "house_lv1_c"];

/** 12 lô nhà cố định trong khu dân cư (8 lô gốc + hàng mở rộng). */
const HOUSE_SLOTS: Array<[number, number]> = [
  [4, 5], [8, 5], [12, 5], [16, 5],
  [4, 9], [8, 9], [12, 9], [16, 9],
  [4, 13], [8, 13], [12, 13], [16, 13],
];

const nowMs = (): number => Date.now();

/** Seed bản đồ mặc định (zone + building) nếu DB còn trống. */
export const ensureDefaultMap = (): void => {
  const existing = one<{ id: number }>("SELECT id FROM map_zones LIMIT 1");
  if (existing) return;
  const now = nowMs();
  transaction(() => {
    const zoneIds = new Map<string, number>();
    for (const zone of DEFAULT_ZONES) {
      const result = run(
        `INSERT INTO map_zones (key, name, zone_type, x, y, width, height, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        zone.key,
        zone.name,
        zone.zone_type,
        zone.x,
        zone.y,
        zone.width,
        zone.height,
        now,
        now,
      );
      zoneIds.set(zone.key, result.lastInsertRowid);
    }
    const zoneByType: Record<string, string | undefined> = {
      shop: "commercial",
      market: "commercial",
      farm: "farm",
      field: "farm",
      decor: undefined,
      house_slot: "residential",
    };
    for (const building of DEFAULT_BUILDINGS) {
      const zoneKey = zoneByType[building.building_type];
      const zoneId = zoneKey ? zoneIds.get(zoneKey) ?? null : null;
      run(
        `INSERT INTO buildings (zone_id, key, name, building_type, tile_x, tile_y, width, height, skin_key, is_active, meta, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, ?, ?)`,
        zoneId,
        building.key,
        building.name,
        building.building_type,
        building.tile_x,
        building.tile_y,
        building.width,
        building.height,
        building.skin_key,
        now,
        now,
      );
    }
  });
};

export const getPlayerByUsername = (username: string): PlayerRow | undefined =>
  one<PlayerRow>("SELECT * FROM players WHERE username = ?", username.trim().toLowerCase());

export const getPlayerById = (id: number): PlayerRow | undefined =>
  one<PlayerRow>("SELECT * FROM players WHERE id = ?", id);

export const createPlayer = (username: string, displayName?: string): PlayerRow => {
  const uname = username.trim().toLowerCase();
  const display = (displayName ?? username).trim() || uname;
  const now = nowMs();
  const result = run(
    `INSERT INTO players (username, display_name, platform, is_active, last_seen_at, joined_at, created_at, updated_at)
     VALUES (?, ?, 'tiktok', 1, NULL, ?, ?, ?)`,
    uname,
    display,
    now,
    now,
    now,
  );
  const playerId = result.lastInsertRowid;
  run(
    `INSERT INTO characters (player_id, name, skin_key, hair_style, outfit_color, direction, state, x, y, speed, created_at, updated_at)
     VALUES (?, ?, 'default', 'short', 'blue', 'down', 'IDLE', 0, 0, 60, ?, ?)`,
    playerId,
    display,
    now,
    now,
  );
  run(
    "INSERT INTO player_scores (player_id, level, exp, popularity, total_actions, created_at, updated_at) VALUES (?, 1, 0, 0, 0, ?, ?)",
    playerId,
    now,
    now,
  );
  run(
    "INSERT INTO player_economy (player_id, coins, gems, total_earned, total_spent, created_at, updated_at) VALUES (?, 100, 0, 100, 0, ?, ?)",
    playerId,
    now,
    now,
  );
  const player = getPlayerById(playerId);
  if (!player) throw new Error("Không tạo được người chơi.");
  return player;
};

export const getOrCreatePlayer = (username: string, displayName?: string): { player: PlayerRow; created: boolean } => {
  const existing = getPlayerByUsername(username);
  if (existing) return { player: existing, created: false };
  return { player: createPlayer(username, displayName), created: true };
};

export const countPlayers = (): number => one<{ c: number }>("SELECT COUNT(*) AS c FROM players")?.c ?? 0;

export const listPlayers = (limit = 100): PlayerRow[] =>
  all<PlayerRow>("SELECT * FROM players ORDER BY created_at DESC LIMIT ?", limit);

export interface RecentPlayerRow {
  id: number;
  username: string;
  display_name: string;
  house_tile_x: number | null;
  house_tile_y: number | null;
  house_level: number | null;
  level: number | null;
  popularity: number | null;
}

/** 50 người chơi gần nhất kèm nhà và điểm, dùng để khôi phục runtime khi khởi động. */
export const listRecentPlayers = (limit = 50): RecentPlayerRow[] =>
  all<RecentPlayerRow>(
    `SELECT p.id, p.username, p.display_name,
            h.tile_x AS house_tile_x, h.tile_y AS house_tile_y, h.level AS house_level,
            s.level, s.popularity
     FROM players p
     LEFT JOIN houses h ON h.player_id = p.id
     LEFT JOIN player_scores s ON s.player_id = p.id
     ORDER BY p.created_at DESC
     LIMIT ?`,
    limit,
  );

export const getScore = (playerId: number): ScoreRow | undefined =>
  one<ScoreRow>("SELECT * FROM player_scores WHERE player_id = ?", playerId);

export const getEconomy = (playerId: number): EconomyRow | undefined =>
  one<EconomyRow>("SELECT * FROM player_economy WHERE player_id = ?", playerId);

export const getHouseByPlayer = (playerId: number): HouseRow | undefined =>
  one<HouseRow>("SELECT * FROM houses WHERE player_id = ?", playerId);

export const updateScore = (playerId: number, level: number, exp: number, popularity: number, totalActions: number): void => {
  run(
    "UPDATE player_scores SET level = ?, exp = ?, popularity = ?, total_actions = ?, updated_at = ? WHERE player_id = ?",
    level,
    exp,
    popularity,
    totalActions,
    nowMs(),
    playerId,
  );
};

export const updateEconomy = (playerId: number, coins: number, gems: number, totalEarned: number): void => {
  run(
    "UPDATE player_economy SET coins = ?, gems = ?, total_earned = ?, updated_at = ? WHERE player_id = ?",
    coins,
    gems,
    totalEarned,
    nowMs(),
    playerId,
  );
};

export const updateHouseLevel = (houseId: number, level: number): void => {
  run("UPDATE houses SET level = ?, updated_at = ? WHERE id = ?", level, nowMs(), houseId);
};

export const makePlayerOut = (player: PlayerRow): PlayerOut => {
  const score = getScore(player.id);
  const economy = getEconomy(player.id);
  const house = getHouseByPlayer(player.id);
  return {
    id: player.id,
    username: player.username,
    display_name: player.display_name,
    level: score?.level ?? 1,
    exp: score?.exp ?? 0,
    coins: economy?.coins ?? 0,
    house_level: house?.level ?? null,
    house_tile_x: house?.tile_x ?? null,
    house_tile_y: house?.tile_y ?? null,
  };
};

export const findNextHouseSlot = (): { tileX: number; tileY: number; skin: string } => {
  const occupied = new Set(all<{ tile_x: number; tile_y: number }>("SELECT tile_x, tile_y FROM houses").map((row) => `${row.tile_x},${row.tile_y}`));
  for (let index = 0; index < HOUSE_SLOTS.length; index++) {
    const slot = HOUSE_SLOTS[index]!;
    if (!occupied.has(`${slot[0]},${slot[1]}`)) {
      return { tileX: slot[0], tileY: slot[1], skin: HOUSE_SKINS[index % HOUSE_SKINS.length]! };
    }
  }
  throw new Error("CITY_FULL");
};

export const assignHouse = (playerId: number, zoneId: number | null): HouseRow => {
  const existing = getHouseByPlayer(playerId);
  if (existing) return existing;
  const slot = findNextHouseSlot();
  const now = nowMs();
  run(
    `INSERT INTO houses (player_id, zone_id, house_type, level, tile_x, tile_y, skin_key, is_active, created_at, updated_at)
     VALUES (?, ?, 'starter', 1, ?, ?, ?, 1, ?, ?)`,
    playerId,
    zoneId,
    slot.tileX,
    slot.tileY,
    slot.skin,
    now,
    now,
  );
  const house = getHouseByPlayer(playerId);
  if (!house) throw new Error("Không tạo được nhà.");
  return house;
};

export const listHouseDetails = (): HouseDetail[] =>
  all<HouseDetail>(
    `SELECT h.id, p.username AS player, h.level, h.tile_x, h.tile_y, h.skin_key
     FROM houses h LEFT JOIN players p ON p.id = h.player_id
     ORDER BY h.id ASC`,
  );

export const getZoneIdByKey = (key: string): number | null =>
  one<{ id: number }>("SELECT id FROM map_zones WHERE key = ?", key)?.id ?? null;

const ensureLiveSession = (): LiveSessionRow => {
  const sessionKey = "local-mock-session";
  const existing = one<LiveSessionRow>("SELECT * FROM live_sessions WHERE session_key = ?", sessionKey);
  if (existing) return existing;
  const now = nowMs();
  const result = run(
    `INSERT INTO live_sessions (platform, session_key, status, started_at, ended_at, meta, created_at, updated_at)
     VALUES ('tiktok', ?, 'active', ?, NULL, ?, ?, ?)`,
    sessionKey,
    now,
    toJson({ mode: "mock" }),
    now,
    now,
  );
  const created = one<LiveSessionRow>("SELECT * FROM live_sessions WHERE id = ?", result.lastInsertRowid);
  if (!created) throw new Error("Không tạo được phiên live.");
  return created;
};

export const logLiveEvent = (
  username: string,
  eventType: string,
  message = "",
  payload: Record<string, unknown> = {},
): LiveEventRow => {
  const session = ensureLiveSession();
  const now = nowMs();
  const result = run(
    `INSERT INTO live_events (session_id, platform, external_event_id, event_type, username, message, payload, processed, created_at, updated_at)
     VALUES (?, 'tiktok', NULL, ?, ?, ?, ?, 1, ?, ?)`,
    session.id,
    eventType,
    username,
    message,
    toJson(payload),
    now,
    now,
  );
  const created = one<LiveEventRow>("SELECT * FROM live_events WHERE id = ?", result.lastInsertRowid);
  if (!created) throw new Error("Không ghi được live event.");
  return created;
};

export const logGameEvent = (
  eventType: string,
  source: string,
  playerId: number | null,
  payload: Record<string, unknown> = {},
): void => {
  const now = nowMs();
  run(
    `INSERT INTO game_events (event_type, source, player_id, payload, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'created', ?, ?)`,
    eventType,
    source,
    playerId,
    toJson(payload),
    now,
    now,
  );
};

export const recordGiftHistory = (input: {
  liveEventId: number | null;
  playerId: number | null;
  username: string;
  giftName: string;
  giftValue: number;
  quantity: number;
  effectKey: string | null;
}): void => {
  const now = nowMs();
  run(
    `INSERT INTO gift_history (live_event_id, player_id, username, gift_name, gift_value, quantity, effect_key, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.liveEventId,
    input.playerId,
    input.username,
    input.giftName,
    input.giftValue,
    input.quantity,
    input.effectKey,
    now,
    now,
  );
};

/** Bảng ánh xạ quà tuỳ chỉnh lưu trong game_settings (JSON). */
export const getGiftMapping = (): Record<string, Record<string, unknown>> => {
  const row = one<{ value: string }>("SELECT value FROM game_settings WHERE key = 'gift_mapping'");
  if (!row) return {};
  const data = parseJson<unknown>(row.value, {});
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  return data as Record<string, Record<string, unknown>>;
};

export const getSettingRows = (): GameSettingRow[] =>
  all<GameSettingRow>("SELECT * FROM game_settings ORDER BY key ASC");

export const upsertSetting = (key: string, value: string, valueType = "string", description?: string | null): void => {
  const now = nowMs();
  run(
    `INSERT INTO game_settings (key, value, value_type, description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       value_type = excluded.value_type,
       description = excluded.description,
       updated_at = excluded.updated_at`,
    key,
    value,
    valueType,
    description ?? null,
    now,
    now,
  );
};

export const topPlayers = (limit = 10): LeaderboardItem[] => {
  const rows = all<{ username: string; display_name: string; level: number; exp: number; coins: number }>(
    `SELECT p.username, p.display_name, s.level, s.exp, e.coins
     FROM players p
     JOIN player_scores s ON s.player_id = p.id
     JOIN player_economy e ON e.player_id = p.id
     ORDER BY s.level DESC, s.exp DESC, e.coins DESC
     LIMIT ?`,
    limit,
  );
  return rows.map((row, index) => ({
    rank: index + 1,
    username: row.username,
    display_name: row.display_name,
    level: row.level,
    exp: row.exp,
    coins: row.coins,
  }));
};

/** Đồng bộ vị trí citizen runtime xuống bảng characters. */
export const syncCharacter = (playerId: number, x: number, y: number, direction: string, state: string): void => {
  run(
    "UPDATE characters SET x = ?, y = ?, direction = ?, state = ?, updated_at = ? WHERE player_id = ?",
    x,
    y,
    direction,
    state,
    nowMs(),
    playerId,
  );
};

export const touchPlayerSeen = (playerId: number): void => {
  run("UPDATE players SET last_seen_at = ?, updated_at = ? WHERE id = ?", nowMs(), nowMs(), playerId);
};
