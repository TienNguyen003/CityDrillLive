import type { MiniworldSettings } from "./types.js";

/**
 * Cấu hình mặc định của Thế Giới Mini Live.
 * Port từ config/settings.json của dự án MiniWorldLive (không phụ thuộc file ngoài).
 */
export const MINIWORLD_SETTINGS: MiniworldSettings = {
  game: {
    title: "THẾ GIỚI MINI LIVE",
    version: "1.1.0",
    tickRate: 20,
    autosaveSeconds: 30,
  },
  camera: {
    mode: "auto",
    zoom: 1.0,
    minZoom: 0.6,
    maxZoom: 2.0,
    smoothness: 0.08,
  },
  map: {
    tileSize: 32,
    widthTiles: 60,
    heightTiles: 34,
    defaultZone: "central_plaza",
  },
  city: {
    maxPlayersRender: 200,
    maxNpcs: 20,
    startingMoney: 100,
    startingLevel: 1,
  },
  presence: {
    enabled: true,
    citizenIdleSeconds: 240,
    npcIdleSeconds: 300,
    giftExtensionSeconds: { small: 90, medium: 240, large: 600 },
    spawnNpcOnEmpty: true,
  },
};

export const getMiniworldSettings = (): MiniworldSettings => MINIWORLD_SETTINGS;
