import Phaser from 'phaser';

export class SpectatorScene extends Phaser.Scene {
  constructor() {
    super({ key: 'SpectatorScene' });
  }

  public create(): void {
    // Lightweight spectator overlay scene; camera & HUD remain active in BattleScene/UIScene
  }
}
