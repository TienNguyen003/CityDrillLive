import Phaser from 'phaser';
import { GamePlayerState, SurvivorAppearance, ZombieState } from "@vlg/shared";
import { formatDisplayName } from '../config';
import { Direction4, getDirectionFromDelta, SURVIVOR_FX_SEQUENCES } from '../managers/AssetManager';

const REAL_APPEARANCE_KEYS: Record<SurvivorAppearance, string> = {
  wizard: 'real_wizard',
  'royal-legion': 'real_royal_legion',
  elf: 'real_elf',
  dwarf: 'real_dwarf',
};

const REAL_APPEARANCE_LIST = [
  'real_wizard',
  'real_royal_legion',
  'real_elf',
  'real_dwarf',
];

const DIR_VECTORS: Record<Direction4, { x: number; y: number }> = {
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
};

/** How long after a server-side hit the attack is shown. */
const ATTACK_WINDOW_MS = 320;
/** How far a ranged effect flies before the impact plays. */
const FLIGHT_DISTANCE = 170;
const FLIGHT_MS = 300;
/** Delay between the charge effect and the actual hit. */
const CHARGE_MS = 180;
const SPRITE_SCALE = 0.16;

export class SurvivorEntity {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public readonly label: Phaser.GameObjects.Text;
  private readonly scene: Phaser.Scene;
  private spriteKey: string;
  private isRealAsset: boolean;
  private facing: Direction4 = 'down';
  private baseX: number;
  private baseY: number;
  private wasAttacking = false;
  private lastHp: number;
  private impactToggle = false;
  private attackFx: Phaser.GameObjects.Sprite[] = [];

  constructor(scene: Phaser.Scene, player: GamePlayerState) {
    this.scene = scene;
    const preferredKey = (player.appearance
      ? REAL_APPEARANCE_KEYS[player.appearance]
      : REAL_APPEARANCE_LIST[player.avatarIndex % 4])!;

    this.isRealAsset = scene.textures.exists(preferredKey);
    this.spriteKey = this.isRealAsset ? preferredKey : `survivor_${player.avatarIndex % 4}`;
    this.baseX = player.x;
    this.baseY = player.y;
    this.lastHp = player.hp;

    this.sprite = scene.add
      .sprite(player.x, player.y, this.spriteKey)
      .setDepth(6)
      .setScale(this.isRealAsset ? SPRITE_SCALE : 0.68);
    this.playAnim(this.isRealAsset ? `${this.spriteKey}_walk_down` : `${this.spriteKey}_walk`);

    this.label = scene.add
      .text(player.x, player.y - 36, `${formatDisplayName(player.username)} Lv.${player.level}`, {
        fontSize: '11px',
        color: '#f8fafc',
        fontStyle: 'bold',
        stroke: '#020617',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(21);
  }

  private playAnim(key: string): void {
    if (!this.sprite.scene.anims.exists(key)) return;
    if (this.sprite.anims.currentAnim?.key === key) return;
    this.sprite.play(key);
  }

  public sync(player: GamePlayerState, zombies?: ZombieState[]): void {
    const preferredKey = (player.appearance
      ? REAL_APPEARANCE_KEYS[player.appearance]
      : REAL_APPEARANCE_LIST[player.avatarIndex % 4])!;

    const desiredKey = this.isRealAsset ? preferredKey : `survivor_${player.avatarIndex % 4}`;
    if (desiredKey !== this.spriteKey && this.sprite.scene.textures.exists(desiredKey)) {
      this.spriteKey = desiredKey;
      this.sprite.setTexture(this.spriteKey);
    }

    const dx = player.x - this.baseX;
    const dy = player.y - this.baseY;
    const moving = Math.abs(dx) + Math.abs(dy) > 1.5;
    if (moving) {
      this.facing = getDirectionFromDelta(dx, dy);
    }
    this.baseX += dx * 0.35;
    this.baseY += dy * 0.35;

    // Getting bitten triggers the defensive "block" effect (classes that have it).
    if (player.alive && player.hp < this.lastHp - 0.5) {
      this.playFx('block', this.baseX, this.baseY - 12);
    }
    this.lastHp = player.hp;

    const now = Date.now();
    const attacking = !!player.lastAttackAt && now - player.lastAttackAt < ATTACK_WINDOW_MS;
    let ox = 0;
    let oy = 0;
    if (attacking) {
      const t = Math.min(1, (now - (player.lastAttackAt as number)) / ATTACK_WINDOW_MS);
      const k = Math.sin(t * Math.PI) * 12;
      ox = DIR_VECTORS[this.facing].x * k;
      oy = DIR_VECTORS[this.facing].y * k;
      this.sprite.setTint(0xffd166);
    } else {
      this.sprite.clearTint();
    }

    this.sprite.x = this.baseX + ox;
    this.sprite.y = this.baseY + oy;

    if (attacking && !this.wasAttacking) {
      this.playAttackFx(zombies);
    }
    this.wasAttacking = attacking;

    if (!player.alive) {
      this.playAnim(`${this.spriteKey}_death`);
    } else if (this.isRealAsset) {
      const mode = attacking || moving ? 'walk' : 'idle';
      this.playAnim(`${this.spriteKey}_${mode}_${this.facing}`);
    } else {
      this.playAnim(`${this.spriteKey}_walk`);
    }

    this.sprite.setAlpha(player.alive ? 1 : 0.45);
    const donor = (player.giftContribution ?? 0) > 0;
    this.label.setPosition(this.sprite.x, this.sprite.y - 36);
    this.label.setText(`${donor ? '★ ' : ''}${formatDisplayName(player.username)} Lv.${player.level}`);
    this.label.setColor(donor ? '#fde047' : '#f8fafc');
    this.label.setAlpha(player.alive ? 1 : 0.45);
  }

  /** Spawns the class attack effect: charge, then melee swing or flying projectile + impact. */
  private playAttackFx(zombies?: ZombieState[]): void {
    const cfg = SURVIVOR_FX_SEQUENCES[this.spriteKey];
    if (!cfg) return;

    // Aim at the nearest zombie (that is what the server attacks), else straight ahead.
    let targetX = 0;
    let targetY = 0;
    let bestDist = Infinity;
    for (const z of zombies ?? []) {
      const d = Math.hypot(z.x - this.baseX, z.y - this.baseY);
      if (d < bestDist) {
        bestDist = d;
        targetX = z.x;
        targetY = z.y;
      }
    }
    const dir = DIR_VECTORS[this.facing];
    if (bestDist === Infinity) {
      targetX = this.baseX + dir.x * FLIGHT_DISTANCE;
      targetY = this.baseY + dir.y * FLIGHT_DISTANCE;
    }

    const launch = () => this.launchHit(cfg.ranged, targetX, targetY);
    if (cfg.slots.charge) {
      this.playFx('charge', this.baseX, this.baseY - 10);
      this.scene.time.delayedCall(CHARGE_MS, launch);
    } else {
      launch();
    }
  }

  private launchHit(ranged: boolean, targetX: number, targetY: number): void {
    const dir = DIR_VECTORS[this.facing];

    if (!ranged) {
      const swing = this.playFx('flight', this.baseX + dir.x * 26, this.baseY + dir.y * 18 - 10);
      if (swing && this.facing === 'left') swing.setFlipX(true);
      return;
    }

    const startY = this.baseY - 10;
    const flight = this.playFx('flight', this.baseX, startY);
    if (!flight) return;

    const angle = Math.atan2(targetY - startY, targetX - this.baseX);
    if (Math.cos(angle) < 0) {
      flight.setFlipX(true);
      flight.setRotation(angle - Math.PI);
    } else {
      flight.setRotation(angle);
    }

    this.scene.tweens.add({
      targets: flight,
      x: targetX,
      y: targetY - 10,
      duration: FLIGHT_MS,
      ease: 'Linear',
      onComplete: () => {
        // Alternate between the two impact sequences when the pack has both.
        const useAlt =
          this.impactToggle && this.scene.anims.exists(`${this.spriteKey}_fx_impact2`);
        this.impactToggle = !this.impactToggle;
        this.playFx(useAlt ? 'impact2' : 'impact', targetX, targetY - 10);
      },
    });
  }

  /** Creates, plays and auto-destroys one effect sequence. */
  private playFx(slot: string, x: number, y: number): Phaser.GameObjects.Sprite | null {
    const animKey = `${this.spriteKey}_fx_${slot}`;
    const firstFrame = `${animKey}_0`;
    if (!this.scene.anims.exists(animKey) || !this.scene.textures.exists(firstFrame)) return null;

    const fxSprite = this.scene.add.sprite(x, y, firstFrame).setDepth(8).setScale(SPRITE_SCALE);
    fxSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      const idx = this.attackFx.indexOf(fxSprite);
      if (idx >= 0) this.attackFx.splice(idx, 1);
      fxSprite.destroy();
    });
    fxSprite.play(animKey);
    this.attackFx.push(fxSprite);
    return fxSprite;
  }

  public destroy(): void {
    for (const fxSprite of this.attackFx) fxSprite.destroy();
    this.attackFx = [];
    this.sprite.destroy();
    this.label.destroy();
  }
}
