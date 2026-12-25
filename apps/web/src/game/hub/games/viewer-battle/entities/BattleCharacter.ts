import Phaser from 'phaser';
import { BATTLE_TEAM_COLORS } from "@vlg/shared";
import { BattleDirection, GamePlayerState } from "@vlg/shared";
import { getCharacterSpec } from '../managers/CharacterRegistry';

export class BattleCharacter {
  public readonly userId: string;
  public readonly container: Phaser.GameObjects.Container;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly teamRing: Phaser.GameObjects.Arc;
  private readonly shieldAura: Phaser.GameObjects.Arc;
  private readonly hpBg: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly nameText: Phaser.GameObjects.Text;
  private lastAnim = '';
  private lastHp = -1;
  private lastAttackTimestamp = 0;
  private currentScale = 0.2;

  constructor(scene: Phaser.Scene, state: GamePlayerState) {
    this.userId = state.userId;
    const spec = getCharacterSpec(state.characterClass);
    const scale = spec.displayHeight / spec.frameHeight;
    this.currentScale = scale;

    this.container = scene.add.container(state.x, state.y);

    this.shadow = scene.add.ellipse(0, 2, 34, 14, 0x000000, 0.38);
    this.teamRing = scene.add.circle(0, 0, 22, 0xffffff, 0);
    this.teamRing.setStrokeStyle(2.5, 0xffffff, 0.9);
    this.teamRing.setVisible(false);

    this.shieldAura = scene.add.circle(0, -24, 28, 0x38bdf8, 0.16);
    this.shieldAura.setStrokeStyle(2, 0x38bdf8, 0.85);
    this.shieldAura.setVisible(false);

    const dir: BattleDirection = state.direction ?? 'down';
    const initialTex = spec.hasIdle
      ? `vb_${spec.classId}_${dir}_idle`
      : `vb_${spec.classId}_${dir}_walk`;

    this.sprite = scene.add.sprite(0, 0, initialTex, 0);
    this.sprite.setOrigin(spec.groundX / spec.frameWidth, spec.groundY / spec.frameHeight);
    this.sprite.setScale(scale);

    const barY = -spec.displayHeight - 8;
    this.hpBg = scene.add.rectangle(0, barY, 44, 5, 0x0f172a, 0.9);
    this.hpFill = scene.add.rectangle(-22, barY, 44, 5, 0x22c55e, 1).setOrigin(0, 0.5);

    this.nameText = scene.add
      .text(0, barY - 12, state.username.slice(0, 11), {
        fontSize: '10px',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontStyle: 'bold',
        color: '#f8fafc',
        stroke: '#020617',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.container.add([
      this.shadow,
      this.teamRing,
      this.sprite,
      this.shieldAura,
      this.hpBg,
      this.hpFill,
      this.nameText,
    ]);
    this.sync(state, Date.now());
  }

  public sync(state: GamePlayerState, now: number): void {
    this.container.setDepth(Math.round(this.container.y));

    if (!state.alive) {
      this.container.setAlpha(0.22);
      this.hpBg.setVisible(false);
      this.hpFill.setVisible(false);
      this.shieldAura.setVisible(false);
      this.teamRing.setVisible(false);
      return;
    }

    this.container.setAlpha(1);
    this.hpBg.setVisible(true);
    this.hpFill.setVisible(true);

    // Team Ring
    if (state.team) {
      const colorNum = Phaser.Display.Color.HexStringToColor(BATTLE_TEAM_COLORS[state.team]).color;
      this.teamRing.setStrokeStyle(2.5, colorNum, 0.95);
      this.teamRing.setVisible(true);
    } else {
      this.teamRing.setVisible(false);
    }

    // Shield & Rage visual states
    const hasShield = (state.shieldUntil ?? 0) > now && (state.shieldHp ?? 0) > 0;
    this.shieldAura.setVisible(hasShield);

    if ((state.rageUntil ?? 0) > now) {
      this.sprite.setTint(0xfca5a5);
    } else if ((state.poisonUntil ?? 0) > now) {
      this.sprite.setTint(0x86efac);
    } else if (this.lastHp > state.hp) {
      this.sprite.setTint(0xf87171);
      this.sprite.scene.time.delayedCall(90, () => {
        if (this.sprite.active) this.sprite.clearTint();
      });
    } else {
      this.sprite.clearTint();
    }
    this.lastHp = state.hp;

    // HP Bar
    const ratio = Math.max(0, Math.min(1, state.hp / Math.max(1, state.maxHp)));
    this.hpFill.width = 44 * ratio;
    this.hpFill.setFillStyle(ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444);

    // Donor prestige: gift supporters get a gold star + gold nameplate
    const isDonor = (state.giftContribution ?? 0) > 0;
    this.nameText.setText(`${isDonor ? '★ ' : ''}${state.username.slice(0, 11)}`);
    this.nameText.setColor(isDonor ? '#fde047' : '#f8fafc');

    // Animation
    const spec = getCharacterSpec(state.characterClass);
    const dir: BattleDirection = state.direction ?? 'down';
    const isMoving = Math.hypot(state.vx ?? 0, state.vy ?? 0) > 6;
    const action = isMoving ? 'walk' : 'idle';
    const animKey = `${spec.classId}_${dir}_${action}`;
    if (this.lastAnim !== animKey && this.sprite.scene.anims.exists(animKey)) {
      this.sprite.play(animKey, true);
      this.lastAnim = animKey;
    }

    // Trigger attack lunge + melee slash/spark effect on every attack timestamp change
    if (state.lastAttackAt && state.lastAttackAt !== this.lastAttackTimestamp) {
      this.lastAttackTimestamp = state.lastAttackAt;
      this.playAttackFeedback(state);
    }
  }

  private playAttackFeedback(state: GamePlayerState): void {
    const scene = this.sprite.scene;
    if (!scene || !this.sprite.active) return;

    const dir = state.direction ?? 'down';
    const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
    const dy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
    const angle = Math.atan2(dy, dx);

    // Directional lunge tween for all classes
    scene.tweens.killTweensOf(this.sprite);
    this.sprite.setPosition(0, 0);
    scene.tweens.add({
      targets: this.sprite,
      x: dx * 12,
      y: dy * 12,
      duration: 75,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    const classId = state.characterClass ?? 'royal';
    const originX = this.container.x;
    const originY = this.container.y - 32;
    const depth = Math.round(this.container.y) + 22;

    const tint =
      classId === 'orc'
        ? 0xfca5a5
        : classId === 'goblin'
          ? 0x86efac
          : classId === 'dwarf'
            ? 0xfde047
            : classId === 'wizard'
              ? 0xa5b4fc
              : classId === 'elf'
                ? 0xbbf7d0
                : 0xffffff;

    if (state.attackStyle === 'ranged') {
      this.playAnim(scene, 'vb_anim_fx_arrow_flight', originX + dx * 18, originY + dy * 18, angle, 34, depth, tint);
      this.playAnim(scene, 'vb_anim_fx_leaf_hit', originX + dx * 38, originY + dy * 38, angle, 28, depth + 1);
    } else if (state.attackStyle === 'magic') {
      this.playAnim(scene, 'vb_anim_fx_cast_sparks', originX + dx * 10, originY + dy * 10, 0, 42, depth, tint);
      this.playAnim(scene, 'vb_anim_fx_fire_impact', originX + dx * 26, originY + dy * 26, angle, 30, depth + 1);
    } else {
      const slashAnim = classId === 'undead' ? 'vb_anim_fx_skeleton_slash' : 'vb_anim_fx_sword_slash';
      const hitAnim = classId === 'undead' ? 'vb_anim_fx_bone_hit' : 'vb_anim_fx_hit_metal';
      this.playAnim(scene, slashAnim, originX + dx * 28, originY + dy * 28, angle, 54, depth, tint);
      this.playAnim(scene, hitAnim, originX + dx * 40, originY + dy * 40, angle, 34, depth + 1);
    }
  }

  private playAnim(
    scene: Phaser.Scene,
    animKey: string,
    x: number,
    y: number,
    rotation: number,
    size: number,
    depth: number,
    tint = 0xffffff
  ): void {
    if (!scene.anims.exists(animKey)) return;
    const anim = scene.anims.get(animKey);
    const first = anim.frames[0]!;
    const sprite = scene.add.sprite(x, y, first.textureKey, first.textureFrame);
    sprite.setRotation(rotation);
    const scale = size / Math.max(sprite.width, sprite.height, 1);
    sprite.setScale(scale);
    sprite.setDepth(depth);
    sprite.setTint(tint);
    sprite.play(animKey);
    sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.destroy());
  }

  public destroy(): void {
    this.container.destroy(true);
  }
}
