import Phaser from 'phaser';
import { EFFECT_SHEETS, ENVIRONMENT_IMAGES } from '../../../assets/AssetManifest';

export const REAL_SURVIVOR_KEYS = [
  'real_wizard',
  'real_royal_legion',
  'real_elf',
  'real_dwarf',
] as const;

export const REAL_ZOMBIE_KEYS = [
  'real_zombie_1',
  'real_zombie_2',
  'real_zombie_3',
  'real_zombie_4',
  'real_zombie_5',
  'real_zombie_6',
] as const;

export type Direction4 = 'down' | 'left' | 'right' | 'up';

export function getDirectionFromDelta(dx: number, dy: number): Direction4 {
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx < 0 ? 'left' : 'right';
  }
  return dy < 0 ? 'up' : 'down';
}

/** Frame size of each survivor walk/idle sheet. */
const SURVIVOR_FRAME_SIZE: Record<string, { w: number; h: number }> = {
  real_wizard: { w: 232, h: 332 },
  real_royal_legion: { w: 288, h: 312 },
  real_elf: { w: 252, h: 320 },
  real_dwarf: { w: 273, h: 330 },
};

/** Folder + unit name used by the per-direction idle sheets. */
const SURVIVOR_UNIT_INFO: Record<string, { folder: string; unit: string }> = {
  real_wizard: { folder: 'wizard', unit: 'wiz_pyromancer' },
  real_royal_legion: { folder: 'royal-legion', unit: 'kng_footman' },
  real_elf: { folder: 'elf', unit: 'elf_ranger' },
  real_dwarf: { folder: 'dwarf', unit: 'dwarf_axeman' },
};

/**
 * Attack effect sequences per survivor (the bonus combat/spell effect frames
 * shipped with each pack), keyed by slot:
 * - `charge`: plays at the caster before the hit
 * - `flight`: travels toward the target (or the melee swing in front)
 * - `impact` / `impact2`: plays at the hit location (alternated by the elf)
 * - `block`: plays when the survivor takes a hit
 */
export const SURVIVOR_FX_SEQUENCES: Record<
  string,
  { folder: string; group: string; ranged: boolean; slots: Record<string, string> }
> = {
  real_wizard: {
    folder: 'wizard',
    group: 'bonus_spell_effects',
    ranged: true,
    slots: { charge: 'cast_charge_sparks', flight: 'fireball_flight', impact: 'fire_impact' },
  },
  real_royal_legion: {
    folder: 'royal-legion',
    group: 'bonus_combat_effects',
    ranged: false,
    slots: { flight: 'sword_slash_arc', impact: 'hit_spark_metal', block: 'shield_block_clang' },
  },
  real_elf: {
    folder: 'elf',
    group: 'bonus_combat_effects',
    ranged: true,
    slots: { flight: 'elf_arrow_flight', impact: 'elf_arrow_impact', impact2: 'leaf_hit_spark' },
  },
  real_dwarf: {
    folder: 'royal-legion',
    group: 'bonus_combat_effects',
    ranged: false,
    slots: { flight: 'hit_spark_metal', impact: 'hit_spark_metal' },
  },
};

const ATTACK_FX_FRAMES = 8;

/**
 * The survivor 3x4 RPG Maker sheets follow the order documented in animations.json:
 * down, left, right, up.
 */
const SURVIVOR_DIR_ROWS: Array<{ dir: Direction4; row: number }> = [
  { dir: 'down', row: 0 },
  { dir: 'left', row: 1 },
  { dir: 'right', row: 2 },
  { dir: 'up', row: 3 },
];

/**
 * The 4x4 zombie sheets are NOT in RPG Maker order. Verified against the sheet pixels:
 * row 0 = right, row 1 = down (face visible), row 2 = up (back of the head), row 3 = left.
 */
const ZOMBIE_DIR_ROWS: Array<{ dir: Direction4; row: number }> = [
  { dir: 'right', row: 0 },
  { dir: 'down', row: 1 },
  { dir: 'up', row: 2 },
  { dir: 'left', row: 3 },
];

const NEEDED_ENV_KEYS = new Set([
  'tile_grass',
  'base_lv1',
  'base_lv2',
  'base_lv3',
  'base_lv4',
  'turret',
  'prop_supply',
  'airstrike_jet',
]);

export class AssetManager {
  public static preload(scene: Phaser.Scene): void {
    // 1. Topdown Fantasy Forest Map (16x16 tiles)
    scene.load.spritesheet(
      'real_tileset',
      '/assets/zombie-survival/maps/fantasy-forest/Tiles/Tileset.png',
      { frameWidth: 16, frameHeight: 16 }
    );
    scene.load.image(
      'real_decorations_img',
      '/assets/zombie-survival/maps/fantasy-forest/Decorations/Decorations.png'
    );

    // 2. Zombie RPG Sprites: 124x144 sheet = 3 walk frames x 4 directions.
    // Each row holds three ~29px-wide zombies on a ~41px pitch, so the frame
    // must be 41x36 (NOT 31x36) or every sprite gets chopped and clipped.
    for (let i = 1; i <= 6; i++) {
      scene.load.spritesheet(
        `real_zombie_${i}`,
        `/assets/zombie-survival/zombies/${i}ZombieSpriteSheet.png`,
        { frameWidth: 41, frameHeight: 36 }
      );
    }

    // 3. 4 Survivor Classes (3x4 RPG Maker sheets)
    scene.load.spritesheet(
      'real_wizard',
      '/assets/zombie-survival/survivors/wizard/rpg_maker_sheets/wiz_pyromancer_walk_3x4.png',
      { frameWidth: 232, frameHeight: 332 }
    );
    scene.load.spritesheet(
      'real_royal_legion',
      '/assets/zombie-survival/survivors/royal-legion/rpg_maker_sheets/kng_footman_walk_3x4.png',
      { frameWidth: 288, frameHeight: 312 }
    );
    scene.load.spritesheet(
      'real_elf',
      '/assets/zombie-survival/survivors/elf/rpg_maker_sheets/elf_ranger_walk_3x4_fullsize.png',
      { frameWidth: 252, frameHeight: 320 }
    );
    scene.load.spritesheet(
      'real_dwarf',
      '/assets/zombie-survival/survivors/dwarf/rpg_maker_sheets/dwarf_axeman_walk_3x4.png',
      { frameWidth: 273, frameHeight: 330 }
    );

    // 3b. Per-direction IDLE sheets (8 frames each) so survivors breathe instead of walk-in-place.
    for (const key of REAL_SURVIVOR_KEYS) {
      const info = SURVIVOR_UNIT_INFO[key];
      const size = SURVIVOR_FRAME_SIZE[key];
      if (!info || !size) continue;
      for (const { dir } of SURVIVOR_DIR_ROWS) {
        scene.load.spritesheet(
          `${key}_idle_${dir}`,
          `/assets/zombie-survival/survivors/${info.folder}/animations/${info.unit}/${dir}/${info.unit}_${dir}_idle_sheet.png`,
          { frameWidth: size.w, frameHeight: size.h }
        );
      }
    }

    // 3c. Attack effect frame sequences (charge / flight / impact / block).
    for (const key of REAL_SURVIVOR_KEYS) {
      const cfg = SURVIVOR_FX_SEQUENCES[key];
      if (!cfg) continue;
      for (const [slot, effect] of Object.entries(cfg.slots)) {
        for (let i = 0; i < ATTACK_FX_FRAMES; i++) {
          const frameKey = `${key}_fx_${slot}_${i}`;
          if (scene.textures.exists(frameKey)) continue;
          scene.load.image(
            frameKey,
            `/assets/zombie-survival/survivors/${cfg.folder}/${cfg.group}/${effect}/${effect}_${String(i).padStart(2, '0')}.png`
          );
        }
      }
    }

    // 4. Effect spritesheets (PNG)
    for (const fx of EFFECT_SHEETS) {
      if (!scene.textures.exists(fx.key)) {
        scene.load.spritesheet(fx.key, fx.url, {
          frameWidth: fx.frameWidth,
          frameHeight: fx.frameHeight,
        });
      }
    }

    // 5. Base, Turret, Supply Crate & Jet (use load.image so data:image/svg+xml URLs never trigger Phaser XHRLoader atob)
    for (const img of ENVIRONMENT_IMAGES) {
      if (!NEEDED_ENV_KEYS.has(img.key) || scene.textures.exists(img.key)) continue;
      scene.load.image(img.key, img.url);
    }
  }

  public static initialize(scene: Phaser.Scene): void {
    // Define exact crop frames on Decorations.png (256x256) for full trees, bushes, logs, rocks, mushrooms
    if (scene.textures.exists('real_decorations_img')) {
      const decTex = scene.textures.get('real_decorations_img');
      if (!decTex.has('tree_big')) {
        decTex.add('tree_big', 0, 8, 136, 68, 112);
        decTex.add('tree_pine', 0, 160, 152, 42, 96);
        decTex.add('bush', 0, 12, 4, 36, 28);
        decTex.add('log', 0, 72, 4, 44, 32);
        decTex.add('mushroom', 0, 168, 8, 18, 18);
        decTex.add('rock_big', 0, 160, 128, 28, 26);
        decTex.add('rock_small', 0, 168, 108, 18, 14);
      }
    }

    for (const key of REAL_SURVIVOR_KEYS) {
      if (!scene.textures.exists(key)) continue;
      for (const { dir, row } of SURVIVOR_DIR_ROWS) {
        const base = row * 3;
        const animKey = `${key}_walk_${dir}`;
        if (!scene.anims.exists(animKey)) {
          scene.anims.create({
            key: animKey,
            frames: scene.anims.generateFrameNumbers(key, {
              frames: [base, base + 1, base + 2, base + 1],
            }),
            frameRate: 8,
            repeat: -1,
          });
        }

        const idleTex = `${key}_idle_${dir}`;
        const idleKey = `${key}_idle_${dir}`;
        if (scene.textures.exists(idleTex) && !scene.anims.exists(idleKey)) {
          scene.anims.create({
            key: idleKey,
            frames: scene.anims.generateFrameNumbers(idleTex, { start: 0, end: 7 }),
            frameRate: 6,
            repeat: -1,
          });
        }
      }
      if (!scene.anims.exists(`${key}_death`)) {
        scene.anims.create({
          key: `${key}_death`,
          frames: [{ key, frame: 1 }],
          frameRate: 1,
          repeat: 0,
        });
      }
    }

    // Attack effect animations (charge / flight / impact / block).
    for (const key of REAL_SURVIVOR_KEYS) {
      const cfg = SURVIVOR_FX_SEQUENCES[key];
      if (!cfg) continue;
      for (const slot of Object.keys(cfg.slots)) {
        const animKey = `${key}_fx_${slot}`;
        if (scene.anims.exists(animKey)) continue;
        const frames: Array<{ key: string }> = [];
        for (let i = 0; i < ATTACK_FX_FRAMES; i++) {
          const frameKey = `${key}_fx_${slot}_${i}`;
          if (!scene.textures.exists(frameKey)) {
            frames.length = 0;
            break;
          }
          frames.push({ key: frameKey });
        }
        if (frames.length > 0) {
          scene.anims.create({ key: animKey, frames, frameRate: 16, repeat: 0 });
        }
      }
    }

    for (const key of REAL_ZOMBIE_KEYS) {
      if (!scene.textures.exists(key)) continue;
      for (const { dir, row } of ZOMBIE_DIR_ROWS) {
        const base = row * 3;
        const animKey = `${key}_walk_${dir}`;
        if (!scene.anims.exists(animKey)) {
          scene.anims.create({
            key: animKey,
            frames: scene.anims.generateFrameNumbers(key, {
              frames: [base, base + 1, base + 2, base + 1],
            }),
            frameRate: 7,
            repeat: -1,
          });
        }
      }
    }

    for (const fx of EFFECT_SHEETS) {
      if (!scene.textures.exists(fx.key)) continue;
      if (!scene.anims.exists(`${fx.key}_play`)) {
        scene.anims.create({
          key: `${fx.key}_play`,
          frames: scene.anims.generateFrameNumbers(fx.key, { start: 0, end: 3 }),
          frameRate: 12,
          repeat: 0,
        });
      }
    }
  }
}
