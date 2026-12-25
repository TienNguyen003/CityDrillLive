import Phaser from 'phaser';
import { GAME_WORLD_HEIGHT, GAME_WORLD_WIDTH } from "@vlg/shared";

export interface ZombieWorldHandle {
  baseSprite: Phaser.GameObjects.Image;
  turrets: Phaser.GameObjects.Image[];
  updateBaseLevel: (wave: number) => void;
  updateTurrets: (zombies: Array<{ x: number; y: number }>) => void;
}

function pseudoRand(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export function buildZombieWorld(scene: Phaser.Scene): ZombieWorldHandle {
  const cx = GAME_WORLD_WIDTH / 2;
  const cy = GAME_WORLD_HEIGHT / 2;
  const hasRealTiles = scene.textures.exists('real_tileset');

  if (hasRealTiles) {
    const tileDisplay = 48;
    const minX = -720;
    const maxX = GAME_WORLD_WIDTH + 720;
    const minY = -360;
    const maxY = GAME_WORLD_HEIGHT + 360;

    for (let y = minY; y < maxY; y += tileDisplay) {
      for (let x = minX; x < maxX; x += tileDisplay) {
        const tx = x + tileDisplay / 2;
        const ty = y + tileDisplay / 2;
        const distFromBase = Math.hypot(tx - cx, ty - cy);
        const waveOffset = Math.sin(ty * 0.006) * 42;
        const waveOffsetY = Math.cos(tx * 0.006) * 42;
        const onRoadX = Math.abs(tx - (cx + waveOffset)) < 58;
        const onRoadY = Math.abs(ty - (cy + waveOffsetY)) < 58;

        // Organic grass & dirt clearing + winding roads
        let frame = 9; // bright grass
        if (onRoadX || onRoadY || distFromBase < 145) {
          frame = 6; // dirt road
        } else if (distFromBase > 540) {
          frame = 33; // deep forest grass
        }

        scene.add
          .image(tx, ty, 'real_tileset', frame)
          .setDisplaySize(tileDisplay, tileDisplay)
          .setDepth(0);

        // Scatter subtle grass tufts & pebbles on top
        const r = pseudoRand(tx, ty);
        if (frame === 9 && r > 0.86) {
          scene.add
            .image(tx, ty, 'real_tileset', 14)
            .setDisplaySize(tileDisplay, tileDisplay)
            .setDepth(0.5);
        } else if (frame === 6 && r > 0.84) {
          scene.add
            .image(tx, ty, 'real_tileset', 15)
            .setDisplaySize(tileDisplay, tileDisplay)
            .setDepth(0.5);
        }
      }
    }

    // Forest Decorations (Full-size Trees, Logs, Bushes, Rocks, Mushrooms)
    if (scene.textures.exists('real_decorations_img')) {
      const props: Array<{ x: number; y: number; frame: string; scale: number }> = [
        // Big Oak Trees
        { x: 140, y: 180, frame: 'tree_big', scale: 2.0 },
        { x: 940, y: 200, frame: 'tree_big', scale: 2.0 },
        { x: 160, y: 1120, frame: 'tree_big', scale: 2.0 },
        { x: 920, y: 1100, frame: 'tree_big', scale: 2.0 },
        { x: -160, y: 380, frame: 'tree_big', scale: 2.1 },
        { x: 1240, y: 420, frame: 'tree_big', scale: 2.1 },
        { x: -180, y: 920, frame: 'tree_big', scale: 2.1 },
        { x: 1260, y: 880, frame: 'tree_big', scale: 2.1 },

        // Pine Trees
        { x: 310, y: 140, frame: 'tree_pine', scale: 2.0 },
        { x: 770, y: 150, frame: 'tree_pine', scale: 2.0 },
        { x: 280, y: 1180, frame: 'tree_pine', scale: 2.0 },
        { x: 800, y: 1170, frame: 'tree_pine', scale: 2.0 },
        { x: 110, y: 480, frame: 'tree_pine', scale: 1.9 },
        { x: 970, y: 490, frame: 'tree_pine', scale: 1.9 },
        { x: 120, y: 840, frame: 'tree_pine', scale: 1.9 },
        { x: 960, y: 850, frame: 'tree_pine', scale: 1.9 },

        // Fallen Logs & Bushes
        { x: 320, y: 380, frame: 'log', scale: 2.0 },
        { x: 760, y: 940, frame: 'log', scale: 2.0 },
        { x: 260, y: 820, frame: 'bush', scale: 2.0 },
        { x: 820, y: 360, frame: 'bush', scale: 2.0 },
        { x: 380, y: 980, frame: 'bush', scale: 1.8 },
        { x: 700, y: 260, frame: 'bush', scale: 1.8 },

        // Rocks & Red Mushrooms
        { x: 240, y: 280, frame: 'rock_big', scale: 2.0 },
        { x: 840, y: 1020, frame: 'rock_big', scale: 2.0 },
        { x: 360, y: 430, frame: 'mushroom', scale: 2.0 },
        { x: 730, y: 980, frame: 'mushroom', scale: 2.0 },
        { x: 210, y: 860, frame: 'mushroom', scale: 1.8 },
        { x: 870, y: 410, frame: 'mushroom', scale: 1.8 },
      ];

      for (const p of props) {
        scene.add
          .image(p.x, p.y, 'real_decorations_img', p.frame)
          .setScale(p.scale)
          .setDepth(p.frame.startsWith('tree') ? 8 : 2);
      }
    }
  } else {
    const tileSize = 256;
    for (let y = -300; y < GAME_WORLD_HEIGHT + 300; y += tileSize) {
      for (let x = -700; x < GAME_WORLD_WIDTH + 700; x += tileSize) {
        scene.add.image(x + tileSize / 2, y + tileSize / 2, 'tile_grass').setDepth(0);
      }
    }
  }

  // Center Base Fortress (4-level upgrade) & 4 Defensive Turrets
  const baseSprite = scene.add.image(cx, cy, 'base_lv1').setDepth(3);
  const turrets = [
    scene.add.image(cx - 72, cy - 72, 'turret').setDepth(4),
    scene.add.image(cx + 72, cy - 72, 'turret').setDepth(4),
    scene.add.image(cx - 72, cy + 72, 'turret').setDepth(4),
    scene.add.image(cx + 72, cy + 72, 'turret').setDepth(4),
  ];

  let currentLv = 1;

  return {
    baseSprite,
    turrets,
    updateBaseLevel(wave: number) {
      const targetLv = wave >= 10 ? 4 : wave >= 6 ? 3 : wave >= 3 ? 2 : 1;
      if (targetLv !== currentLv) {
        currentLv = targetLv;
        baseSprite.setTexture(`base_lv${currentLv}`);
      }
    },
    updateTurrets(zombies: Array<{ x: number; y: number }>) {
      if (zombies.length === 0) return;
      for (const t of turrets) {
        let nearest = zombies[0]!;
        let minD = Math.hypot(nearest.x - t.x, nearest.y - t.y);
        for (let i = 1; i < zombies.length; i++) {
          const z = zombies[i]!;
          const d = Math.hypot(z.x - t.x, z.y - t.y);
          if (d < minD) {
            minD = d;
            nearest = z;
          }
        }
        t.setRotation(Math.atan2(nearest.y - t.y, nearest.x - t.x));
      }
    },
  };
}
