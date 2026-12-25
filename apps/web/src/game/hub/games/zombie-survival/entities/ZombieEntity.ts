import Phaser from 'phaser';
import { ZombieState, ZombieType } from "@vlg/shared";
import { Direction4, getDirectionFromDelta } from '../managers/AssetManager';

const REAL_ZOMBIE_MAP: Record<ZombieType, { key: string; scale: number }> = {
  normal: { key: 'real_zombie_1', scale: 1.35 },
  fast: { key: 'real_zombie_2', scale: 1.25 },
  tank: { key: 'real_zombie_3', scale: 1.65 },
  toxic: { key: 'real_zombie_4', scale: 1.4 },
  elite: { key: 'real_zombie_5', scale: 1.75 },
  giant: { key: 'real_zombie_6', scale: 1.95 },
  boss: { key: 'real_zombie_6', scale: 2.45 },
};

const DIR_VECTORS: Record<Direction4, { x: number; y: number }> = {
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
};

/** How long after a server-side hit the bite lunge is shown. */
const ATTACK_WINDOW_MS = 300;

export class ZombieEntity {
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly spriteKey: string;
  private readonly useReal: boolean;
  private facing: Direction4 = 'down';
  private baseX: number;
  private baseY: number;

  constructor(scene: Phaser.Scene, zombie: ZombieState) {
    const cfg = REAL_ZOMBIE_MAP[zombie.type] ?? REAL_ZOMBIE_MAP.normal;
    this.useReal = scene.textures.exists(cfg.key);
    this.spriteKey = this.useReal ? cfg.key : `zombie_${zombie.type === 'elite' ? 'giant' : zombie.type}`;
    const scale = this.useReal ? cfg.scale : zombie.type === 'boss' ? 1.1 : 0.65;

    this.baseX = zombie.x;
    this.baseY = zombie.y;
    this.sprite = scene.add.sprite(zombie.x, zombie.y, this.spriteKey).setDepth(7).setScale(scale);
    this.playAnim(this.useReal ? `${this.spriteKey}_walk_down` : `${this.spriteKey}_walk`);
  }

  private playAnim(key: string): void {
    if (!this.sprite.scene.anims.exists(key)) return;
    if (this.sprite.anims.currentAnim?.key === key) return;
    this.sprite.play(key);
  }

  public sync(zombie: ZombieState): void {
    const dx = zombie.x - this.baseX;
    const dy = zombie.y - this.baseY;
    if (Math.abs(dx) + Math.abs(dy) > 1.0) {
      this.facing = getDirectionFromDelta(dx, dy);
    }
    this.baseX += dx * 0.4;
    this.baseY += dy * 0.4;

    const now = Date.now();
    const attacking = !!zombie.lastAttackAt && now - zombie.lastAttackAt < ATTACK_WINDOW_MS;
    let ox = 0;
    let oy = 0;
    if (attacking) {
      const t = Math.min(1, (now - (zombie.lastAttackAt as number)) / ATTACK_WINDOW_MS);
      const k = Math.sin(t * Math.PI) * 9;
      ox = DIR_VECTORS[this.facing].x * k;
      oy = DIR_VECTORS[this.facing].y * k;
      this.sprite.setTint(0xff9966);
    } else {
      this.sprite.clearTint();
    }

    this.sprite.x = this.baseX + ox;
    this.sprite.y = this.baseY + oy;

    if (this.useReal) {
      this.playAnim(`${this.spriteKey}_walk_${this.facing}`);
    } else {
      this.playAnim(`${this.spriteKey}_walk`);
    }
  }

  public destroy(): void {
    this.sprite.destroy();
  }
}
