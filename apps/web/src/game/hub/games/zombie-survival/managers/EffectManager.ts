import Phaser from 'phaser';
import { GAME_WORLD_WIDTH } from "@vlg/shared";
import { EffectsConfig, VisualEffectEvent } from "@vlg/shared";
import { mapEffectTypeToSheet } from '../../../assets/EffectRegistry';

export class EffectManager {
  private activeCount = 0;
  private readonly maxConcurrent = 30;

  public play(
    scene: Phaser.Scene,
    fx: VisualEffectEvent,
    config?: EffectsConfig
  ): void {
    if (this.activeCount >= this.maxConcurrent) return;
    if (config?.explosions === false && (fx.type === 'explosion' || fx.type === 'air_support')) {
      return;
    }
    if (config?.bossEffects === false && fx.type === 'boss_spawn') {
      return;
    }

    if (fx.type === 'explosion' || fx.type === 'air_support' || fx.type === 'boss_spawn') {
      scene.cameras.main.shake(180, 0.006);
    }

    if (fx.type === 'air_support') {
      const jet = scene.add.image(-100, fx.y, 'airstrike_jet').setDepth(25).setRotation(Math.PI / 2);
      scene.tweens.add({
        targets: jet,
        x: GAME_WORLD_WIDTH + 120,
        duration: 1100,
        onComplete: () => jet.destroy(),
      });
    } else if (fx.type === 'supply_drop') {
      const crate = scene.add.image(fx.x, fx.y - 120, 'prop_supply').setDepth(18);
      scene.tweens.add({
        targets: crate,
        y: fx.y,
        duration: 650,
        ease: 'Bounce.easeOut',
        onComplete: () => scene.time.delayedCall(2200, () => crate.destroy()),
      });
    }

    const sheetKey = mapEffectTypeToSheet(fx.type);
    this.activeCount += 1;
    const fxSprite = scene.add
      .sprite(fx.x, fx.y, sheetKey)
      .setDepth(15)
      .setScale(fx.radius ? Math.max(1.2, fx.radius / 45) : 1.5);
    fxSprite.play(`${sheetKey}_play`);
    fxSprite.once('animationcomplete', () => {
      this.activeCount = Math.max(0, this.activeCount - 1);
      fxSprite.destroy();
    });
  }
}
