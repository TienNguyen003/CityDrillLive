import Phaser from 'phaser';
import { EFFECT_SHEETS } from '../../../assets/AssetManifest';
import { BATTLE_DIRECTIONS } from '../config/battleConfig';
import { CHARACTER_SPRITE_SPECS } from './CharacterRegistry';

const BASE_CHAR_URL = '/assets/viewer-battle/characters';
const BASE_MAP_URL = '/assets/viewer-battle/maps';

export class BattleAssetManager {
  public static preloadAll(scene: Phaser.Scene): void {
    // 1. Preload all 7 real character packs with exact frameWidth/frameHeight from animations.json
    for (const spec of Object.values(CHARACTER_SPRITE_SPECS)) {
      for (const dir of BATTLE_DIRECTIONS) {
        const walkKey = `vb_${spec.classId}_${dir}_walk`;
        const walkUrl = `${BASE_CHAR_URL}/${spec.folder}/animations/${spec.unitKey}/${dir}/${spec.unitKey}_${dir}_walk_sheet.png`;
        if (!scene.textures.exists(walkKey)) {
          scene.load.spritesheet(walkKey, walkUrl, {
            frameWidth: spec.frameWidth,
            frameHeight: spec.frameHeight,
          });
        }

        if (spec.hasIdle) {
          const idleKey = `vb_${spec.classId}_${dir}_idle`;
          const idleUrl = `${BASE_CHAR_URL}/${spec.folder}/animations/${spec.unitKey}/${dir}/${spec.unitKey}_${dir}_idle_sheet.png`;
          if (!scene.textures.exists(idleKey)) {
            scene.load.spritesheet(idleKey, idleUrl, {
              frameWidth: spec.frameWidth,
              frameHeight: spec.frameHeight,
            });
          }
        }
      }
    }

    // 2. Preload bonus combat & spell effect frame sequences (8 frames each)
    const bonusEffects: Array<{ key: string; folder: string; file: string; frames: number }> = [
      { key: 'vb_fx_cast_sparks', folder: 'wizard/bonus_spell_effects/cast_charge_sparks', file: 'cast_charge_sparks', frames: 8 },
      { key: 'vb_fx_fireball_flight', folder: 'wizard/bonus_spell_effects/fireball_flight', file: 'fireball_flight', frames: 8 },
      { key: 'vb_fx_fire_impact', folder: 'wizard/bonus_spell_effects/fire_impact', file: 'fire_impact', frames: 8 },
      { key: 'vb_fx_sword_slash', folder: 'royal-legion/bonus_combat_effects/sword_slash_arc', file: 'sword_slash_arc', frames: 8 },
      { key: 'vb_fx_hit_metal', folder: 'royal-legion/bonus_combat_effects/hit_spark_metal', file: 'hit_spark_metal', frames: 8 },
      { key: 'vb_fx_shield_clang', folder: 'royal-legion/bonus_combat_effects/shield_block_clang', file: 'shield_block_clang', frames: 8 },
      { key: 'vb_fx_arrow_flight', folder: 'elf/bonus_combat_effects/elf_arrow_flight', file: 'elf_arrow_flight', frames: 8 },
      { key: 'vb_fx_arrow_impact', folder: 'elf/bonus_combat_effects/elf_arrow_impact', file: 'elf_arrow_impact', frames: 8 },
      { key: 'vb_fx_leaf_hit', folder: 'elf/bonus_combat_effects/leaf_hit_spark', file: 'leaf_hit_spark', frames: 8 },
      { key: 'vb_fx_bone_hit', folder: 'undead/bonus_grave_and_bone_effects/bone_hit_spark', file: 'bone_hit_spark', frames: 8 },
      { key: 'vb_fx_bone_shatter', folder: 'undead/bonus_grave_and_bone_effects/bone_shatter', file: 'bone_shatter', frames: 8 },
      { key: 'vb_fx_skeleton_slash', folder: 'undead/bonus_grave_and_bone_effects/skeleton_slash_arc', file: 'skeleton_slash_arc', frames: 8 },
    ];
    for (const fx of bonusEffects) {
      for (let i = 0; i < fx.frames; i++) {
        const frameKey = `${fx.key}_${i}`;
        if (!scene.textures.exists(frameKey)) {
          scene.load.image(
            frameKey,
            `${BASE_CHAR_URL}/${fx.folder}/${fx.file}_${String(i).padStart(2, '0')}.png`
          );
        }
      }
    }

    // 3. Preload shared effect spritesheets
    for (const fx of EFFECT_SHEETS) {
      if (!scene.textures.exists(fx.key)) {
        scene.load.spritesheet(fx.key, fx.url, {
          frameWidth: fx.frameWidth,
          frameHeight: fx.frameHeight,
        });
      }
    }

    // 4. Preload 4 Map Packs
    // Map 1: Fantasy Forest (16x16 tiles + free-form Decorations atlas)
    scene.load.spritesheet('vb_map_ff_tiles', `${BASE_MAP_URL}/fantasy-forest/Tiles/Tileset.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });
    scene.load.image('vb_ff_deco_atlas', `${BASE_MAP_URL}/fantasy-forest/Decorations/Decorations.png`);

    // Map 2: Village & Forest (32x32 tiles + summer objects + animated props)
    scene.load.spritesheet('vb_map_vf_tiles', `${BASE_MAP_URL}/village-forest/tiles/overworld_lite_tiles.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    scene.load.image('vb_vf_house', `${BASE_MAP_URL}/village-forest/objects/summer/house_cottage.png`);
    scene.load.image('vb_vf_tree_oak', `${BASE_MAP_URL}/village-forest/objects/summer/tree_oak.png`);
    scene.load.image('vb_vf_tree_pine', `${BASE_MAP_URL}/village-forest/objects/summer/tree_pine.png`);
    scene.load.image('vb_vf_rock', `${BASE_MAP_URL}/village-forest/objects/summer/rock_small.png`);
    scene.load.image('vb_vf_barrel', `${BASE_MAP_URL}/village-forest/objects/summer/barrel.png`);
    scene.load.image('vb_vf_crate', `${BASE_MAP_URL}/village-forest/objects/summer/crate.png`);
    scene.load.image('vb_vf_bush', `${BASE_MAP_URL}/village-forest/objects/summer/bush.png`);
    scene.load.image('vb_vf_flowers', `${BASE_MAP_URL}/village-forest/objects/summer/flowers_red.png`);
    scene.load.image('vb_vf_fence_h', `${BASE_MAP_URL}/village-forest/objects/summer/fence_h.png`);
    scene.load.image('vb_vf_fence_v', `${BASE_MAP_URL}/village-forest/objects/summer/fence_v.png`);
    scene.load.image('vb_vf_fence_post', `${BASE_MAP_URL}/village-forest/objects/summer/fence_post.png`);
    scene.load.image('vb_vf_sign', `${BASE_MAP_URL}/village-forest/objects/summer/sign_post.png`);
    scene.load.spritesheet('vb_vf_campfire', `${BASE_MAP_URL}/village-forest/props/campfire.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });
    scene.load.spritesheet('vb_vf_butterfly', `${BASE_MAP_URL}/village-forest/props/butterfly.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    scene.load.spritesheet('vb_vf_smoke', `${BASE_MAP_URL}/village-forest/props/chimney_smoke.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });
    scene.load.spritesheet('vb_vf_water', `${BASE_MAP_URL}/village-forest/props/water_tile.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });

    // Map 3: Dungeon (32x32 tiles + animated props)
    scene.load.spritesheet('vb_map_dg_tiles', `${BASE_MAP_URL}/dungeon/tiles/dungeon_tiles_lite.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    scene.load.spritesheet('vb_dg_torch', `${BASE_MAP_URL}/dungeon/props/torch_wall.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    scene.load.spritesheet('vb_dg_chest', `${BASE_MAP_URL}/dungeon/props/chest_common.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    scene.load.spritesheet('vb_dg_coin', `${BASE_MAP_URL}/dungeon/props/coin.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    scene.load.spritesheet('vb_dg_potion', `${BASE_MAP_URL}/dungeon/props/potion_red.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });

    // Map 4: Kenney Sketch Town Expansion (Isometric individual tiles)
    const sketchTiles = [
      'grass_block_E',
      'furrow_E',
      'furrow_N',
      'furrow_cropWheat_E',
      'furrow_crop_E',
      'building_stack_E',
      'building_stackBeige_E',
      'castle_end_E',
      'castle_end_N',
      'castle_endRound_E',
      'castle_towerPurpleBase_E',
      'castle_towerPurpleTop_E',
      'castle_towerBrownBase_E',
      'castle_towerBrownTop_E',
      'castle_towerBeigeBase_E',
      'castle_towerBeigeTop_E',
      'castle_towerGreenBase_E',
      'castle_towerGreenTop_E',
      'roof_gableCornerBrown_N',
      'roof_gableCornerBrown_E',
      'roof_gableCornerBrown_S',
      'roof_gableCornerBrown_W',
      'tree_pine_E',
      'tree_pineLarge_E',
      'well_E',
      'fence_wood_E',
      'fence_wood_N',
    ];
    for (const tile of sketchTiles) {
      scene.load.image(`vb_st_${tile}`, `${BASE_MAP_URL}/sketch-town/Tiles/${tile}.png`);
    }
  }

  public static createAnimations(scene: Phaser.Scene): void {
    // Register exact sub-frames on Fantasy Forest Decorations atlas
    if (scene.textures.exists('vb_ff_deco_atlas')) {
      const tex = scene.textures.get('vb_ff_deco_atlas');
      if (!tex.has('ff_oak')) {
        tex.add('ff_oak', 0, 11, 143, 70, 98);
        tex.add('ff_oak_bare', 0, 88, 143, 70, 94);
        tex.add('ff_pine', 0, 163, 163, 38, 74);
        tex.add('ff_pine_bare', 0, 211, 163, 38, 70);
        tex.add('ff_log', 0, 75, 0, 40, 32);
        tex.add('ff_bush', 0, 13, 4, 35, 27);
        tex.add('ff_bush_sm', 0, 133, 6, 22, 20);
        tex.add('ff_rock', 0, 163, 133, 26, 22);
        tex.add('ff_rock_sm', 0, 168, 102, 20, 18);
        tex.add('ff_mushroom_lg', 0, 166, 0, 26, 24);
        tex.add('ff_mushroom_md', 0, 200, 0, 20, 20);
        tex.add('ff_mushroom_sm', 0, 228, 0, 22, 22);
        tex.add('ff_cattail', 0, 68, 67, 24, 27);
        tex.add('ff_reed', 0, 8, 68, 18, 26);
      }
    }

    // Animated Map Props
    const propAnims: Array<[string, string, number, number]> = [
      ['vb_anim_torch', 'vb_dg_torch', 5, 10],
      ['vb_anim_coin', 'vb_dg_coin', 5, 10],
      ['vb_anim_potion', 'vb_dg_potion', 5, 7],
      ['vb_anim_campfire', 'vb_vf_campfire', 5, 9],
      ['vb_anim_butterfly', 'vb_vf_butterfly', 7, 10],
      ['vb_anim_smoke', 'vb_vf_smoke', 3, 6],
      ['vb_anim_water', 'vb_vf_water', 3, 5],
    ];
    for (const [animKey, texKey, endFrame, fps] of propAnims) {
      if (!scene.anims.exists(animKey) && scene.textures.exists(texKey)) {
        scene.anims.create({
          key: animKey,
          frames: scene.anims.generateFrameNumbers(texKey, { start: 0, end: endFrame }),
          frameRate: fps,
          repeat: -1,
        });
      }
    }

    // Attack & spell effect animations built from the 8-frame sequences above
    const bonusAnims: Array<{ anim: string; prefix: string; fps: number }> = [
      { anim: 'vb_anim_fx_cast_sparks', prefix: 'vb_fx_cast_sparks', fps: 18 },
      { anim: 'vb_anim_fx_fireball_flight', prefix: 'vb_fx_fireball_flight', fps: 16 },
      { anim: 'vb_anim_fx_fire_impact', prefix: 'vb_fx_fire_impact', fps: 18 },
      { anim: 'vb_anim_fx_sword_slash', prefix: 'vb_fx_sword_slash', fps: 22 },
      { anim: 'vb_anim_fx_hit_metal', prefix: 'vb_fx_hit_metal', fps: 22 },
      { anim: 'vb_anim_fx_shield_clang', prefix: 'vb_fx_shield_clang', fps: 18 },
      { anim: 'vb_anim_fx_arrow_flight', prefix: 'vb_fx_arrow_flight', fps: 20 },
      { anim: 'vb_anim_fx_arrow_impact', prefix: 'vb_fx_arrow_impact', fps: 18 },
      { anim: 'vb_anim_fx_leaf_hit', prefix: 'vb_fx_leaf_hit', fps: 22 },
      { anim: 'vb_anim_fx_bone_hit', prefix: 'vb_fx_bone_hit', fps: 22 },
      { anim: 'vb_anim_fx_bone_shatter', prefix: 'vb_fx_bone_shatter', fps: 18 },
      { anim: 'vb_anim_fx_skeleton_slash', prefix: 'vb_fx_skeleton_slash', fps: 22 },
    ];
    for (const a of bonusAnims) {
      if (scene.anims.exists(a.anim)) continue;
      const frames: Phaser.Types.Animations.AnimationFrame[] = [];
      for (let i = 0; i < 8; i++) {
        const frameKey = `${a.prefix}_${i}`;
        if (!scene.textures.exists(frameKey)) break;
        frames.push({ key: frameKey });
      }
      if (frames.length === 8) {
        scene.anims.create({ key: a.anim, frames, frameRate: a.fps, repeat: 0 });
      }
    }

    // Shared fx_* spritesheets (4 frames each)
    for (const fx of EFFECT_SHEETS) {
      const animKey = `${fx.key}_play`;
      if (!scene.anims.exists(animKey) && scene.textures.exists(fx.key)) {
        scene.anims.create({
          key: animKey,
          frames: scene.anims.generateFrameNumbers(fx.key, { start: 0, end: 3 }),
          frameRate: 14,
          repeat: 0,
        });
      }
    }

    for (const spec of Object.values(CHARACTER_SPRITE_SPECS)) {
      for (const dir of BATTLE_DIRECTIONS) {
        const walkTex = `vb_${spec.classId}_${dir}_walk`;
        const walkAnimKey = `${spec.classId}_${dir}_walk`;
        if (!scene.anims.exists(walkAnimKey) && scene.textures.exists(walkTex)) {
          scene.anims.create({
            key: walkAnimKey,
            frames: scene.anims.generateFrameNumbers(walkTex, { start: 0, end: spec.walkFrames - 1 }),
            frameRate: spec.walkFps,
            repeat: -1,
          });
        }

        const idleAnimKey = `${spec.classId}_${dir}_idle`;
        if (!scene.anims.exists(idleAnimKey)) {
          if (spec.hasIdle) {
            const idleTex = `vb_${spec.classId}_${dir}_idle`;
            if (scene.textures.exists(idleTex)) {
              scene.anims.create({
                key: idleAnimKey,
                frames: scene.anims.generateFrameNumbers(idleTex, { start: 0, end: spec.idleFrames - 1 }),
                frameRate: spec.idleFps,
                repeat: -1,
              });
            }
          } else if (scene.textures.exists(walkTex)) {
            scene.anims.create({
              key: idleAnimKey,
              frames: [{ key: walkTex, frame: 0 }],
              frameRate: 4,
              repeat: -1,
            });
          }
        }
      }
    }
  }
}
