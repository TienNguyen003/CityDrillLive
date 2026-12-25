import { CameraEngine } from "./camera.js";
import type { AutoCameraPoint, CameraSnapshot } from "./camera.js";
import type { Grid } from "./pathfinding.js";
import type { BuildingConfig, MiniworldSettings, ZoneConfig } from "./types.js";

export const DEFAULT_ZONES: ZoneConfig[] = [
  { key: "central_plaza", name: "Quảng trường trung tâm", zone_type: "plaza", x: 24, y: 13, width: 12, height: 8 },
  { key: "residential", name: "Khu dân cư", zone_type: "residential", x: 2, y: 3, width: 20, height: 12 },
  { key: "commercial", name: "Khu thương mại", zone_type: "commercial", x: 38, y: 3, width: 20, height: 10 },
  { key: "farm", name: "Khu nông trại", zone_type: "farm", x: 2, y: 20, width: 18, height: 11 },
  { key: "park", name: "Công viên", zone_type: "park", x: 24, y: 3, width: 12, height: 8 },
  { key: "lake", name: "Hồ nước", zone_type: "lake", x: 40, y: 16, width: 16, height: 10 },
  { key: "playground", name: "Khu vui chơi", zone_type: "playground", x: 24, y: 23, width: 12, height: 8 },
  { key: "future_expansion", name: "Khu mở rộng", zone_type: "future", x: 40, y: 28, width: 18, height: 4 },
];

export const DEFAULT_BUILDINGS: BuildingConfig[] = [
  { key: "shop_01", name: "Cửa hàng tiện lợi", building_type: "shop", tile_x: 40, tile_y: 5, width: 3, height: 3, skin_key: "shop_blue" },
  { key: "shop_02", name: "Tiệm bánh", building_type: "shop", tile_x: 45, tile_y: 5, width: 3, height: 3, skin_key: "shop_pink" },
  { key: "market_01", name: "Chợ mini", building_type: "market", tile_x: 50, tile_y: 6, width: 4, height: 3, skin_key: "market" },
  { key: "farm_barn", name: "Nhà kho nông trại", building_type: "farm", tile_x: 4, tile_y: 23, width: 3, height: 3, skin_key: "barn" },
  { key: "farm_field_a", name: "Ruộng A", building_type: "field", tile_x: 9, tile_y: 24, width: 4, height: 3, skin_key: "field" },
  { key: "farm_field_b", name: "Ruộng B", building_type: "field", tile_x: 14, tile_y: 24, width: 4, height: 3, skin_key: "field" },
  { key: "park_fountain", name: "Đài phun nước", building_type: "decor", tile_x: 29, tile_y: 6, width: 2, height: 2, skin_key: "fountain" },
  { key: "plaza_statue", name: "Tượng quảng trường", building_type: "decor", tile_x: 29, tile_y: 16, width: 2, height: 2, skin_key: "statue" },
  { key: "playground_slide", name: "Cầu trượt", building_type: "decor", tile_x: 27, tile_y: 25, width: 2, height: 2, skin_key: "slide" },
  { key: "playground_swing", name: "Xích đu", building_type: "decor", tile_x: 31, tile_y: 25, width: 2, height: 2, skin_key: "swing" },
  // Lô nhà khởi đầu trong khu dân cư.
  { key: "house_slot_01", name: "Lô nhà 01", building_type: "house_slot", tile_x: 4, tile_y: 5, width: 2, height: 2, skin_key: "house_lv1_a" },
  { key: "house_slot_02", name: "Lô nhà 02", building_type: "house_slot", tile_x: 8, tile_y: 5, width: 2, height: 2, skin_key: "house_lv1_b" },
  { key: "house_slot_03", name: "Lô nhà 03", building_type: "house_slot", tile_x: 12, tile_y: 5, width: 2, height: 2, skin_key: "house_lv1_c" },
  { key: "house_slot_04", name: "Lô nhà 04", building_type: "house_slot", tile_x: 16, tile_y: 5, width: 2, height: 2, skin_key: "house_lv1_a" },
  { key: "house_slot_05", name: "Lô nhà 05", building_type: "house_slot", tile_x: 4, tile_y: 9, width: 2, height: 2, skin_key: "house_lv1_b" },
  { key: "house_slot_06", name: "Lô nhà 06", building_type: "house_slot", tile_x: 8, tile_y: 9, width: 2, height: 2, skin_key: "house_lv1_c" },
  { key: "house_slot_07", name: "Lô nhà 07", building_type: "house_slot", tile_x: 12, tile_y: 9, width: 2, height: 2, skin_key: "house_lv1_a" },
  { key: "house_slot_08", name: "Lô nhà 08", building_type: "house_slot", tile_x: 16, tile_y: 9, width: 2, height: 2, skin_key: "house_lv1_b" },
];

export interface CitySnapshot {
  status: string;
  started_at: string;
  last_tick_at: string;
  total_players: number;
  players_online: number;
  announcement: string;
  active_zone: string;
}

interface CityRuntimeState {
  status: "running" | "paused";
  startedAt: Date;
  lastTickAt: Date;
  totalPlayers: number;
  playersOnline: number;
  announcement: string;
  activeZone: string;
}

/** Trạng thái runtime của thành phố: bản đồ, khu vực, camera và thông báo. */
export class CityEngine {
  public readonly settings: MiniworldSettings;
  public readonly tileSize: number;
  public readonly widthTiles: number;
  public readonly heightTiles: number;
  public readonly zones: ZoneConfig[];
  public readonly buildings: BuildingConfig[];
  public readonly camera: CameraEngine;
  public readonly state: CityRuntimeState;

  constructor(settings: MiniworldSettings) {
    this.settings = settings;
    this.tileSize = settings.map.tileSize;
    this.widthTiles = settings.map.widthTiles;
    this.heightTiles = settings.map.heightTiles;
    this.zones = DEFAULT_ZONES.map((zone) => ({ ...zone }));
    this.buildings = DEFAULT_BUILDINGS.map((building) => ({ ...building }));
    const now = new Date();
    this.state = {
      status: "running",
      startedAt: now,
      lastTickAt: now,
      totalPlayers: 0,
      playersOnline: 0,
      announcement: "Chào mừng đến THẾ GIỚI MINI LIVE!",
      activeZone: settings.map.defaultZone,
    };
    this.camera = new CameraEngine(this.widthTiles * this.tileSize, this.heightTiles * this.tileSize, settings);
    this.camera.setAutoPoints(this.buildAutoCameraPoints());
  }

  private buildAutoCameraPoints(): AutoCameraPoint[] {
    const points: AutoCameraPoint[] = [];
    const order = ["central_plaza", "residential", "commercial", "park", "farm", "lake", "playground"];
    for (const key of order) {
      const zone = this.zones.find((z) => z.key === key);
      if (!zone) continue;
      points.push({
        x: (zone.x + zone.width / 2) * this.tileSize,
        y: (zone.y + zone.height / 2) * this.tileSize,
        zoom: key === "central_plaza" ? 1.1 : 1.0,
        label: zone.name,
      });
    }
    return points;
  }

  /** Lưới va chạm: 0 = đi được, 1 = chặn (toà nhà + hồ nước hình oval). */
  public buildCollisionGrid(): Grid {
    const grid: Grid = Array.from({ length: this.heightTiles }, () => Array.from({ length: this.widthTiles }, () => 0));
    for (const building of this.buildings) {
      for (let ty = building.tile_y; ty < building.tile_y + building.height; ty++) {
        for (let tx = building.tile_x; tx < building.tile_x + building.width; tx++) {
          if (ty >= 0 && ty < this.heightTiles && tx >= 0 && tx < this.widthTiles) grid[ty]![tx] = 1;
        }
      }
    }
    for (const zone of this.zones) {
      if (zone.zone_type !== "lake") continue;
      const cx = zone.x + zone.width / 2;
      const cy = zone.y + zone.height / 2;
      const rx = zone.width / 2 - 0.8;
      const ry = zone.height / 2 - 0.8;
      for (let ty = zone.y; ty < zone.y + zone.height; ty++) {
        for (let tx = zone.x; tx < zone.x + zone.width; tx++) {
          if (ty < 0 || ty >= this.heightTiles || tx < 0 || tx >= this.widthTiles) continue;
          if (rx <= 0 || ry <= 0) continue;
          const dx = (tx + 0.5 - cx) / rx;
          const dy = (ty + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) grid[ty]![tx] = 1;
        }
      }
    }
    return grid;
  }

  public isWalkableTile(grid: Grid, tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.widthTiles || ty >= this.heightTiles) return false;
    return grid[ty]?.[tx] === 0;
  }

  public getMapState(): Record<string, unknown> {
    return {
      tile_size: this.tileSize,
      width_tiles: this.widthTiles,
      height_tiles: this.heightTiles,
      zones: this.zones.map((zone) => ({ ...zone })),
      buildings: this.buildings.map((building) => ({ ...building })),
    };
  }

  public getZone(key: string): ZoneConfig | undefined {
    return this.zones.find((zone) => zone.key === key);
  }

  public focusZone(key: string): CameraSnapshot | null {
    const zone = this.getZone(key);
    if (!zone) return null;
    this.state.activeZone = key;
    return this.camera.panToZone(zone, this.tileSize, 1.05);
  }

  public setAnnouncement(message: string): void {
    this.state.announcement = message.slice(0, 200);
  }

  public tick(dt: number): { city: CitySnapshot; camera: CameraSnapshot } {
    if (this.state.status !== "running") return { city: this.snapshot(), camera: this.camera.snapshot() };
    this.state.lastTickAt = new Date();
    const camera = this.camera.tick(dt);
    // Giữ nhãn khu vực đồng bộ với camera tự động khi đang tour.
    if (this.camera.state.mode === "auto") {
      this.state.activeZone = this.zoneKeyFromLabel(this.camera.state.focusLabel);
    }
    return { city: this.snapshot(), camera };
  }

  private zoneKeyFromLabel(label: string): string {
    return this.zones.find((zone) => zone.name === label)?.key ?? this.state.activeZone;
  }

  public snapshot(): CitySnapshot {
    return {
      status: this.state.status,
      started_at: this.state.startedAt.toISOString(),
      last_tick_at: this.state.lastTickAt.toISOString(),
      total_players: this.state.totalPlayers,
      players_online: this.state.playersOnline,
      announcement: this.state.announcement,
      active_zone: this.state.activeZone,
    };
  }
}
