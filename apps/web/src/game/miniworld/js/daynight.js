// Smooth day/night cycle + additive night lighting + ambient motes.
// The cycle is visual only and never touches gameplay logic.
import { lerp, smooth, clamp, toRgb, hash2 } from './palette.js';

// Keyframes around the cycle (t in 0..1). Colors are multiply-tint colors.
const KEYS = [
  { t: 0.00, c: [255, 176, 156], a: 0.30, night: 0.42, label: 'Bình minh' },
  { t: 0.06, c: [255, 232, 205], a: 0.12, night: 0.00, label: 'Sáng sớm' },
  { t: 0.12, c: [255, 255, 255], a: 0.00, night: 0.00, label: 'Ban ngày' },
  { t: 0.38, c: [255, 250, 235], a: 0.00, night: 0.00, label: 'Ban ngày' },
  { t: 0.46, c: [255, 206, 150], a: 0.20, night: 0.00, label: 'Chiều muộn' },
  { t: 0.53, c: [255, 148, 118], a: 0.33, night: 0.38, label: 'Hoàng hôn' },
  { t: 0.60, c: [128, 122, 196], a: 0.48, night: 0.82, label: 'Chạng vạng' },
  { t: 0.68, c: [74, 94, 166], a: 0.62, night: 1.00, label: 'Ban đêm' },
  { t: 0.88, c: [70, 92, 168], a: 0.62, night: 1.00, label: 'Đêm khuya' },
  { t: 0.95, c: [150, 132, 190], a: 0.44, night: 0.68, label: 'Rạng đông' },
];

export class DayNight {
  constructor(cycleSeconds = 300, startPhase = 0.18) {
    this.cycle = cycleSeconds;
    this.t = startPhase;
    this.preset = 'auto'; // 'auto' | 'day' | 'sunset' | 'night'
    this.label = 'Ban ngày';
    this.night = 0;
    this.tint = { r: 255, g: 255, b: 255, a: 0 };
    this._glowCache = new Map();
    // ambient screen-space motes
    this.fireflies = [];
    this.petals = [];
    for (let i = 0; i < 22; i++) {
      this.fireflies.push({
        x: hash2(i, 1, 7), y: hash2(i, 2, 7), vx: (hash2(i, 3, 7) - 0.5) * 0.012, vy: (hash2(i, 4, 7) - 0.5) * 0.01,
        ph: hash2(i, 5, 7) * Math.PI * 2, sp: 0.8 + hash2(i, 6, 7) * 1.2, r: 8 + hash2(i, 7, 7) * 9,
      });
    }
    for (let i = 0; i < 14; i++) {
      this.petals.push({
        x: hash2(i, 11, 3), y: hash2(i, 12, 3), vy: 0.012 + hash2(i, 13, 3) * 0.022, vx: -0.008 - hash2(i, 14, 3) * 0.012,
        ph: hash2(i, 15, 3) * Math.PI * 2, sp: 1.2 + hash2(i, 16, 3) * 1.6,
        color: ['#ffd1e3', '#fff3b8', '#c9f7c0', '#ffffff'][i % 4], size: 3 + (i % 2),
      });
    }
    this._compute();
  }

  setPreset(preset) {
    this.preset = preset || 'auto';
    if (preset === 'day') this.t = 0.22;
    else if (preset === 'sunset') this.t = 0.52;
    else if (preset === 'night') this.t = 0.76;
    this._compute();
  }

  update(dt) {
    if (this.preset === 'auto') {
      this.t = (this.t + dt / this.cycle) % 1;
    }
    this._compute();
  }

  _compute() {
    const t = this.t;
    const n = KEYS.length;
    let i = n - 1;
    for (let k = 0; k < n; k++) {
      if (t >= KEYS[k].t) i = k;
    }
    const k0 = KEYS[i];
    const k1 = KEYS[(i + 1) % n];
    const t1 = i === n - 1 ? 1 : k1.t;
    const span = Math.max(1e-6, t1 - k0.t);
    const u = smooth(clamp((t - k0.t) / span, 0, 1));
    this.tint.r = lerp(k0.c[0], k1.c[0], u);
    this.tint.g = lerp(k0.c[1], k1.c[1], u);
    this.tint.b = lerp(k0.c[2], k1.c[2], u);
    this.tint.a = lerp(k0.a, k1.a, u);
    this.night = lerp(k0.night, k1.night, u);
    this.label = u < 0.5 ? k0.label : k1.label;
  }

  // Soft multiply tint over the rendered world (screen space).
  drawTint(ctx, w, h) {
    const { r, g, b, a } = this.tint;
    if (a <= 0.004) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  _glowSprite(rgb) {
    const key = rgb.join(',');
    let sp = this._glowCache.get(key);
    if (sp) return sp;
    const size = 96;
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const g = cv.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
    grad.addColorStop(0.35, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.55)`);
    grad.addColorStop(0.7, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.16)`);
    grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    this._glowCache.set(key, cv);
    return cv;
  }

  // Additive radial glow (call inside world transform or screen space).
  drawGlow(ctx, x, y, radius, color = [255, 216, 138], alpha = 1) {
    if (alpha <= 0.01) return;
    const rgb = Array.isArray(color) ? color : (() => { const c = toRgb(color); return [c.r, c.g, c.b]; })();
    const sp = this._glowSprite(rgb);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.drawImage(sp, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  // Screen-space ambient motes: fireflies at night, drifting petals at day.
  drawAmbient(ctx, w, h, nowMs, dt) {
    ctx.save();
    // Petals (day)
    const petalA = clamp((0.55 - this.night) / 0.4, 0, 1);
    if (petalA > 0.02) {
      ctx.globalAlpha = 0.75 * petalA;
      for (const p of this.petals) {
        p.y += p.vy * dt * 60;
        p.x += (p.vx + Math.sin(nowMs / 1400 + p.ph) * 0.012) * dt * 60;
        if (p.y > 1.03) { p.y = -0.03; p.x = hash2(Math.floor(nowMs / 1000), 21, 5); }
        if (p.x < -0.03) p.x = 1.03;
        // only over the canvas viewport (w,h are canvas pixels)
        const px = p.x * w, py = p.y * h;
        ctx.fillStyle = p.color;
        const s = p.size;
        const sway = Math.round(Math.sin(nowMs / 500 + p.ph));
        ctx.fillRect(px + sway, py, s + 1, s - 1);
        ctx.fillRect(px + sway + 1, py - (s - 2), s - 1, s);
      }
    }
    // Fireflies (night)
    const flyA = clamp((this.night - 0.25) / 0.5, 0, 1);
    if (flyA > 0.02) {
      for (const f of this.fireflies) {
        f.x += f.vx * dt * 60;
        f.y += f.vy * dt * 60;
        if (f.x < 0.02) f.x = 0.98; if (f.x > 0.98) f.x = 0.02;
        if (f.y < 0.04) f.y = 0.94; if (f.y > 0.96) f.y = 0.06;
        const px = f.x * w + Math.sin(nowMs / 1100 + f.ph) * 14;
        const py = f.y * h + Math.cos(nowMs / 1300 + f.ph * 1.3) * 10;
        const pulse = 0.45 + 0.55 * Math.max(0, Math.sin(nowMs / (420 / f.sp) + f.ph));
        const a = pulse * flyA;
        this.drawGlow(ctx, px, py, f.r, [210, 255, 140], a * 0.85);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#fbffd0';
        ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
}

export const daynight = new DayNight();
