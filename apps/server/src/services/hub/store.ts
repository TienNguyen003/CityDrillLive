import {
  DEFAULT_EFFECTS_CONFIG,
  DEFAULT_GIFT_RULES,
  DEFAULT_UI_VISIBILITY,
} from "@vlg/shared";
import type {
  EffectsConfig,
  GiftConfigRule,
  PlayerRecord,
  UIVisibilityConfig,
} from "@vlg/shared";
import { all, one, parseJson, run, toJson } from "../../db/index.js";

interface HubPlayerRow {
  user_id: string;
  username: string;
  nickname: string;
  avatar_url: string | null;
  score: number;
  kills: number;
  wins: number;
  games_played: number;
  is_blocked: number;
  last_seen: number;
}

interface HubGiftRuleRow {
  id: string;
  event_type: string;
  match_key: string;
  action: string;
  power: number;
  label: string;
  enabled: number;
}

/** Seed idempotent cho luật quà tặng và cấu hình mặc định của Game Hub. */
export const initHubData = (): void => {
  const count = one<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM hub_gift_rules");
  if (!count || count.cnt === 0) {
    for (const rule of DEFAULT_GIFT_RULES) {
      run(
        `INSERT OR IGNORE INTO hub_gift_rules (id, event_type, match_key, action, power, label, enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        rule.id,
        rule.eventType,
        rule.matchKey,
        rule.action,
        rule.power,
        rule.label,
        rule.enabled ? 1 : 0,
      );
    }
  }
};

export const upsertPlayerRecord = (
  userId: string,
  username: string,
  nickname: string,
  scoreDelta = 0,
  killsDelta = 0,
  winsDelta = 0,
  gamesPlayedDelta = 0,
  avatarUrl?: string,
): void => {
  const existing = one<{ user_id: string }>("SELECT user_id FROM hub_players WHERE user_id = ?", userId);
  const now = Date.now();
  if (!existing) {
    run(
      `INSERT INTO hub_players (user_id, username, nickname, avatar_url, score, kills, wins, games_played, is_blocked, last_seen)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      userId,
      username,
      nickname,
      avatarUrl ?? null,
      scoreDelta,
      killsDelta,
      winsDelta,
      gamesPlayedDelta,
      now,
    );
    return;
  }
  run(
    `UPDATE hub_players SET
       username = ?, nickname = ?, avatar_url = COALESCE(?, avatar_url),
       score = score + ?, kills = kills + ?, wins = wins + ?, games_played = games_played + ?,
       last_seen = ?
     WHERE user_id = ?`,
    username,
    nickname,
    avatarUrl ?? null,
    scoreDelta,
    killsDelta,
    winsDelta,
    gamesPlayedDelta,
    now,
    userId,
  );
};

export const getPlayers = (search = "", limit = 100): PlayerRecord[] => {
  const term = search.trim();
  const rows = term
    ? all<HubPlayerRow>(
        `SELECT * FROM hub_players WHERE username LIKE ? OR nickname LIKE ? ORDER BY score DESC LIMIT ?`,
        `%${term}%`,
        `%${term}%`,
        limit,
      )
    : all<HubPlayerRow>(`SELECT * FROM hub_players ORDER BY score DESC LIMIT ?`, limit);
  return rows.map((r) => ({
    userId: r.user_id,
    username: r.username,
    nickname: r.nickname,
    avatarUrl: r.avatar_url ?? undefined,
    score: r.score,
    kills: r.kills,
    wins: r.wins,
    gamesPlayed: r.games_played,
    isBlocked: Boolean(r.is_blocked),
    lastSeen: r.last_seen,
  }));
};

export const setPlayerBlocked = (userId: string, blocked: boolean): void => {
  run("UPDATE hub_players SET is_blocked = ? WHERE user_id = ?", blocked ? 1 : 0, userId);
};

export const isPlayerBlocked = (userId: string): boolean => {
  const row = one<{ is_blocked: number }>("SELECT is_blocked FROM hub_players WHERE user_id = ?", userId);
  return row ? Boolean(row.is_blocked) : false;
};

export const resetLeaderboard = (): void => {
  run("UPDATE hub_players SET score = 0, kills = 0, wins = 0, games_played = 0");
};

export const getGiftRules = (): GiftConfigRule[] => {
  const rows = all<HubGiftRuleRow>("SELECT * FROM hub_gift_rules ORDER BY rowid");
  return rows.map((r) => ({
    id: r.id,
    eventType: r.event_type as GiftConfigRule["eventType"],
    matchKey: r.match_key,
    action: r.action as GiftConfigRule["action"],
    power: r.power,
    label: r.label,
    enabled: Boolean(r.enabled),
  }));
};

export const saveGiftRule = (rule: GiftConfigRule): void => {
  run(
    `INSERT INTO hub_gift_rules (id, event_type, match_key, action, power, label, enabled)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       event_type = excluded.event_type,
       match_key = excluded.match_key,
       action = excluded.action,
       power = excluded.power,
       label = excluded.label,
       enabled = excluded.enabled`,
    rule.id,
    rule.eventType,
    rule.matchKey,
    rule.action,
    rule.power,
    rule.label,
    rule.enabled ? 1 : 0,
  );
};

export const deleteGiftRule = (id: string): void => {
  run("DELETE FROM hub_gift_rules WHERE id = ?", id);
};

const getSetting = <T>(key: string, fallback: T): T => {
  const row = one<{ value: string }>("SELECT value FROM hub_settings WHERE key = ?", key);
  return row ? parseJson<T>(row.value, fallback) : fallback;
};

const saveSetting = (key: string, value: unknown): void => {
  run(
    `INSERT INTO hub_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    key,
    toJson(value),
    Date.now(),
  );
};

export const getEffectsConfig = (): EffectsConfig => ({
  ...DEFAULT_EFFECTS_CONFIG,
  ...getSetting<Partial<EffectsConfig>>("effects", {}),
});

export const saveEffectsConfig = (config: EffectsConfig): void => saveSetting("effects", config);

export const getUIVisibilityConfig = (): UIVisibilityConfig => ({
  ...DEFAULT_UI_VISIBILITY,
  ...getSetting<Partial<UIVisibilityConfig>>("uiVisibility", {}),
});

export const saveUIVisibilityConfig = (config: UIVisibilityConfig): void => saveSetting("uiVisibility", config);
