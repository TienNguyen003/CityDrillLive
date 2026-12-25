import Phaser from 'phaser';
import {
  EFFECT_SHEETS,
  ENVIRONMENT_IMAGES,
  HERO_SHEETS,
  SURVIVOR_SHEETS,
  ZOMBIE_SHEETS,
} from './AssetManifest';

export function preloadAllGameAssets(scene: Phaser.Scene): void {
  for (const sheet of [...SURVIVOR_SHEETS, ...HERO_SHEETS, ...ZOMBIE_SHEETS, ...EFFECT_SHEETS]) {
    if (!scene.textures.exists(sheet.key)) {
      if (sheet.isSvg) {
        // Use load.image for SVG data URIs to avoid Phaser SVGFile XHRLoader atob() crash
        scene.load.image(`${sheet.key}_raw`, sheet.url);
      } else {
        scene.load.spritesheet(sheet.key, sheet.url, {
          frameWidth: sheet.frameWidth,
          frameHeight: sheet.frameHeight,
        });
      }
    }
  }

  for (const img of ENVIRONMENT_IMAGES) {
    if (!scene.textures.exists(img.key)) {
      scene.load.image(img.key, img.url);
    }
  }
}

export function sliceSvgSpriteSheets(scene: Phaser.Scene): void {
  for (const sheet of [...SURVIVOR_SHEETS, ...HERO_SHEETS, ...ZOMBIE_SHEETS]) {
    if (!sheet.isSvg || scene.textures.exists(sheet.key)) continue;
    const rawKey = `${sheet.key}_raw`;
    if (scene.textures.exists(rawKey)) {
      try {
        const src = scene.textures.get(rawKey).getSourceImage() as HTMLImageElement;
        if (src && src.width > 0 && src.height > 0) {
          scene.textures.addSpriteSheet(sheet.key, src, {
            frameWidth: sheet.frameWidth,
            frameHeight: sheet.frameHeight,
          });
        }
      } catch {
        // Skip invalid SVG texture without crashing scene creation
      }
    }
  }
}
