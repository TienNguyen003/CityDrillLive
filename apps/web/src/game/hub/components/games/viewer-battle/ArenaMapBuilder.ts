import Phaser from 'phaser';
import { GAME_WORLD_HEIGHT, GAME_WORLD_WIDTH } from "@vlg/shared";

export type ArenaTheme =
  | 'fantasy_kingdom'
  | 'lava_volcano'
  | 'ancient_temple'
  | 'dark_forest'
  | 'frozen_crystal';

export const ARENA_THEMES: ArenaTheme[] = [
  'fantasy_kingdom',
  'lava_volcano',
  'ancient_temple',
  'dark_forest',
  'frozen_crystal',
];

export interface ArenaMapHandle {
  setTheme: (theme: ArenaTheme) => void;
}

export function buildArenaMap(scene: Phaser.Scene, initialTheme: ArenaTheme = 'fantasy_kingdom'): ArenaMapHandle {
  const cx = GAME_WORLD_WIDTH / 2;
  const cy = GAME_WORLD_HEIGHT / 2;
  const tileSize = 256;

  const tiles: Phaser.GameObjects.Image[] = [];
  for (let y = 0; y < GAME_WORLD_HEIGHT; y += tileSize) {
    for (let x = 0; x < GAME_WORLD_WIDTH; x += tileSize) {
      const tile = scene.add
        .image(x + tileSize / 2, y + tileSize / 2, `arena_${initialTheme}_tile`)
        .setDepth(0);
      tiles.push(tile);
    }
  }

  // Place 8 decorative arena pillars around the outer ring
  const structures: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const r = 340;
    const st = scene.add
      .image(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, `struct_${initialTheme}`)
      .setDepth(2);
    structures.push(st);
  }

  return {
    setTheme(theme: ArenaTheme) {
      for (const t of tiles) t.setTexture(`arena_${theme}_tile`);
      for (const s of structures) s.setTexture(`struct_${theme}`);
    },
  };
}
