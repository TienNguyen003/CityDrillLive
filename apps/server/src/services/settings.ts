import { one, all, run, parseJson } from "../db/index.js";

export const SETTING_KEYS = {
  overlayToken: "overlayToken",
  overlayBattle: "overlay.battle",
  overlayDrill: "overlay.drill",
  battleDefaultConfig: "battle.defaultConfig",
  drillActionsEnabled: "drill.actionsEnabled",
  giftTeamPolicy: "battle.giftTeamPolicy",
  autoDemo: "livestream.autoDemo",
  autoDemoIntervalSec: "livestream.autoDemoIntervalSec",
} as const;

export const getSetting = <T>(key: string, fallback: T): T => {
  const row = one<{ value: string }>("SELECT value FROM settings WHERE key = ?", key);
  if (!row) return fallback;
  return parseJson<T>(row.value, fallback);
};

export const setSetting = (key: string, value: unknown): void => {
  const now = Date.now();
  run(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    key,
    JSON.stringify(value),
    now,
  );
};

export const hasSetting = (key: string): boolean =>
  !!one("SELECT key FROM settings WHERE key = ?", key);

export const getAllSettings = (): Record<string, unknown> => {
  const rows = all<{ key: string; value: string; updated_at: number }>(
    "SELECT key, value, updated_at FROM settings ORDER BY key",
  );
  return Object.fromEntries(rows.map((r) => [r.key, parseJson<unknown>(r.value, null)]));
};

export const getOverlayToken = (): string =>
  getSetting<string>(SETTING_KEYS.overlayToken, "overlay-demo-token");
