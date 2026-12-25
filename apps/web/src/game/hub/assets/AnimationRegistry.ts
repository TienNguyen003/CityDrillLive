import Phaser from 'phaser';
import { EFFECT_SHEETS, HERO_SHEETS, SURVIVOR_SHEETS, ZOMBIE_SHEETS } from './AssetManifest';

export function registerAllAnimations(scene: Phaser.Scene): void {
  const characterKeys = [
    ...SURVIVOR_SHEETS.map((s) => s.key),
    ...HERO_SHEETS.map((h) => h.key),
    ...ZOMBIE_SHEETS.map((z) => z.key),
  ];

  for (const key of characterKeys) {
    if (!scene.textures.exists(key)) continue;
    const tex = scene.textures.get(key);
    if (tex.frameTotal <= 1) continue;

    if (!scene.anims.exists(`${key}_idle`)) {
      scene.anims.create({
        key: `${key}_idle`,
        frames: [{ key, frame: 0 }],
        frameRate: 4,
        repeat: -1,
      });
    }
    if (!scene.anims.exists(`${key}_walk`)) {
      scene.anims.create({
        key: `${key}_walk`,
        frames: scene.anims.generateFrameNumbers(key, { frames: [1, 2] }),
        frameRate: 8,
        repeat: -1,
      });
    }
    if (!scene.anims.exists(`${key}_attack`)) {
      scene.anims.create({
        key: `${key}_attack`,
        frames: scene.anims.generateFrameNumbers(key, { frames: [3, 0] }),
        frameRate: 10,
        repeat: 0,
      });
    }
    if (!scene.anims.exists(`${key}_death`)) {
      scene.anims.create({
        key: `${key}_death`,
        frames: [{ key, frame: 5 }],
        frameRate: 1,
        repeat: 0,
      });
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
