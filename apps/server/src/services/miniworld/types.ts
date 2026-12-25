/** Kiểu dữ liệu dùng chung cho subsystem Thế Giới Mini Live (port từ MiniWorldLive). */

export interface MiniworldSettings {
  game: {
    title: string;
    version: string;
    tickRate: number;
    autosaveSeconds: number;
  };
  camera: {
    mode: string;
    zoom: number;
    minZoom: number;
    maxZoom: number;
    smoothness: number;
  };
  map: {
    tileSize: number;
    widthTiles: number;
    heightTiles: number;
    defaultZone: string;
  };
  city: {
    maxPlayersRender: number;
    maxNpcs: number;
    startingMoney: number;
    startingLevel: number;
  };
  presence: {
    enabled: boolean;
    citizenIdleSeconds: number;
    npcIdleSeconds: number;
    giftExtensionSeconds: Record<string, number>;
    spawnNpcOnEmpty: boolean;
  };
}

export interface ZoneConfig {
  key: string;
  name: string;
  zone_type: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BuildingConfig {
  key: string;
  name: string;
  building_type: string;
  tile_x: number;
  tile_y: number;
  width: number;
  height: number;
  skin_key: string;
}

export interface PlayerOut {
  id: number;
  username: string;
  display_name: string;
  level: number;
  coins: number;
  exp: number;
  house_level: number | null;
  house_tile_x: number | null;
  house_tile_y: number | null;
}

export interface GiftRequest {
  username: string;
  gift_name: string;
  quantity: number;
  gift_value: number;
}

export interface CommandRequest {
  username: string;
  command: string;
  source?: string;
}

export interface LeaderboardItem {
  rank: number;
  username: string;
  display_name: string;
  level: number;
  exp: number;
  coins: number;
}
