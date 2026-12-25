import Phaser from 'phaser';
import { ViewerBattleSnapshot } from "@vlg/shared";

export class UIScene extends Phaser.Scene {
  private statusText: Phaser.GameObjects.Text | null = null;

  constructor() {
    super({ key: 'UIScene' });
  }

  public create(): void {
    this.statusText = this.add
      .text(16, 12, '', {
        fontSize: '12px',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontStyle: 'bold',
        color: '#e2e8f0',
        stroke: '#020617',
        strokeThickness: 3,
      })
      .setDepth(9000);
  }

  public syncHud(snapshot: ViewerBattleSnapshot): void {
    if (!this.statusText) return;
    const sz = snapshot.safeZone;
    const zoneLabel =
      snapshot.subMode === 'last-man-standing'
        ? ` | Zone S${sz.stage}/${sz.totalStages} (${sz.radius}px)`
        : '';
    this.statusText.setText(
      `MAP: ${snapshot.mapId.toUpperCase()} | ALIVE: ${snapshot.aliveCount}/${snapshot.totalPlayers}${zoneLabel}`
    );
  }
}
