import Phaser from 'phaser';
import { BattleBossState } from "@vlg/shared";
import { getCharacterSpec } from '../managers/CharacterRegistry';

export class BossEntity {
  private container: Phaser.GameObjects.Container | null = null;
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private aura: Phaser.GameObjects.Arc | null = null;
  private hpFill: Phaser.GameObjects.Rectangle | null = null;
  private label: Phaser.GameObjects.Text | null = null;

  public sync(scene: Phaser.Scene, boss: BattleBossState | null | undefined): void {
    if (!boss || boss.hp <= 0) {
      this.destroy();
      return;
    }

    if (!this.container) {
      const spec = getCharacterSpec('orc');
      const scale = (spec.displayHeight * 1.75) / spec.frameHeight;

      this.container = scene.add.container(boss.x, boss.y);
      this.aura = scene.add.circle(0, -30, 54, 0xdc2626, 0.18);
      this.aura.setStrokeStyle(3, 0xef4444, 0.9);

      this.sprite = scene.add.sprite(0, 0, 'vb_orc_down_walk', 0);
      this.sprite.setOrigin(spec.groundX / spec.frameWidth, spec.groundY / spec.frameHeight);
      this.sprite.setScale(scale);
      if (scene.anims.exists('orc_down_walk')) {
        this.sprite.play('orc_down_walk');
      }

      const hpBg = scene.add.rectangle(0, -135, 110, 9, 0x0f172a, 0.95);
      this.hpFill = scene.add.rectangle(-55, -135, 110, 9, 0xdc2626, 1).setOrigin(0, 0.5);
      this.label = scene.add
        .text(0, -152, `${boss.name} (P${boss.phase})`, {
          fontSize: '12px',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontStyle: 'bold',
          color: '#fca5a5',
          stroke: '#020617',
          strokeThickness: 4,
        })
        .setOrigin(0.5);

      this.container.add([this.aura, this.sprite, hpBg, this.hpFill, this.label]);
    }

    this.container.setPosition(boss.x, boss.y);
    this.container.setDepth(Math.round(boss.y) + 5);

    const ratio = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
    if (this.hpFill) this.hpFill.width = 110 * ratio;
    if (this.label) this.label.setText(`${boss.name} [Phase ${boss.phase}]`);
    if (this.aura) {
      const col = boss.phase === 3 ? 0xf97316 : boss.phase === 2 ? 0xa855f7 : 0xef4444;
      this.aura.setStrokeStyle(3, col, 0.95);
    }
  }

  public destroy(): void {
    this.container?.destroy(true);
    this.container = null;
    this.sprite = null;
    this.aura = null;
    this.hpFill = null;
    this.label = null;
  }
}
