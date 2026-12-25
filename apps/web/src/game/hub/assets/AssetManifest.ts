export interface SpriteSheetAsset {
  key: string;
  url: string;
  frameWidth: number;
  frameHeight: number;
  isSvg?: boolean;
}

export interface ImageAsset {
  key: string;
  url: string;
  isSvg?: boolean;
  width?: number;
  height?: number;
}

export const SURVIVOR_SHEETS: SpriteSheetAsset[] = Array.from({ length: 10 }, (_, i) => ({
  key: `survivor_${i}`,
  url: new URL(`./characters/survivors/survivor_${i}.svg`, import.meta.url).href,
  frameWidth: 96,
  frameHeight: 96,
  isSvg: true,
}));

export const HERO_SHEETS: SpriteSheetAsset[] = Array.from({ length: 12 }, (_, i) => ({
  key: `hero_${i}`,
  url: new URL(`./characters/heroes/hero_${i}.svg`, import.meta.url).href,
  frameWidth: 96,
  frameHeight: 96,
  isSvg: true,
}));

export const ZOMBIE_SHEETS: SpriteSheetAsset[] = [
  'zombie_normal',
  'zombie_fast',
  'zombie_tank',
  'zombie_poison',
  'zombie_giant',
  'zombie_boss',
].map((key) => ({
  key,
  url: new URL(`./characters/zombies/${key}.svg`, import.meta.url).href,
  frameWidth: 96,
  frameHeight: 96,
  isSvg: true,
}));

export const EFFECT_SHEETS: SpriteSheetAsset[] = [
  'fx_explosion',
  'fx_fireball',
  'fx_thunder',
  'fx_shield',
  'fx_heal',
  'fx_meteor',
  'fx_rage',
  'fx_poison',
  'fx_levelup',
].map((key) => ({
  key,
  url: new URL(`./effects/${key}.png`, import.meta.url).href,
  frameWidth: 64,
  frameHeight: 64,
}));

export const ENVIRONMENT_IMAGES: ImageAsset[] = [
  // Zombie Survival Terrain (256x256 HD SVG)
  { key: 'tile_asphalt', url: new URL('./zombie-survival/terrain/asphalt_road.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },
  { key: 'tile_concrete', url: new URL('./zombie-survival/terrain/cracked_concrete.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },
  { key: 'tile_grass', url: new URL('./zombie-survival/terrain/dead_grass.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },
  { key: 'tile_military', url: new URL('./zombie-survival/terrain/military_floor.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },

  // Zombie Survival Buildings & 4-Level Base
  { key: 'bldg_house', url: new URL('./zombie-survival/buildings/abandoned_house.svg', import.meta.url).href, isSvg: true, width: 180, height: 140 },
  { key: 'bldg_hospital', url: new URL('./zombie-survival/buildings/hospital.svg', import.meta.url).href, isSvg: true, width: 220, height: 160 },
  { key: 'bldg_police', url: new URL('./zombie-survival/buildings/police_station.svg', import.meta.url).href, isSvg: true, width: 200, height: 150 },
  { key: 'bldg_warehouse', url: new URL('./zombie-survival/buildings/warehouse.svg', import.meta.url).href, isSvg: true, width: 220, height: 160 },
  { key: 'bldg_gas', url: new URL('./zombie-survival/buildings/gas_station.svg', import.meta.url).href, isSvg: true, width: 200, height: 140 },
  { key: 'base_lv1', url: new URL('./zombie-survival/base/base_lv1.svg', import.meta.url).href, isSvg: true, width: 200, height: 200 },
  { key: 'base_lv2', url: new URL('./zombie-survival/base/base_lv2.svg', import.meta.url).href, isSvg: true, width: 200, height: 200 },
  { key: 'base_lv3', url: new URL('./zombie-survival/base/base_lv3.svg', import.meta.url).href, isSvg: true, width: 200, height: 200 },
  { key: 'base_lv4', url: new URL('./zombie-survival/base/base_lv4.svg', import.meta.url).href, isSvg: true, width: 200, height: 200 },
  { key: 'turret', url: new URL('./zombie-survival/base/turret.svg', import.meta.url).href, isSvg: true, width: 72, height: 72 },

  // Props & Weapons
  { key: 'prop_car', url: new URL('./environments/props/destroyed_car.svg', import.meta.url).href, isSvg: true, width: 110, height: 70 },
  { key: 'prop_sandbags', url: new URL('./environments/props/sandbags.svg', import.meta.url).href, isSvg: true, width: 80, height: 40 },
  { key: 'prop_truck', url: new URL('./zombie-survival/props/military_truck.svg', import.meta.url).href, isSvg: true, width: 130, height: 74 },
  { key: 'prop_barrel', url: new URL('./zombie-survival/props/explosive_barrel.svg', import.meta.url).href, isSvg: true, width: 48, height: 48 },
  { key: 'prop_supply', url: new URL('./zombie-survival/props/supply_crate.svg', import.meta.url).href, isSvg: true, width: 56, height: 56 },
  { key: 'env_tree', url: new URL('./zombie-survival/environment/dead_tree.svg', import.meta.url).href, isSvg: true, width: 96, height: 96 },
  { key: 'env_crater', url: new URL('./zombie-survival/environment/bomb_crater.svg', import.meta.url).href, isSvg: true, width: 110, height: 110 },
  { key: 'airstrike_jet', url: new URL('./zombie-survival/weapons/airstrike_jet.svg', import.meta.url).href, isSvg: true, width: 140, height: 140 },
  { key: 'bullet_tracer', url: new URL('./shared/particles/bullet_tracer.png', import.meta.url).href },

  // Viewer Battle 5 Arenas & Structures (256x256 HD SVG)
  { key: 'arena_fantasy_kingdom_tile', url: new URL('./viewer-battle/arenas/fantasy_kingdom_tile.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },
  { key: 'arena_lava_volcano_tile', url: new URL('./viewer-battle/arenas/lava_volcano_tile.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },
  { key: 'arena_ancient_temple_tile', url: new URL('./viewer-battle/arenas/ancient_temple_tile.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },
  { key: 'arena_dark_forest_tile', url: new URL('./viewer-battle/arenas/dark_forest_tile.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },
  { key: 'arena_frozen_crystal_tile', url: new URL('./viewer-battle/arenas/frozen_crystal_tile.svg', import.meta.url).href, isSvg: true, width: 256, height: 256 },
  { key: 'struct_fantasy_kingdom', url: new URL('./viewer-battle/structures/fantasy_kingdom_pillar.svg', import.meta.url).href, isSvg: true, width: 96, height: 96 },
  { key: 'struct_lava_volcano', url: new URL('./viewer-battle/structures/lava_volcano_pillar.svg', import.meta.url).href, isSvg: true, width: 96, height: 96 },
  { key: 'struct_ancient_temple', url: new URL('./viewer-battle/structures/ancient_temple_pillar.svg', import.meta.url).href, isSvg: true, width: 96, height: 96 },
  { key: 'struct_dark_forest', url: new URL('./viewer-battle/structures/dark_forest_pillar.svg', import.meta.url).href, isSvg: true, width: 96, height: 96 },
  { key: 'struct_frozen_crystal', url: new URL('./viewer-battle/structures/frozen_crystal_pillar.svg', import.meta.url).href, isSvg: true, width: 96, height: 96 },
];
