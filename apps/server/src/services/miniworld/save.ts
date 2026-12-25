import { one, parseJson, run, toJson } from "../../db/index.js";

const SNAPSHOT_KEY = "runtime_snapshot";

interface SnapshotDocument {
  saved_at: string;
  payload: Record<string, unknown>;
}

/**
 * Lưu snapshot runtime vào bảng game_settings (thay cho file latest_state.json bản Python).
 * Nếu bảng chưa tồn tại (DB chưa migrate) thì giữ snapshot trong bộ nhớ.
 */
export class MiniworldSaveEngine {
  private latest: SnapshotDocument | null = null;

  public saveSnapshot(payload: Record<string, unknown>): { path: string; savedAt: string } {
    const document: SnapshotDocument = { saved_at: new Date().toISOString(), payload };
    this.latest = document;
    try {
      const now = Date.now();
      run(
        `INSERT INTO game_settings (key, value, value_type, description, created_at, updated_at)
         VALUES (?, ?, 'json', 'Snapshot runtime Thế Giới Mini Live', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        SNAPSHOT_KEY,
        toJson(document),
        now,
        now,
      );
    } catch (error) {
      console.error("[miniworld] Không ghi được snapshot vào DB:", error);
    }
    return { path: `db:game_settings:${SNAPSHOT_KEY}`, savedAt: document.saved_at };
  }

  public loadLatest(): Record<string, unknown> | null {
    try {
      const row = one<{ value: string }>("SELECT value FROM game_settings WHERE key = ?", SNAPSHOT_KEY);
      if (row) {
        const document = parseJson<SnapshotDocument | null>(row.value, null);
        const payload = document?.payload;
        if (payload && typeof payload === "object") {
          this.latest = document;
          return payload;
        }
      }
    } catch {
      // DB chưa sẵn sàng: dùng bản trong bộ nhớ.
    }
    return this.latest?.payload ?? null;
  }
}
