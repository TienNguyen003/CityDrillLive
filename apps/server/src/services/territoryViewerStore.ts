import { one, run, transaction } from "../db/index.js";
import type { TerritoryViewerStore, TerritoryViewerStoreEntry } from "./territoryEngine.js";

/**
 * Lưu tổng diện tích đã tô của viewer qua các trận vào SQLite.
 * Danh hiệu được suy ra từ tổng này (xem viewerTitles trong config.json).
 */
export const territoryViewerStore: TerritoryViewerStore = {
  load(viewerId: string): { totalCells: number } | null {
    const row = one<{ total_cells: number }>(
      "SELECT total_cells FROM territory_viewer_stats WHERE viewer_id = ?",
      viewerId,
    );
    return row ? { totalCells: row.total_cells } : null;
  },

  addMany(entries: TerritoryViewerStoreEntry[]): void {
    if (entries.length === 0) return;
    const now = Date.now();
    transaction(() => {
      for (const entry of entries) {
        run(
          `INSERT INTO territory_viewer_stats (viewer_id, viewer_name, total_cells, rounds_played, last_seen)
           VALUES (?, ?, ?, 1, ?)
           ON CONFLICT(viewer_id) DO UPDATE SET
             viewer_name = excluded.viewer_name,
             total_cells = territory_viewer_stats.total_cells + excluded.total_cells,
             rounds_played = territory_viewer_stats.rounds_played + 1,
             last_seen = excluded.last_seen`,
          entry.viewerId,
          entry.name,
          Math.max(0, Math.round(entry.cells)),
          now,
        );
      }
    });
  },
};
