import Phaser from 'phaser';
import { ViewerBattleSnapshot } from "@vlg/shared";

export class VictoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VictoryScene' });
  }

  public create(data?: { snapshot?: ViewerBattleSnapshot }): void {
    const snap = data?.snapshot;
    if (!snap) return;

    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width * 0.72, 260, 0x0f172a, 0.88).setStrokeStyle(3, 0xf59e0b);

    const champ = snap.awards?.top1?.username ?? snap.winners[0]?.username ?? 'CHAMPION';
    const mvp = snap.awards?.mvp?.username ?? champ;
    const topDonor = [...snap.players].sort(
      (a, b) => (b.giftContribution ?? 0) - (a.giftContribution ?? 0)
    )[0];

    this.add
      .text(width / 2, height / 2 - 75, 'VICTORY!', {
        fontSize: '36px',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontStyle: 'bold',
        color: '#fbbf24',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 - 20, `TOP 1: ${champ}`, {
        fontSize: '22px',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 + 25, `MVP: ${mvp}`, {
        fontSize: '16px',
        fontFamily: 'Inter, system-ui, sans-serif',
        color: '#38bdf8',
      })
      .setOrigin(0.5);

    if (topDonor && (topDonor.giftContribution ?? 0) > 0) {
      this.add
        .text(width / 2, height / 2 + 48, `TOP DONOR: ${topDonor.username} (${topDonor.giftContribution})`, {
          fontSize: '13px',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontStyle: 'bold',
          color: '#f9a8d4',
        })
        .setOrigin(0.5);
    }

    if (snap.nextRoundInSeconds !== undefined) {
      this.add
        .text(width / 2, height / 2 + 72, `Next round in ${snap.nextRoundInSeconds}s...`, {
          fontSize: '14px',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontStyle: 'bold',
          color: '#fbbf24',
        })
        .setOrigin(0.5);
    }
  }
}
