import Phaser from 'phaser';
import { ViewerBattleSnapshot } from "@vlg/shared";

export class SafeZoneEntity {
  private graphics: Phaser.GameObjects.Graphics | null = null;

  public draw(scene: Phaser.Scene, sz: ViewerBattleSnapshot['safeZone']): void {
    if (!this.graphics) {
      this.graphics = scene.add.graphics();
      this.graphics.setDepth(4500);
    }
    const g = this.graphics;
    g.clear();

    if (!sz.enabled) return;

    const lineColor = sz.warningActive ? 0xf59e0b : sz.shrinking ? 0xef4444 : 0x38bdf8;
    g.lineStyle(4, lineColor, 0.85);
    g.strokeCircle(sz.x, sz.y, sz.radius);

    if (sz.shrinking && sz.targetRadius < sz.radius) {
      g.lineStyle(2, 0xffffff, 0.45);
      g.strokeCircle(sz.x, sz.y, sz.targetRadius);
    }
  }

  public destroy(): void {
    this.graphics?.destroy();
    this.graphics = null;
  }
}
