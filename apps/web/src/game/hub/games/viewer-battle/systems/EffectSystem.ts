import Phaser from 'phaser';
import { VisualEffectEvent } from "@vlg/shared";
import { SkillEffectEntity } from '../entities/SkillEffect';
import { battleAudioManager } from '../managers/BattleAudioManager';

export class EffectSystem {
  private lastEffectId = '';
  private activeCount = 0;

  public handleEffect(scene: Phaser.Scene, fx: VisualEffectEvent | null | undefined): void {
    if (!fx || fx.id === this.lastEffectId) return;
    if (this.activeCount > 30) return;

    this.lastEffectId = fx.id;
    this.activeCount += 1;
    SkillEffectEntity.spawn(scene, fx);

    if (fx.type === 'meteor' || fx.type === 'explosion') {
      battleAudioManager.play('explosion');
    } else if (fx.type === 'level_up') {
      battleAudioManager.play('levelup');
    } else if (fx.type === 'boss_spawn') {
      battleAudioManager.play('boss');
    } else {
      battleAudioManager.play('skill');
    }

    scene.time.delayedCall(500, () => {
      this.activeCount = Math.max(0, this.activeCount - 1);
    });
  }
}
