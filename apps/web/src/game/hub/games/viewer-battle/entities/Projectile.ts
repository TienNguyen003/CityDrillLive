import Phaser from 'phaser';
import { BattleProjectileState } from "@vlg/shared";

const PROJECTILE_ANIMS: Record<string, string> = {
  fireball: 'vb_anim_fx_fireball_flight',
  magic_bolt: 'vb_anim_fx_fireball_flight',
  arrow: 'vb_anim_fx_arrow_flight',
  poison_bomb: 'fx_poison_play',
};

export class ProjectileEntity {
  public readonly id: string;
  public readonly sprite: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, state: BattleProjectileState) {
    this.id = state.id;
    const animKey = PROJECTILE_ANIMS[state.kind];

    if (animKey && scene.anims.exists(animKey)) {
      const first = scene.anims.get(animKey)!.frames[0]!;
      this.sprite = scene.add.sprite(state.x, state.y, first.textureKey, first.textureFrame);
      this.sprite.play({ key: animKey, repeat: -1 });
    } else {
      // bone_shard & fallbacks: single bone spark frame
      const texKey = scene.textures.exists('vb_fx_bone_hit_2') ? 'vb_fx_bone_hit_2' : 'fx_meteor';
      this.sprite = scene.add.sprite(state.x, state.y, texKey);
    }

    const targetSize = state.kind === 'arrow' ? 30 : 36;
    const scale = targetSize / Math.max(this.sprite.width, this.sprite.height, 1);
    this.sprite.setScale(scale);
    this.sprite.setDepth(5000);
    this.sync(state);
  }

  public sync(state: BattleProjectileState): void {
    this.sprite.setPosition(state.x, state.y);
    this.sprite.setRotation(Math.atan2(state.vy, state.vx));
  }

  public destroy(): void {
    this.sprite.destroy();
  }
}
