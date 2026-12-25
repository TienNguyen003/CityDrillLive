import Phaser from 'phaser';
import { VisualEffectEvent } from "@vlg/shared";

interface FxStyle {
  sheet: string;
  tint: number;
  ring: number;
  /** Class-specific 8-frame impact animation played on top of the sheet. */
  secondary?: string;
  /** Support effects drift upward instead of bursting outward. */
  upward?: boolean;
}

const FX_STYLES: Record<string, FxStyle> = {
  explosion: { sheet: 'fx_explosion', tint: 0xffc078, ring: 0xef4444, secondary: 'vb_anim_fx_bone_shatter' },
  air_support: { sheet: 'fx_explosion', tint: 0x93c5fd, ring: 0x60a5fa },
  fireball: { sheet: 'fx_fireball', tint: 0xffb4a2, ring: 0xf97316, secondary: 'vb_anim_fx_fire_impact' },
  thunder: { sheet: 'fx_thunder', tint: 0xfde047, ring: 0xfacc15, secondary: 'vb_anim_fx_hit_metal' },
  meteor: { sheet: 'fx_meteor', tint: 0xffb86b, ring: 0xf97316 },
  heal: { sheet: 'fx_heal', tint: 0x86efac, ring: 0x22c55e, upward: true },
  shield: { sheet: 'fx_shield', tint: 0x7dd3fc, ring: 0x38bdf8, upward: true },
  rage: { sheet: 'fx_rage', tint: 0xfca5a5, ring: 0xef4444 },
  level_up: { sheet: 'fx_levelup', tint: 0xfde68a, ring: 0xfbbf24, upward: true },
  supply_drop: { sheet: 'fx_heal', tint: 0xfcd34d, ring: 0xf59e0b, upward: true },
  boss_spawn: { sheet: 'fx_meteor', tint: 0xf87171, ring: 0xdc2626 },
};

export class SkillEffectEntity {
  public static spawn(scene: Phaser.Scene, fx: VisualEffectEvent): void {
    const radius = fx.radius ?? 60;
    const style = FX_STYLES[fx.type] ?? FX_STYLES.explosion!;
    const x = fx.x;
    const y = fx.y;

    // 1. Expanding ground ring + white flash
    const ring = scene.add
      .circle(x, y, Math.max(16, radius * 0.35), style.ring, 0.22)
      .setStrokeStyle(3, style.ring, 0.9)
      .setDepth(6000);
    scene.tweens.add({
      targets: ring,
      scaleX: 1.9,
      scaleY: 1.9,
      alpha: 0,
      duration: 480,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    const flash = scene.add.circle(x, y, Math.max(8, radius * 0.2), 0xffffff, 0.85).setDepth(6001);
    scene.tweens.add({
      targets: flash,
      scaleX: 2.4,
      scaleY: 2.4,
      alpha: 0,
      duration: 220,
      onComplete: () => flash.destroy(),
    });

    // 2. Animated 4-frame effect sheet (fx_explosion, fx_fireball, ...)
    const animKey = `${style.sheet}_play`;
    if (scene.anims.exists(animKey)) {
      const first = scene.anims.get(animKey)!.frames[0]!;
      const img = scene.add.sprite(x, y, first.textureKey, first.textureFrame).setDepth(6100);
      const target = Math.max(48, radius * 2.1);
      const scale = target / Math.max(img.width, img.height, 1);
      img.setScale(scale * 0.75);
      img.setTint(style.tint);
      img.play(animKey);
      scene.tweens.add({
        targets: img,
        scale,
        alpha: 0,
        duration: 520,
        ease: 'Quad.easeOut',
        onComplete: () => img.destroy(),
      });
    }

    // 3. Class-specific 8-frame impact animation
    if (style.secondary && scene.anims.exists(style.secondary)) {
      const anim = scene.anims.get(style.secondary)!;
      const first = anim.frames[0]!;
      const angle = Math.random() * Math.PI * 2;
      const sx = x + Math.cos(angle) * radius * 0.25;
      const sy = y + Math.sin(angle) * radius * 0.25;
      const hit = scene.add.sprite(sx, sy, first.textureKey, first.textureFrame).setDepth(6110);
      const hScale = Math.max(40, radius * 0.9) / Math.max(hit.width, hit.height, 1);
      hit.setScale(hScale);
      hit.setRotation(angle);
      hit.setTint(style.tint);
      hit.play(style.secondary);
      hit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => hit.destroy());
    }

    // 4. Radial sparks (or rising motes for support effects)
    const sparkCount = Math.min(10, 4 + Math.round(radius / 24));
    for (let i = 0; i < sparkCount; i++) {
      const a = (Math.PI * 2 * i) / sparkCount + Math.random() * 0.5;
      const dist = radius * (0.45 + Math.random() * 0.5);
      const dot = scene.add
        .circle(x, y, 2 + Math.random() * 2, style.ring, 0.95)
        .setDepth(6050);
      scene.tweens.add({
        targets: dot,
        x: style.upward ? x + (Math.random() - 0.5) * radius * 0.8 : x + Math.cos(a) * dist,
        y: style.upward ? y - radius * (0.5 + Math.random()) : y + Math.sin(a) * dist,
        alpha: 0,
        duration: 380 + Math.random() * 240,
        ease: 'Cubic.easeOut',
        onComplete: () => dot.destroy(),
      });
    }

    // 5. Floating label
    if (fx.label) {
      const txt = scene.add
        .text(x, y - 30, fx.label, {
          fontSize: '12px',
          fontFamily: 'Be Vietnam Pro, system-ui, sans-serif',
          fontStyle: 'bold',
          color: '#f5c451',
          stroke: '#06080f',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(6200);
      scene.tweens.add({
        targets: txt,
        y: fx.y - 58,
        alpha: 0,
        duration: 850,
        onComplete: () => txt.destroy(),
      });
    }
  }
}
