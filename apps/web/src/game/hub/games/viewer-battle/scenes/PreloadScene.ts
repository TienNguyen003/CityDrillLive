import Phaser from 'phaser';
import { BattleAssetManager } from '../managers/BattleAssetManager';
import { CharacterAnimationSystem } from '../systems/CharacterAnimationSystem';

export class PreloadScene extends Phaser.Scene {
  private readonly animSystem = new CharacterAnimationSystem();

  constructor() {
    super({ key: 'PreloadScene' });
  }

  public preload(): void {
    const { width, height } = this.scale;
    const barBg = this.add.rectangle(width / 2, height / 2, 320, 14, 0x1e293b);
    const barFill = this.add.rectangle(width / 2 - 160, height / 2, 0, 14, 0xf59e0b).setOrigin(0, 0.5);
    const txt = this.add
      .text(width / 2, height / 2 - 26, 'Loading Viewer Battle Assets...', {
        fontSize: '14px',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    this.load.on('progress', (val: number) => {
      barFill.width = 320 * val;
    });

    this.load.once('complete', () => {
      barBg.destroy();
      barFill.destroy();
      txt.destroy();
    });

    BattleAssetManager.preloadAll(this);
  }

  public create(): void {
    this.animSystem.registerAll(this);
    this.scene.start('BattleScene');
    this.scene.launch('UIScene');
  }
}
