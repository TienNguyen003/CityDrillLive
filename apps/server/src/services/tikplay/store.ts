import {
  DEFAULT_TIKPLAY_CONFIGS,
  TIKPLAY_GAME_IDS,
} from "@vlg/shared";
import type {
  TikplayConfig,
  TikplayEventMessage,
  TikplayGameId,
} from "@vlg/shared";
import { one, parseJson, run, toJson } from "../../db/index.js";

const DOCUMENT_KEY = "document";

export interface TikplayConfigDocument {
  configs: Record<TikplayGameId, TikplayConfig>;
}

const defaultDocument = (): TikplayConfigDocument => ({
  configs: structuredClone(DEFAULT_TIKPLAY_CONFIGS),
});

/**
 * Kho cấu hình TIKPLAY ARCADE trên SQLite dùng chung của nền tảng.
 * Mỗi game có cấu hình riêng (luật quà, giới hạn spam, hiệu ứng...), còn
 * hồ sơ người xem (pet, số trận thắng) được lưu bền qua từng buổi live.
 */
export class TikplayStore {
  private cache: TikplayConfigDocument | null = null;

  public ensureSeed(): void {
    if (this.readDocument() === null) this.writeDocument(defaultDocument());
  }

  private readDocument(): TikplayConfigDocument | null {
    const row = one<{ value: string }>("SELECT value FROM tikplay_config WHERE key = ?", DOCUMENT_KEY);
    if (!row) return null;
    return parseJson<TikplayConfigDocument | null>(row.value, null);
  }

  private writeDocument(document: TikplayConfigDocument): void {
    run(
      `INSERT INTO tikplay_config (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      DOCUMENT_KEY,
      toJson(document),
      Date.now(),
    );
    this.cache = document;
  }

  public load(): TikplayConfigDocument {
    if (!this.cache) {
      this.ensureSeed();
      const stored = this.readDocument();
      const base = defaultDocument();
      if (stored) {
        for (const game of TIKPLAY_GAME_IDS) {
          const cfg = stored.configs?.[game];
          if (cfg) {
            base.configs[game] = {
              ...base.configs[game],
              ...cfg,
              effects: { ...base.configs[game].effects, ...(cfg.effects ?? {}) },
              spam: { ...base.configs[game].spam, ...(cfg.spam ?? {}) },
              rules: Array.isArray(cfg.rules) && cfg.rules.length > 0 ? cfg.rules : base.configs[game].rules,
              options: { ...base.configs[game].options, ...(cfg.options ?? {}) },
            };
          }
        }
      }
      this.cache = base;
    }
    return structuredClone(this.cache);
  }

  public config(game: TikplayGameId): TikplayConfig {
    return this.load().configs[game];
  }

  public saveConfig(game: TikplayGameId, config: TikplayConfig): void {
    const doc = this.load();
    doc.configs[game] = { ...config, game };
    this.writeDocument(doc);
  }

  public logEvent(message: TikplayEventMessage): void {
    run(
      `INSERT INTO tikplay_event_log (event_type, game, username, message, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      message.kind,
      message.game,
      message.viewerName ?? null,
      message.message.slice(0, 500),
      toJson(message),
      message.ts,
    );
  }

  public loadProfile<T>(game: TikplayGameId, viewerId: string): T | null {
    const row = one<{ data: string }>(
      "SELECT data FROM tikplay_profiles WHERE game = ? AND viewer_id = ?",
      game,
      viewerId,
    );
    return row ? parseJson<T | null>(row.data, null) : null;
  }

  public saveProfile(game: TikplayGameId, viewerId: string, viewerName: string, data: unknown): void {
    run(
      `INSERT INTO tikplay_profiles (game, viewer_id, viewer_name, data, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(game, viewer_id) DO UPDATE SET viewer_name = excluded.viewer_name, data = excluded.data, updated_at = excluded.updated_at`,
      game,
      viewerId,
      viewerName,
      toJson(data),
      Date.now(),
    );
  }

  public reset(): TikplayConfigDocument {
    const doc = defaultDocument();
    this.writeDocument(doc);
    return doc;
  }
}

export const tikplayStore = new TikplayStore();
