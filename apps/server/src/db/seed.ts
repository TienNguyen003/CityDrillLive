import { PROVINCES, validateProvinceData } from "@vlg/province-data";
import { DEFAULT_GIFTS, DEFAULT_OVERLAY_CONFIG, DRILL_ACTIONS } from "@vlg/shared";
import { randomId } from "@vlg/shared";
import { config } from "../config.js";
import { all, one, run, toJson } from "./index.js";
import { migrate } from "./migrate.js";
import { hashPassword } from "../lib/password.js";
import { SETTING_KEYS, hasSetting, setSetting } from "../services/settings.js";
import { makeBattleConfig } from "../services/battleDefaults.js";
import { PROVINCE_MEDIA } from "../data/provinceMedia.js";

export interface SeedResult {
  provincesInserted: number;
  adminCreated: boolean;
  giftsInserted: number;
  settingsInserted: number;
  mediaApplied: number;
}

/**
 * Seed idempotent: chỉ thêm dữ liệu còn thiếu, không ghi đè nội dung admin đã chỉnh.
 */
export const seed = (): SeedResult => {
  migrate();
  const now = Date.now();
  const result: SeedResult = { provincesInserted: 0, adminCreated: false, giftsInserted: 0, settingsInserted: 0, mediaApplied: 0 };

  const issues = validateProvinceData().filter((i) => i.level === "error");
  if (issues.length) {
    throw new Error(`Dữ liệu tỉnh không hợp lệ: ${issues.map((i) => i.message).join("; ")}`);
  }

  // ---- 63 tỉnh lịch sử ----
  for (const p of PROVINCES) {
    const exists = one("SELECT id FROM provinces WHERE id = ?", p.id);
    if (exists) continue;
    run(
      `INSERT INTO provinces (id, name, type, region, historical_region, short_description,
        primary_color, secondary_color, hero_image, thumbnail, landmarks, local_foods, culture,
        festivals, slogans, aliases, motif, victory_effect, supporter_effect, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      p.id, p.name, p.type, p.region, p.historical_region, p.short_description,
      p.primary_color, p.secondary_color, p.hero_image, p.thumbnail,
      toJson(p.landmarks), toJson(p.local_foods), toJson(p.culture), toJson(p.festivals),
      toJson(p.slogans), toJson(p.aliases), p.motif, p.victory_effect, p.supporter_effect, now,
    );
    result.provincesInserted++;
  }

  // ---- Ảnh minh hoạ mặc định (chỉ điền khi tỉnh chưa có ảnh do admin quản lý) ----
  for (const [provinceId, media] of Object.entries(PROVINCE_MEDIA)) {
    if (!media.length) continue;
    const update = run(
      "UPDATE provinces SET media = ? WHERE id = ? AND (media IS NULL OR media = '[]')",
      toJson(media),
      provinceId,
    );
    result.mediaApplied += update.changes;
  }

  // ---- Vai trò quản trị ----
  const roles: Array<[string, string, string]> = [
    ["owner", "Chủ sở hữu", "Toàn quyền, kể cả quản lý người dùng và cấu hình hệ thống."],
    ["operator", "Người vận hành", "Điều khiển game, chỉnh nội dung, quà tặng và overlay."],
    ["viewer", "Chỉ xem", "Chỉ xem bảng điều khiển, không thực hiện thay đổi."],
  ];
  for (const [id, name, description] of roles) {
    run("INSERT OR IGNORE INTO admin_roles (id, name, description) VALUES (?, ?, ?)", id, name, description);
  }

  // ---- Tài khoản admin đầu tiên ----
  const userCount = one<{ c: number }>("SELECT COUNT(*) AS c FROM users")?.c ?? 0;
  if (userCount === 0) {
    run(
      "INSERT INTO users (id, username, password_hash, role, display_name, created_at) VALUES (?, ?, ?, 'owner', ?, ?)",
      randomId("usr"),
      config.adminUsername,
      hashPassword(config.adminPassword),
      "Quản trị viên",
      now,
    );
    result.adminCreated = true;
  }

  // ---- Quà tặng mặc định ----
  const giftCount = one<{ c: number }>("SELECT COUNT(*) AS c FROM gifts")?.c ?? 0;
  if (giftCount === 0) {
    for (const g of DEFAULT_GIFTS) {
      run(
        `INSERT INTO gifts (id, provider, gift_id, name, image, points, target, action_type, drill_action_id, enabled, hit_count, updated_at)
         VALUES (?, 'demo', ?, ?, NULL, ?, ?, ?, ?, ?, 0, ?)`,
        `demo:${g.giftId}`, g.giftId, g.giftName, g.points, g.target, g.actionType, g.drillActionId ?? null, g.enabled ? 1 : 0, now,
      );
      result.giftsInserted++;
    }
  }

  // ---- Cấu hình mặc định ----
  const defaults: Array<[string, unknown]> = [
    [SETTING_KEYS.overlayToken, config.overlayToken],
    [SETTING_KEYS.overlayBattle, DEFAULT_OVERLAY_CONFIG],
    [SETTING_KEYS.overlayDrill, { ...DEFAULT_OVERLAY_CONFIG, theme: "heritage" }],
    [SETTING_KEYS.battleDefaultConfig, makeBattleConfig("ha-noi", "ho-chi-minh")],
    [SETTING_KEYS.drillActionsEnabled, Object.fromEntries(DRILL_ACTIONS.map((a) => [a.id, a.enabled]))],
    [SETTING_KEYS.giftTeamPolicy, "auto"],
    [SETTING_KEYS.autoDemo, false],
    [SETTING_KEYS.autoDemoIntervalSec, 6],
  ];
  for (const [key, value] of defaults) {
    if (hasSetting(key)) continue;
    setSetting(key, value);
    result.settingsInserted++;
  }

  return result;
};

export const seedSummary = (r: SeedResult): string =>
  [
    `${r.provincesInserted} tỉnh mới`,
    r.adminCreated ? "tạo tài khoản admin" : "admin đã tồn tại",
    `${r.giftsInserted} quà tặng`,
    `${r.settingsInserted} cấu hình`,
    `${r.mediaApplied} tỉnh có ảnh minh hoạ`,
  ].join(", ");

export const provinceCount = (): number =>
  one<{ c: number }>("SELECT COUNT(*) AS c FROM provinces")?.c ?? 0;

export const provinceIds = (): string[] =>
  all<{ id: string }>("SELECT id FROM provinces ORDER BY name").map((r) => r.id);

const isMain = (): boolean => {
  const entry = process.argv[1];
  return !!entry && entry.replace(/\\/g, "/").endsWith("seed.ts");
};

if (isMain()) {
  const result = seed();
  console.log(`Seed hoàn tất: ${seedSummary(result)}. Tổng số tỉnh: ${provinceCount()}.`);
  if (result.adminCreated) {
    console.log(`Tài khoản admin: ${config.adminUsername} / (mật khẩu từ ADMIN_PASSWORD trong .env)`);
  }
}
