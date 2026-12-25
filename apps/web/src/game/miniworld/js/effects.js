// World-space particle & VFX engine (gift effects, reactions, footsteps, floating text)
// + screen-space flash / map-wide overlays / toast stack. Pooled & capped for stable performance.
import { GIFT_COLORS, PALETTE, clamp, easeOutBack, hash2 } from './palette.js';
import { getGiftDef, giftKeyFromName } from './gifts.js';
import { daynight } from './daynight.js';

const MAX_PARTICLES = 460;
const MAX_TEXTS = 24;
const MAX_RINGS = 24;
const MAX_ARCS = 5;
const MAX_MAP_FX = 4;
const RAINBOW = ['#ff5d6c', '#ffa64d', '#ffe45e', '#6fe07a', '#5cc9ff', '#6f8cff', '#c07bff'];

// Pixel-art fire dragon (CC0 - see ASSET_LICENSES.md). 3-frame flight loop, 96x128 per frame.
// The canvas-drawn dragon is kept as fallback while the sprite loads.
const DRAGON_FRAME_W = 96;
const DRAGON_FRAME_H = 128;
const DRAGON_FRAME_COUNT = 3;
const dragonSprite = new Image();
dragonSprite.src = '/assets/effects/dragon/fire_dragon.png';

export class EffectsManager {
  constructor() {
    this.toasts = [];
    this.particles = [];
    this.floatTexts = [];
    this.rings = [];
    this.arcs = [];
    this.mapFx = [];
    this.worldImpacts = []; // craters, fire trails, UFO scan rings, steam puffs anchored in world coords
    this.buildingHits = new Map(); // building key -> { kind, until, start, intensity }
    this.cityEvent = null; // { kind: 'ufo'|'meteor'|'dragon', until, start }
    this.timers = [];
    this.flash = 0;
    this.time = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.focusFx = null; // gift spotlight that follows a character
    this.worldWidth = 1920;
    this.worldHeight = 1088;
    this._buildingsRef = [];
  }

  setWorldContext(tileMap) {
    if (!tileMap) return;
    this.worldWidth = tileMap.widthPx || 1920;
    this.worldHeight = tileMap.heightPx || 1088;
    this._buildingsRef = tileMap.buildings || [];
    this._tileSize = tileMap.tileSize || 32;
  }

  _addWorldImpact(item) {
    if (this.worldImpacts.length >= 48) this.worldImpacts.shift();
    this.worldImpacts.push({ age: 0, ...item });
  }

  _hitBuildingsNear(wx, wy, radius, kind, duration = 2.2) {
    const ts = this._tileSize || 32;
    for (const b of this._buildingsRef) {
      const bx = (b.tile_x + b.width / 2) * ts;
      const by = (b.tile_y + b.height / 2) * ts;
      const dist = Math.hypot(bx - wx, by - wy);
      if (dist <= radius) {
        const intensity = Math.max(0.25, 1 - dist / radius);
        this.buildingHits.set(b.key || `${b.tile_x},${b.tile_y}`, {
          kind,
          start: this.time,
          until: this.time + duration,
          intensity,
        });
      }
    }
  }

  getBuildingEffect(b) {
    const key = b.key || `${b.tile_x},${b.tile_y}`;
    const hit = this.buildingHits.get(key);
    if (!hit || this.time >= hit.until) return null;
    const rem = clamp((hit.until - this.time) / Math.max(0.1, hit.until - hit.start), 0, 1);
    return { ...hit, rem };
  }

  // Returns active physical/visual impact for any car, NPC, or citizen at world (x, y).
  getEntityImpact(x, y) {
    let liftY = 0;
    let wobble = 0;
    let panic = 0;
    let cheer = 0;
    let kind = null;
    for (const fx of this.mapFx) {
      if (fx.kind === 'ufo' && fx.worldX != null) {
        const d = Math.hypot(x - fx.worldX, y - fx.worldBeamY);
        if (d < 130) {
          const strength = (1 - d / 130);
          liftY = Math.max(liftY, strength * 26);
          wobble = Math.sin(this.time * 12 + x * 0.05) * 4 * strength;
          kind = 'ufo';
        }
      } else if (fx.kind === 'dragon' && fx.headX != null) {
        const d = Math.hypot(x - fx.headX, y - fx.headY);
        if (d < 165) {
          cheer = Math.max(cheer, 1 - d / 165);
          kind = kind || 'dragon';
        }
      }
    }
    for (const imp of this.worldImpacts) {
      if (imp.kind === 'crater' && imp.age < 1.8) {
        const d = Math.hypot(x - imp.x, y - imp.y);
        if (d < 120) {
          panic = Math.max(panic, (1 - d / 120) * (1 - imp.age / 1.8));
          kind = kind || 'meteor';
        }
      } else if (imp.kind === 'fire' && imp.age < 2.2) {
        const d = Math.hypot(x - imp.x, y - imp.y);
        if (d < 110) {
          cheer = Math.max(cheer, (1 - d / 110) * 0.85);
          kind = kind || 'dragon';
        }
      }
    }
    if (!kind && !liftY && !panic && !cheer) return null;
    return { liftY, wobble, panic, cheer, kind };
  }

  pushToast(text, type = 'info') {
    this.toasts.unshift({
      id: `${Date.now()}-${Math.random()}`,
      text,
      type,
      createdAt: performance.now(),
      ttl: 4600,
    });
    if (this.toasts.length > 6) this.toasts.length = 6;
  }

  _addParticle(p) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.splice(0, 40);
    this.particles.push(p);
  }

  _ring(x, y, color, maxR, rate = 1.8, width = 3) {
    if (this.rings.length >= MAX_RINGS) this.rings.splice(0, 6);
    this.rings.push({ x, y, color, r: 6, maxR, life: 1, rate, width });
  }

  _floatText(text, x, y, size, color, opts = {}) {
    if (this.floatTexts.length >= MAX_TEXTS) this.floatTexts.splice(0, 4);
    this.floatTexts.push({
      text, x, y, size, color,
      vy: opts.vy ?? -34,
      life: 1, maxLife: 1,
      decay: opts.decay ?? 0.42, // fraction per second
      age: 0,
      source: opts.source || null,
    });
  }

  _schedule(delay, kind, data) {
    if (this.timers.length >= 32) this.timers.shift();
    this.timers.push({ at: this.time + delay, kind, data });
  }

  _pushMapFx(kind, life, extra = null) {
    // At most one active overlay of each kind, and never more than MAX_MAP_FX at once.
    for (let i = this.mapFx.length - 1; i >= 0; i--) {
      if (this.mapFx[i].kind === kind) this.mapFx.splice(i, 1);
    }
    if (this.mapFx.length >= MAX_MAP_FX) this.mapFx.shift();
    this.mapFx.push({ kind, age: 0, life, seed: Math.random() * 1000, ...(extra || {}) });
  }

  // Reusable radial particle burst.
  _spawnRadial(cfg) {
    const {
      x, y, count, colors,
      speedMin = 40, speedMax = 140, angleMin = 0, angleMax = Math.PI * 2, vyBias = 0,
      grav = 40, drag = 0.94, lifeMin = 0.7, lifeMax = 1.4,
      sizeMin = 3, sizeMax = 6, shapes = ['star'],
      spreadX = 10, spreadY = 10, offsetY = 0,
      swayMin = 0, swayMax = 0, vrMin = -4, vrMax = 4, twinkle = false,
    } = cfg;
    for (let i = 0; i < count; i++) {
      const ang = angleMin + Math.random() * (angleMax - angleMin);
      const sp = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      const sway = swayMin + Math.random() * (swayMax - swayMin);
      this._addParticle({
        x: x + (Math.random() - 0.5) * spreadX,
        y: y + offsetY + (Math.random() - 0.5) * spreadY,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp + vyBias,
        grav, drag, life, maxLife: life,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color: colors[(Math.random() * colors.length) | 0],
        shape: shapes[(Math.random() * shapes.length) | 0],
        rot: Math.random() * 6.28,
        vr: vrMin + Math.random() * (vrMax - vrMin),
        sway, phase: Math.random() * 6.28,
        twinkle: twinkle ? Math.random() * 6.28 : 0,
      });
    }
  }

  // ------------------------------------------------------------ gift effects
  spawnGiftEffect(giftName = 'Gift', effect = 'small', opts = {}) {
    const level = effect === 'large' || effect === 'big' ? 'large' : effect === 'medium' ? 'medium' : 'small';
    const x = opts.x ?? 0, y = opts.y ?? 0;
    const key = giftKeyFromName(giftName);
    const def = key ? getGiftDef(key) : null;
    const colors = GIFT_COLORS[level] || GIFT_COLORS.small;

    switch (key) {
      case 'rose': this._fxRose(x, y, level); break;
      case 'icecream': this._fxIceCream(x, y, level); break;
      case 'fireworks': this._fxFireworks(x, y, level); break;
      case 'rainbow': this._fxRainbow(x, y, level); break;
      case 'luckycat': this._fxLuckyCat(x, y, level); break;
      case 'ufo': this._fxUfo(x, y, level, opts); break;
      case 'meteor': this._fxMeteor(x, y, level, opts); break;
      case 'dragon': this._fxDragon(x, y, level, opts); break;
      default: this._fxGeneric(x, y, level, colors); break;
    }

    // Only the newest gift keeps its headline (prevents stacked titles on quick combos).
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      if (this.floatTexts[i].source === 'gift') this.floatTexts.splice(i, 1);
    }
    const displayName = def ? def.label : giftName;
    const icon = def ? def.icon : '🎁';
    this._floatText(`${icon} ${displayName}!`, x, y - 54, level === 'large' ? 34 : level === 'medium' ? 27 : 21, '#fff6b0', { vy: -30, decay: 0.34, source: 'gift' });
    if (opts.username) {
      const sub = def && def.mapWide ? `từ ${opts.username} • toàn map` : `từ ${opts.username}`;
      this._floatText(sub, x, y - 29, level === 'large' ? 16 : 13, '#ffe9d6', { vy: -22, decay: 0.42, source: 'gift' });
    }

    const flashTable = { rose: 0.06, icecream: 0.06, fireworks: 0.10, rainbow: 0.13, luckycat: 0.18, ufo: 0.14, meteor: 0.23, dragon: 0.24 };
    const base = flashTable[key] ?? (level === 'large' ? 0.24 : level === 'medium' ? 0.13 : 0.06);
    const scale = key ? 1 : (level === 'large' ? 1 : level === 'medium' ? 0.72 : 0.5);
    this.flash = Math.max(this.flash, base * scale);

    if (opts.toast !== false) {
      this.pushToast(`🎁 ${opts.username ? opts.username + ': ' : ''}${giftName} x${opts.quantity || 1} (${level})`);
    }
  }

  // --- Rose: drifting petals + sparkles
  _fxRose(x, y, level) {
    const petals = ['#ff8fb0', '#ff5c8a', '#ffb3d1', '#ffd1e3', '#ffe9f2', '#ff4d7d'];
    this._spawnRadial({
      x, y: y - 4, count: level === 'large' ? 52 : level === 'medium' ? 42 : 34,
      colors: petals, speedMin: 32, speedMax: level === 'large' ? 156 : level === 'medium' ? 128 : 102, vyBias: -44,
      grav: 24, drag: 0.95, lifeMin: 1.1, lifeMax: 2.0, sizeMin: 4, sizeMax: 7,
      shapes: ['petal'], spreadX: 20, spreadY: 14, swayMin: 16, swayMax: 34, vrMin: -5, vrMax: 5,
    });
    this._spawnRadial({
      x, y: y - 6, count: level === 'large' ? 16 : level === 'medium' ? 12 : 10,
      colors: ['#fff3a3', '#ffffff', '#ffd1e3'], speedMin: 32, speedMax: 128, vyBias: -30,
      grav: 18, drag: 0.95, lifeMin: 0.7, lifeMax: 1.3, sizeMin: 3.5, sizeMax: 6, shapes: ['star', 'spark'], twinkle: true,
    });
    this._spawnRadial({
      x, y: y - 10, count: level === 'large' ? 6 : level === 'medium' ? 5 : 4,
      colors: ['#ff7aa8', '#ffb3d1'], speedMin: 20, speedMax: 66, vyBias: -32,
      grav: -10, drag: 0.97, lifeMin: 1.0, lifeMax: 1.5, sizeMin: 5, sizeMax: 7, shapes: ['heart'],
      swayMin: 8, swayMax: 18, vrMin: 0, vrMax: 0,
    });
    this._ring(x, y, '#ff8fb0', level === 'large' ? 96 : level === 'medium' ? 80 : 64, 1.9, 3.5);
    if (level !== 'small') this._ring(x, y, '#ffe9f2', level === 'large' ? 122 : 100, 1.5, 2);
  }

  // --- Ice Cream: frosty snowflakes + ice shards
  _fxIceCream(x, y, level) {
    const snowCols = ['#ffffff', '#d9fbff', '#a9f1ff', '#c9ecff'];
    this._spawnRadial({
      x, y: y - 10, count: level === 'large' ? 36 : level === 'medium' ? 30 : 24,
      colors: snowCols, speedMin: 14, speedMax: 74, vyBias: -34,
      grav: 36, drag: 0.982, lifeMin: 1.3, lifeMax: 2.2, sizeMin: 4, sizeMax: 7,
      shapes: ['snow'], spreadX: 28, spreadY: 22, swayMin: 10, swayMax: 28, vrMin: -1.6, vrMax: 1.6,
    });
    this._spawnRadial({
      x, y: y - 4, count: level === 'large' ? 22 : level === 'medium' ? 18 : 13,
      colors: ['#8be9ff', '#bfeaff', '#ffffff', '#5cc0f0'], speedMin: 48, speedMax: level === 'large' ? 160 : 120,
      grav: 110, drag: 0.94, lifeMin: 0.6, lifeMax: 1.1, sizeMin: 3, sizeMax: 6, shapes: ['spark', 'star'], twinkle: true,
    });
    this._spawnRadial({
      x, y, count: level === 'large' ? 8 : 5, colors: ['#bfeaff', '#ffffff'], speedMin: 6, speedMax: 28,
      grav: 0, drag: 0.97, lifeMin: 0.6, lifeMax: 1.0, sizeMin: 8, sizeMax: 14, shapes: ['glow'],
      spreadX: 30, spreadY: 26, vrMin: 0, vrMax: 0,
    });
    this._ring(x, y, '#8be9ff', level === 'large' ? 98 : level === 'medium' ? 80 : 64, 1.8, 3);
    this._ring(x, y, '#f4fdff', 40, 2.3, 2);
  }

  // --- Fireworks: several staggered starbursts in the sky above the recipient
  _fxFireworks(x, y, level) {
    const palettes = [
      ['#ffd86b', '#ff8fb0', '#fff7d6', '#ff7aa8'],
      ['#8be9ff', '#9dff8a', '#fff7d6', '#5cc0f0'],
      ['#c9a7ff', '#ff8fb0', '#ffd86b', '#ffffff'],
      ['#ff9a52', '#ffd86b', '#ff7a6b', '#fff7d6'],
      ['#9dff8a', '#8be9ff', '#ffd86b', '#ffb3d1'],
    ];
    const bursts = level === 'large' ? 5 : level === 'medium' ? 4 : 3;
    const offsets = [[0, -92], [-68, -116], [62, -128], [-34, -146], [76, -152], [-90, -140]];
    for (let b = 0; b < bursts; b++) {
      const [ox, oy] = offsets[b % offsets.length];
      const data = {
        x: x + ox, y: y + oy,
        colors: palettes[b % palettes.length],
        big: level === 'large' || b === 0,
      };
      if (b === 0) this._fireworkBurst(data.x, data.y, data.colors, data.big);
      else this._schedule(b * 0.22, 'firework', data);
    }
    this._ring(x, y - 40, '#ffd86b', 70, 1.7, 2.5);
  }

  _fireworkBurst(bx, by, colors, big) {
    this._spawnRadial({
      x: bx, y: by, count: big ? 44 : 34, colors,
      speedMin: 50, speedMax: big ? 178 : 146, grav: 74, drag: 0.94,
      lifeMin: 0.9, lifeMax: 1.65, sizeMin: 4.5, sizeMax: big ? 10 : 8,
      shapes: ['star', 'star', 'spark'], twinkle: true,
    });
    this._spawnRadial({
      x: bx, y: by, count: big ? 14 : 9, colors: ['#ffffff', colors[0]],
      speedMin: 20, speedMax: 68, grav: 44, drag: 0.95, lifeMin: 0.9, lifeMax: 1.6,
      sizeMin: 3, sizeMax: 5, shapes: ['spark'],
    });
    this._ring(bx, by, colors[0], big ? 94 : 78, 2.4, 3);
    if (big) this._ring(bx, by, colors[2] || '#ffffff', 62, 2.8, 2.5);
  }

  // --- Rainbow: 7-band arc over the recipient + colourful confetti wave
  _fxRainbow(x, y, level) {
    const radius = level === 'large' ? 98 : level === 'medium' ? 90 : 78;
    if (this.arcs.length >= MAX_ARCS) this.arcs.shift();
    this.arcs.push({ x, y: y - 6, age: 0, life: 2.9, radius, colors: RAINBOW });
    const cols = [...RAINBOW, '#ffffff'];
    this._spawnRadial({
      x, y: y - 6, count: level === 'large' ? 66 : level === 'medium' ? 56 : 44, colors: cols,
      speedMin: 30, speedMax: level === 'medium' || level === 'large' ? 165 : 120, vyBias: -18,
      grav: 64, drag: 0.95, lifeMin: 0.9, lifeMax: 1.7, sizeMin: 3.5, sizeMax: 7,
      shapes: ['confetti', 'star', 'spark'], spreadX: 18, spreadY: 14, swayMin: 6, swayMax: 20, vrMin: -9, vrMax: 9, twinkle: true,
    });
    this._ring(x, y - 6, '#ffd86b', radius + 12, 1.7, 3);
    this._ring(x, y - 6, '#8be9ff', radius - 20, 2.0, 2.5);
  }

  // --- Lucky Cat: golden coin fountain + lucky sparkles (big local effect)
  _fxLuckyCat(x, y, level) {
    const golds = ['#ffd86b', '#ffb347', '#fff3a3', '#ffca4a'];
    const coins = level === 'large' ? 46 : level === 'medium' ? 34 : 22;
    for (let i = 0; i < coins; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.3;
      const sp = 118 + Math.random() * (level === 'large' ? 155 : 115);
      const life = 0.9 + Math.random() * 0.65;
      this._addParticle({
        x: x + (Math.random() - 0.5) * 18, y: y + 2 + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * sp * 0.85, vy: Math.sin(ang) * sp,
        grav: 272, drag: 0.995, life, maxLife: life,
        size: 7 + Math.random() * 3, color: Math.random() < 0.25 ? '#fff3a3' : '#ffd86b',
        shape: 'coin', rot: Math.random() * 6.28, vr: 8 + Math.random() * 6, sway: 0, phase: 0,
      });
    }
    this._spawnRadial({
      x, y: y - 6, count: level === 'large' ? 36 : level === 'medium' ? 28 : 18,
      colors: [...golds, '#ffffff'], speedMin: 40, speedMax: level === 'large' ? 170 : 120,
      vyBias: -16, grav: 30, drag: 0.94, lifeMin: 0.7, lifeMax: 1.4, sizeMin: 3.5, sizeMax: 7,
      shapes: ['star', 'star', 'spark'], spreadX: 16, spreadY: 12, twinkle: true,
    });
    this._spawnRadial({
      x, y: y - 12, count: level === 'large' ? 6 : 4, colors: ['#ff7aa8', '#ffd86b'],
      speedMin: 24, speedMax: 62, vyBias: -34, grav: -8, drag: 0.97, lifeMin: 1.0, lifeMax: 1.5,
      sizeMin: 5, sizeMax: 7, shapes: ['heart'], swayMin: 8, swayMax: 18, vrMin: 0, vrMax: 0,
    });
    this._spawnRadial({
      x, y, count: 6, colors: ['#ffd86b', '#ffe9a8'], speedMin: 8, speedMax: 34,
      grav: 0, drag: 0.97, lifeMin: 0.6, lifeMax: 1.0, sizeMin: 10, sizeMax: 18, shapes: ['glow'],
      spreadX: 26, spreadY: 20, vrMin: 0, vrMax: 0,
    });
    this._ring(x, y, '#ffd86b', level === 'large' ? 120 : level === 'medium' ? 96 : 70, 1.7, 4);
    this._ring(x, y, '#ff9a52', level === 'large' ? 150 : 118, 1.35, 2.5);
  }

  // --- UFO: saucer flies across the city in world-space with an active tractor beam
  _fxUfo(x, y, level, opts) {
    const b = opts.bounds;
    const minX = b ? b.left - 80 : Math.max(0, x - 480);
    const maxX = b ? b.right + 80 : Math.min(this.worldWidth, x + 480);
    const beamY = b ? (b.top + b.bottom) * 0.56 : y;
    this._pushMapFx('ufo', 4.6, {
      startX: minX, endX: maxX, baseY: beamY,
      worldX: minX, worldBeamY: beamY, lastScanX: -9999,
    });
    this.cityEvent = { kind: 'ufo', start: this.time, until: this.time + 5.2 };
    this._spawnRadial({
      x, y: y - 4, count: 34, colors: ['#9dff8a', '#8be9ff', '#d9fbff', '#ffffff'],
      speedMin: 40, speedMax: 156, grav: 20, drag: 0.95, lifeMin: 0.7, lifeMax: 1.35,
      sizeMin: 3, sizeMax: 6.5, shapes: ['star', 'spark'], twinkle: true,
    });
    this._ring(x, y, '#8be9ff', 96, 1.7, 3);
    this._ring(x, y, '#9dff8a', 66, 2.1, 2.5);
    this._hitBuildingsNear(x, y, 220, 'ufo', 3.0);
    this._addWorldImpact({ kind: 'scancircle', x, y: y + 8, r: 44, life: 12.0 });
  }

  // --- Meteor: real world-space meteor strikes leaving craters, building shakes & shockwaves
  _fxMeteor(x, y, level, opts) {
    this._pushMapFx('meteor', 4.5);
    this.cityEvent = { kind: 'meteor', start: this.time, until: this.time + 5.2 };
    this.shake = Math.max(this.shake, 1.0);
    const b = opts.bounds;
    const left = b ? b.left + 60 : Math.max(80, x - 420);
    const right = b ? b.right - 60 : Math.min(this.worldWidth - 80, x + 420);
    const top = b ? b.top + 80 : Math.max(80, y - 240);
    const bottom = b ? b.bottom - 50 : Math.min(this.worldHeight - 80, y + 240);

    // Immediate primary strike near target
    this._meteorStrike(x, y + 10, true);

    // 8 staggered impacts across the visible city
    for (let i = 0; i < 8; i++) {
      const tx = left + hash2(i, 19, this.time * 10) * Math.max(80, right - left);
      const ty = top + hash2(i, 29, this.time * 10) * Math.max(80, bottom - top);
      this._schedule(0.32 + i * 0.38, 'meteor_strike', { x: tx, y: ty, big: i % 3 === 0 });
    }
  }

  _meteorStrike(wx, wy, big = false) {
    this.shake = Math.max(this.shake, big ? 0.9 : 0.55);
    this.flash = Math.max(this.flash, big ? 0.14 : 0.08);
    this._addWorldImpact({ kind: 'crater', x: wx, y: wy, r: big ? 30 : 22, life: 16.0 });
    this._hitBuildingsNear(wx, wy, big ? 210 : 155, 'meteor', 2.2);
    this._ring(wx, wy, '#ffb347', big ? 135 : 95, 1.4, big ? 5 : 3.5);
    this._ring(wx, wy, '#ff5a2a', big ? 95 : 64, 1.9, 3);
    this._spawnRadial({
      x: wx, y: wy, count: big ? 28 : 18,
      colors: ['#ffe27a', '#ffb347', '#ff7a2f', '#ff4d2a', '#6b5349'],
      speedMin: 46, speedMax: big ? 186 : 138, grav: 130, drag: 0.93,
      lifeMin: 0.65, lifeMax: 1.35, sizeMin: 3.5, sizeMax: big ? 8 : 6,
      shapes: ['fire', 'fire', 'spark'], twinkle: true,
    });
  }

  // --- Dragon: fire dragon weaving across the city leaving blazing luck trails & cheering residents
  _fxDragon(x, y, level, opts) {
    const b = opts.bounds;
    const minX = b ? b.left - 90 : Math.max(0, x - 480);
    const maxX = b ? b.right + 90 : Math.min(this.worldWidth, x + 480);
    const midY = b ? (b.top + b.bottom) * 0.52 : y;
    this._pushMapFx('dragon', 4.8, {
      startX: minX, endX: maxX, baseY: midY,
      headX: minX, headY: midY, lastFireX: -9999,
    });
    this.cityEvent = { kind: 'dragon', start: this.time, until: this.time + 5.5 };
    this.shake = Math.max(this.shake, 0.45);
    this._hitBuildingsNear(x, y, 220, 'dragon', 3.0);
    this._addWorldImpact({ kind: 'fire', x, y: y + 8, r: 24, life: 12.0 });
    this._spawnRadial({
      x, y, count: 38, colors: ['#ffe27a', '#ffb347', '#ff7a2f', '#e2431f', '#ff5a2a'],
      speedMin: 40, speedMax: 172, grav: -28, drag: 0.94, lifeMin: 0.8, lifeMax: 1.65,
      sizeMin: 3.5, sizeMax: 8, shapes: ['fire', 'fire', 'star', 'spark'], twinkle: true,
    });
    this._ring(x, y, '#ffe27a', 132, 1.2, 5);
    this._ring(x, y, '#ff7a2f', 98, 1.6, 4);
    this._ring(x, y, '#e2431f', 68, 2.0, 3);
  }

  // Unknown gift names keep the classic tiered burst.
  _fxGeneric(x, y, level, colors) {
    const count = level === 'large' ? 84 : level === 'medium' ? 54 : 26;
    const big = level === 'large' ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      const c = colors[(Math.random() * colors.length) | 0];
      if (r < 0.42) {
        const ang = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * (level === 'large' ? 170 : level === 'medium' ? 130 : 95);
        const life = 0.7 + Math.random() * 0.6;
        this._addParticle({
          x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 25,
          grav: 55, drag: 0.94, life, maxLife: Math.max(1.3, life),
          size: 4 + Math.random() * (level === 'large' ? 6 : 4), color: c,
          shape: Math.random() < 0.6 ? 'star' : 'spark',
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 6, twinkle: Math.random() * 6.28,
          sway: 0, phase: 0,
        });
      } else if (r < 0.72) {
        const life = 1.0 + Math.random() * 0.7;
        this._addParticle({
          x: x + (Math.random() - 0.5) * 34, y: y - 8 + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 150, vy: -80 - Math.random() * (level === 'large' ? 190 : 120),
          grav: 190, drag: 0.985, life, maxLife: Math.max(1.7, life),
          size: 4 + Math.random() * 3, color: c, shape: 'confetti',
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14,
          sway: 18 + Math.random() * 14, phase: Math.random() * 6.28,
        });
      } else if (r < 0.87) {
        const life = 1.1 + Math.random() * 0.7;
        this._addParticle({
          x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 26, vy: -34 - Math.random() * 46,
          grav: -8, drag: 0.992, life, maxLife: Math.max(1.8, life),
          size: 6 + Math.random() * 4, color: Math.random() < 0.5 ? PALETTE.pink : '#ff5c8a',
          shape: 'heart', rot: 0, vr: 0, sway: 16 + Math.random() * 12, phase: Math.random() * 6.28,
        });
      } else if (r < 0.96) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const sp = 120 + Math.random() * 130;
        const life = 0.85 + Math.random() * 0.4;
        this._addParticle({
          x, y: y + 2, vx: Math.cos(ang) * sp * 0.8, vy: Math.sin(ang) * sp,
          grav: 260, drag: 0.995, life, maxLife: Math.max(1.25, life),
          size: 7 + Math.random() * 2, color: Math.random() < 0.25 ? '#fff3a3' : PALETTE.gold,
          shape: 'coin', rot: 0, vr: 8, sway: 0, phase: 0,
        });
      } else {
        const life = 0.5 + Math.random() * 0.4;
        this._addParticle({
          x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20,
          grav: 0, drag: 0.9, life, maxLife: Math.max(0.9, life),
          size: 9 + Math.random() * 8, color: c, shape: 'glow',
          rot: 0, vr: 0, sway: 0, phase: 0,
        });
      }
    }
    this._ring(x, y, colors[0], level === 'large' ? 120 : level === 'medium' ? 82 : 52, level === 'large' ? 1.35 : 1.8, level === 'large' ? 5 : 3);
    if (big) this._ring(x, y, colors[1], 150, 1.05, 4);
  }

  spawnJoinEffect(name = 'Player', opts = {}) {
    const x = opts.x ?? 0, y = opts.y ?? 0;
    const colors = [PALETTE.sky, PALETTE.lime, PALETTE.gold, PALETTE.cream, PALETTE.pinkLight];
    this._spawnRadial({
      x, y, count: 26, colors, speedMin: 45, speedMax: 155, vyBias: -30,
      grav: 30, drag: 0.93, lifeMin: 0.6, lifeMax: 1.2, sizeMin: 4, sizeMax: 8,
      shapes: ['star', 'spark'], twinkle: true,
    });
    this._spawnRadial({
      x, y, count: 4, colors: [PALETTE.lime], speedMin: 16, speedMax: 50, vyBias: -34,
      grav: -6, drag: 0.99, lifeMin: 1.0, lifeMax: 1.6, sizeMin: 6, sizeMax: 9,
      shapes: ['heart'], spreadX: 30, spreadY: 12, swayMin: 10, swayMax: 18, vrMin: 0, vrMax: 0,
    });
    this._ring(x, y, PALETTE.sky, 58, 1.9, 3);
    this._floatText(`✨ ${name} đã tham gia!`, x, y - 32, 20, '#bfffc8', { vy: -26, decay: 0.36 });
  }

  // small reaction burst attached to a character (gift recipient / celebrate)
  spawnReaction(x, y, kind = 'heart') {
    const n = kind === 'celebrate' ? 10 : 7;
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const sp = 34 + Math.random() * 46;
      const hearts = kind !== 'celebrate';
      const life = 0.7 + Math.random() * 0.5;
      this._addParticle({
        x: x + (Math.random() - 0.5) * 16, y: y - 22 + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 18,
        grav: -10, drag: 0.95, life, maxLife: 1.2,
        size: hearts ? 6 + Math.random() * 3 : 4 + Math.random() * 4,
        color: hearts ? (Math.random() < 0.5 ? PALETTE.pink : '#ff5c8a') : [PALETTE.gold, PALETTE.sky, PALETTE.lime][i % 3],
        shape: hearts ? 'heart' : 'star', rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 4,
        sway: hearts ? 14 : 0, phase: Math.random() * 6.28, twinkle: Math.random() * 6.28,
      });
    }
  }

  emitDust(x, y) {
    if (this.particles.length > MAX_PARTICLES - 60) return;
    this._addParticle({
      x: x + (Math.random() - 0.5) * 8, y: y + 7 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 18, vy: -6 - Math.random() * 10,
      grav: 6, drag: 0.93, life: 0.32 + Math.random() * 0.18, maxLife: 0.5,
      size: 3 + Math.random() * 3, color: 'rgba(255,250,235,0.55)', shape: 'dust',
      rot: 0, vr: 0, sway: 0, phase: 0,
    });
  }

  // Golden spotlight ring under a gift recipient. `ref` is the live character object
  // (renderX/renderY update every frame), so the ring follows them while they walk.
  focusSpotlight(ref, x, y, ms = 6000) {
    this.focusFx = { ref: ref || null, x, y, until: this.time + ms / 1000 };
  }

  // --------------------------------------------------------------- simulation
  update(dt) {
    this.time += dt;
    const now = performance.now();
    if (this.toasts.length) {
      this.toasts = this.toasts.filter((t) => now - t.createdAt < t.ttl);
    }

    // scheduled bursts (fireworks)
    for (let i = this.timers.length - 1; i >= 0; i--) {
      if (this.time >= this.timers[i].at) {
        const tm = this.timers.splice(i, 1)[0];
        this._runTimer(tm);
      }
    }

    const ps = this.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps.splice(i, 1); continue; }
      const drag = Math.pow(p.drag ?? 0.98, dt * 60);
      p.vx *= drag;
      p.vy = (p.vy + (p.grav || 0) * dt) * drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.sway) p.x += Math.sin(this.time * 3.2 + p.phase) * p.sway * dt;
      p.rot += (p.vr || 0) * dt;
    }
    const fs = this.floatTexts;
    for (let i = fs.length - 1; i >= 0; i--) {
      const t = fs[i];
      t.age += dt;
      t.life -= t.decay * dt;
      t.y += t.vy * dt;
      if (t.life <= 0) fs.splice(i, 1);
    }
    const rs = this.rings;
    for (let i = rs.length - 1; i >= 0; i--) {
      const r = rs[i];
      r.life -= r.rate * dt;
      r.r += (r.maxR - r.r) * Math.min(1, dt * 7);
      if (r.life <= 0) rs.splice(i, 1);
    }
    const as = this.arcs;
    for (let i = as.length - 1; i >= 0; i--) {
      as[i].age += dt;
      if (as[i].age >= as[i].life) as.splice(i, 1);
    }
    const mf = this.mapFx;
    for (let i = mf.length - 1; i >= 0; i--) {
      const fx = mf[i];
      fx.age += dt;
      if (fx.age >= fx.life) { mf.splice(i, 1); continue; }
      if (fx.kind === 'ufo' && fx.startX != null) {
        const p = clamp(fx.age / Math.max(0.1, fx.life - 0.4), 0, 1);
        fx.worldX = fx.startX + (fx.endX - fx.startX) * p;
        fx.worldBeamY = fx.baseY + Math.sin(fx.age * 3.0 + fx.seed) * 44;
        if (Math.abs(fx.worldX - fx.lastScanX) > 170) {
          fx.lastScanX = fx.worldX;
          this._addWorldImpact({ kind: 'scancircle', x: fx.worldX, y: fx.worldBeamY, r: 42, life: 11.0 });
          this._hitBuildingsNear(fx.worldX, fx.worldBeamY, 170, 'ufo', 2.2);
          this._spawnRadial({
            x: fx.worldX, y: fx.worldBeamY, count: 10,
            colors: ['#9dff8a', '#8be9ff', '#ffffff'],
            speedMin: 18, speedMax: 58, vyBias: -45, grav: -18, drag: 0.96,
            lifeMin: 0.7, lifeMax: 1.2, sizeMin: 3, sizeMax: 5, shapes: ['star', 'spark'], twinkle: true,
          });
        }
      } else if (fx.kind === 'dragon' && fx.startX != null) {
        const p = clamp(fx.age / Math.max(0.1, fx.life - 0.45), 0, 1);
        fx.headX = fx.startX + (fx.endX - fx.startX) * p;
        fx.headY = fx.baseY + Math.sin(p * Math.PI * 2.2 + fx.seed) * 95;
        if (Math.abs(fx.headX - fx.lastFireX) > 135) {
          fx.lastFireX = fx.headX;
          this._addWorldImpact({ kind: 'fire', x: fx.headX, y: fx.headY, r: 22, life: 11.0 });
          this._hitBuildingsNear(fx.headX, fx.headY, 175, 'dragon', 2.4);
          // Dragon showers golden coins & fire sparks onto the city below
          for (let k = 0; k < 4; k++) {
            this._addParticle({
              x: fx.headX + (Math.random() - 0.5) * 32,
              y: fx.headY - 26 + (Math.random() - 0.5) * 16,
              vx: (Math.random() - 0.5) * 48,
              vy: 30 + Math.random() * 55,
              grav: 160, drag: 0.98, life: 0.9 + Math.random() * 0.4, maxLife: 1.3,
              size: 6, color: '#ffd86b', shape: 'coin', rot: 0, vr: 8, sway: 0, phase: 0,
            });
          }
        }
      }
    }

    // World-space persistent city impacts (craters, fire trails, UFO scan rings)
    for (let i = this.worldImpacts.length - 1; i >= 0; i--) {
      const imp = this.worldImpacts[i];
      imp.age += dt;
      if (imp.age >= imp.life) { this.worldImpacts.splice(i, 1); continue; }
      // Smoke & embers rising from fresh craters and fire patches
      if ((imp.kind === 'crater' || imp.kind === 'fire') && imp.age < imp.life * 0.7 && Math.random() < dt * 3.5) {
        this._addParticle({
          x: imp.x + (Math.random() - 0.5) * imp.r,
          y: imp.y + (Math.random() - 0.5) * imp.r * 0.45,
          vx: (Math.random() - 0.5) * 14,
          vy: -16 - Math.random() * 24,
          grav: -8, drag: 0.97,
          life: 0.55 + Math.random() * 0.4, maxLife: 0.95,
          size: imp.kind === 'fire' ? 4 : 3.5,
          color: imp.kind === 'fire' ? (Math.random() < 0.5 ? '#ffb347' : '#ff6b35') : 'rgba(85,78,84,0.65)',
          shape: imp.kind === 'fire' ? 'fire' : 'dust',
          rot: 0, vr: 0, sway: 8, phase: Math.random() * 6.28,
        });
      }
    }
    for (const [k, hit] of this.buildingHits.entries()) {
      if (this.time >= hit.until) this.buildingHits.delete(k);
    }
    if (this.cityEvent && this.time >= this.cityEvent.until) this.cityEvent = null;

    if (this.shake > 0.001) {
      this.shake = Math.max(0, this.shake - dt * 1.9);
      this.shakeX = Math.round((Math.random() * 2 - 1) * this.shake * 8);
      this.shakeY = Math.round((Math.random() * 2 - 1) * this.shake * 6);
    } else {
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
    this.flash = Math.max(0, this.flash - dt * 1.5);
    if (this.focusFx && this.time >= this.focusFx.until) this.focusFx = null;
  }

  _runTimer(tm) {
    if (tm.kind === 'firework') {
      const d = tm.data;
      this._fireworkBurst(d.x, d.y, d.colors, d.big);
    } else if (tm.kind === 'meteor_strike') {
      const d = tm.data;
      this._meteorStrike(d.x, d.y, d.big);
    }
  }

  // Ground-level world-space city impacts (drawn right above roads/grass, below buildings/characters).
  drawWorldGroundImpacts(ctx) {
    if (!this.worldImpacts.length && !this.mapFx.length) return;
    ctx.save();
    for (const imp of this.worldImpacts) {
      const fadeIn = clamp(imp.age / 0.18, 0, 1);
      const fadeOut = clamp((imp.life - imp.age) / 2.2, 0, 1);
      const alpha = fadeIn * fadeOut;
      if (alpha <= 0.01) continue;
      ctx.globalAlpha = alpha;
      const x = Math.round(imp.x), y = Math.round(imp.y), r = imp.r;
      if (imp.kind === 'crater') {
        // Scorch halo + dark crater basin + glowing molten cracks
        ctx.fillStyle = 'rgba(26, 18, 16, 0.55)';
        ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(54, 42, 38, 0.85)';
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.78, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(22, 16, 16, 0.9)';
        ctx.beginPath(); ctx.ellipse(x, y + 1, r * 0.52, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
        // Cooling magma glow inside cracks
        const heat = clamp(1 - imp.age / (imp.life * 0.55), 0, 1);
        if (heat > 0.05) {
          ctx.fillStyle = `rgba(255, 128, 42, ${(heat * 0.85).toFixed(2)})`;
          ctx.fillRect(x - 6, y - 1, 12, 2);
          ctx.fillRect(x - 2, y - 3, 3, 6);
        }
      } else if (imp.kind === 'scancircle') {
        // Glowing UFO crop-circle / energy ring on the ground
        const pulse = 0.65 + 0.35 * Math.sin(this.time * 6 + x);
        ctx.strokeStyle = `rgba(110, 255, 200, ${(0.75 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(139, 233, 255, ${(0.6 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.58, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (imp.kind === 'fire') {
        // Golden-orange dragon fire patch on the street/lawn
        const flick = 0.75 + 0.25 * Math.sin(this.time * 11 + x);
        ctx.fillStyle = 'rgba(42, 20, 12, 0.35)';
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255, 118, 38, ${(0.58 * flick).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.72, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255, 224, 110, ${(0.68 * flick).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(x, y - 1, r * 0.4, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Active UFO ground tractor beam footprint in world space
    for (const fx of this.mapFx) {
      if (fx.kind === 'ufo' && fx.worldX != null) {
        const env = Math.min(1, fx.age / 0.3) * Math.min(1, Math.max(0, (fx.life - fx.age) / 0.5));
        ctx.globalAlpha = env * 0.65;
        ctx.fillStyle = 'rgba(130, 255, 205, 0.35)';
        ctx.beginPath(); ctx.ellipse(fx.worldX, fx.worldBeamY, 84, 42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#9dff8a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(fx.worldX, fx.worldBeamY, 84, 42, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- rendering
  drawWorld(ctx) {
    // gift spotlight ring (follows the gifted character)
    if (this.focusFx) {
      const f = this.focusFx;
      const fx = f.ref ? (f.ref.renderX ?? f.ref.x ?? f.x) : f.x;
      const fy = f.ref ? (f.ref.renderY ?? f.ref.y ?? f.y) : f.y;
      const left = Math.max(0, f.until - this.time);
      const fade = Math.min(1, left / 0.5);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
      ctx.save();
      ctx.globalAlpha = (0.55 + pulse * 0.35) * fade;
      ctx.strokeStyle = '#ffd86b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(fx, fy + 9, 19 + pulse * 5, 6.5 + pulse * 1.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.3 * fade;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.ellipse(fx, fy + 9, 16 + pulse * 4, 5 + pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      // rising sparkles around the character
      ctx.globalAlpha = 0.85 * fade;
      ctx.fillStyle = '#fff3b8';
      for (let i = 0; i < 3; i++) {
        const t = (this.time * 0.9 + i / 3) % 1;
        const sx = fx + Math.sin(this.time * 2.1 + i * 2.1) * 17;
        const sy = fy + 6 - t * 40;
        if (t < 0.15 || t > 0.85) continue;
        ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
      }
      ctx.restore();
    }

    // rainbow arcs
    if (this.arcs.length) {
      ctx.save();
      for (const a of this.arcs) {
        const env = Math.min(1, a.age / 0.25) * Math.min(1, Math.max(0, (a.life - a.age) / 0.5));
        if (env <= 0.01) continue;
        const grow = 0.8 + 0.2 * Math.min(1, a.age / 0.45);
        const cx = Math.round(a.x), cy = Math.round(a.y);
        ctx.lineCap = 'butt';
        for (let i = 0; i < a.colors.length; i++) {
          ctx.globalAlpha = env * (0.8 - i * 0.02);
          ctx.strokeStyle = a.colors[i];
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2, (a.radius - i * 4.5) * grow), Math.PI + 0.03, Math.PI * 2 - 0.03);
          ctx.stroke();
        }
        // pixel cloud puffs at both ends of the rainbow
        ctx.globalAlpha = env;
        const r = Math.round(a.radius * grow);
        for (const sx of [-1, 1]) {
          const bx = cx + sx * r, by = cy;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bx - 12, by - 6, 24, 10);
          ctx.fillRect(bx - 6, by - 12, 14, 8);
          ctx.fillStyle = '#d9f4ff';
          ctx.fillRect(bx - 14, by + 2, 28, 4);
        }
      }
      ctx.restore();
    }

    // expanding rings
    if (this.rings.length) {
      ctx.save();
      for (const r of this.rings) {
        const a = clamp(r.life, 0, 1);
        ctx.globalAlpha = a * 0.8;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width * (0.4 + a * 0.6);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // particles
    for (const p of this.particles) {
      const frac = clamp(p.life / (p.maxLife || 1), 0, 1);
      const a = p.shape === 'dust' ? frac * 0.8 : Math.min(1, frac * 2.4);
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      switch (p.shape) {
        case 'star': {
          const tw = 0.65 + 0.35 * Math.sin(this.time * 9 + (p.twinkle || 0));
          const s = p.size * (0.55 + frac * 0.55) * tw;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot * 0.5);
          ctx.fillStyle = p.color;
          ctx.fillRect(-s, -s * 0.2, s * 2, s * 0.4);
          ctx.fillRect(-s * 0.2, -s, s * 0.4, s * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-s * 0.22, -s * 0.22, s * 0.44, s * 0.44);
          ctx.restore();
          break;
        }
        case 'spark': {
          const s = p.size * (0.5 + frac * 0.5);
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.round(s), Math.round(s));
          break;
        }
        case 'confetti': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          const s = p.size;
          ctx.fillRect(-s, -s * 0.45, s * 2, s * 0.9);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(-s, -s * 0.45, s * 0.8, s * 0.35);
          ctx.restore();
          break;
        }
        case 'heart': {
          const s = Math.max(1, Math.round(p.size / 7));
          const w = 7 * s, h = 6 * s;
          const ox = Math.round(p.x - w / 2), oy = Math.round(p.y - h / 2);
          ctx.fillStyle = p.color;
          ctx.fillRect(ox + s, oy, s * 2, s);
          ctx.fillRect(ox + 4 * s, oy, s * 2, s);
          ctx.fillRect(ox, oy + s, s * 7, s * 2);
          ctx.fillRect(ox + s, oy + 3 * s, s * 5, s);
          ctx.fillRect(ox + 2 * s, oy + 4 * s, s * 3, s);
          ctx.fillRect(ox + 3 * s, oy + 5 * s, s, s);
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(ox + 1.5 * s, oy + s, s, s);
          break;
        }
        case 'coin': {
          const s = p.size * (0.8 + 0.2 * Math.sin(p.rot));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fillStyle = '#b9791f';
          ctx.fillRect(-s / 2, -s / 2, s, s);
          ctx.fillStyle = p.color;
          ctx.fillRect(-s / 2 + 1, -s / 2 + 1, s - 2, s - 2);
          ctx.fillStyle = '#fff6c4';
          ctx.fillRect(-s / 4, -s / 4, s / 3, s / 2);
          ctx.restore();
          break;
        }
        case 'dust': {
          const s = p.size * (1.2 - frac * 0.5);
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.round(s), Math.round(s));
          break;
        }
        case 'petal': {
          const s = p.size * (0.7 + 0.3 * frac);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-s, -s * 0.55, s * 1.7, s * 1.1);
          ctx.fillRect(-s * 0.25, -s * 0.95, s * 1.1, s * 0.6);
          ctx.fillStyle = 'rgba(255,255,255,0.42)';
          ctx.fillRect(-s * 0.65, -s * 0.35, s * 0.8, s * 0.35);
          ctx.restore();
          break;
        }
        case 'snow': {
          const s = p.size * (0.7 + 0.3 * frac);
          ctx.save();
          ctx.translate(Math.round(p.x), Math.round(p.y));
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          for (let k = 0; k < 3; k++) {
            ctx.rotate(Math.PI / 3);
            ctx.fillRect(-s, -1, s * 2, 2);
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-1.5, -1.5, 3, 3);
          ctx.restore();
          break;
        }
        case 'fire': {
          const s = p.size * (0.55 + frac * 0.6);
          const x = Math.round(p.x), y = Math.round(p.y);
          ctx.fillStyle = p.color;
          ctx.fillRect(x - s * 0.5, y - s * 0.5, s, s);
          ctx.fillRect(x - s * 0.28, y - s * 0.85, s * 0.56, s * 0.5);
          ctx.fillStyle = 'rgba(255,246,190,0.85)';
          ctx.fillRect(x - s * 0.22, y - s * 0.2, s * 0.44, s * 0.44);
          break;
        }
        case 'glow': {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.2);
          g.addColorStop(0, p.color);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        default:
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;

    // floating texts (pop-in + float up + fade)
    if (this.floatTexts.length) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const t of this.floatTexts) {
        const a = clamp(t.life * 2.4, 0, 1);
        const pop = easeOutBack(clamp(t.age / 0.28, 0, 1));
        const size = t.size * (0.6 + 0.4 * pop);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = `bold ${size.toFixed(1)}px "Trebuchet MS", "Segoe UI", sans-serif`;
        ctx.lineWidth = Math.max(2, size * 0.16);
        ctx.strokeStyle = 'rgba(24, 16, 8, 0.85)';
        ctx.lineJoin = 'round';
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------- map-wide overlays
  _drawMapFx(ctx, w, h) {
    for (const fx of this.mapFx) {
      if (fx.kind === 'ufo') this._drawUfo(ctx, w, h, fx);
      else if (fx.kind === 'meteor') this._drawMeteor(ctx, w, h, fx);
      else if (fx.kind === 'dragon') this._drawDragon(ctx, w, h, fx);
    }
  }

  _drawUfo(ctx, w, h, fx) {
    const env = Math.min(1, fx.age / 0.3) * Math.min(1, Math.max(0, (fx.life - fx.age) / 0.5));
    if (env <= 0.01) return;
    ctx.save();
    // faint scan tint over the whole map
    ctx.fillStyle = `rgba(10,48,44,${(0.16 * env).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    const p = Math.min(1, Math.max(0, fx.age / (fx.life - 0.35)));
    const ux = Math.round(-120 + (w + 240) * p);
    const uy = Math.round(h * 0.23 + Math.sin(fx.age * 2.4 + fx.seed) * 18);
    const sway = Math.sin(fx.age * 3.2 + fx.seed) * 26;
    const beamBottom = h * 0.86;

    // tractor beam cone + brighter inner core
    const beamGrad = ctx.createLinearGradient(0, uy + 10, 0, beamBottom);
    beamGrad.addColorStop(0, 'rgba(150,255,210,0.34)');
    beamGrad.addColorStop(0.55, 'rgba(120,240,200,0.15)');
    beamGrad.addColorStop(1, 'rgba(120,240,200,0)');
    ctx.globalAlpha = env;
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(ux - 18, uy + 10);
    ctx.lineTo(ux + 18, uy + 10);
    ctx.lineTo(ux + 112 + sway, beamBottom);
    ctx.lineTo(ux - 112 + sway, beamBottom);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(210,255,235,0.16)';
    ctx.beginPath();
    ctx.moveTo(ux - 8, uy + 12);
    ctx.lineTo(ux + 8, uy + 12);
    ctx.lineTo(ux + 46 + sway, beamBottom);
    ctx.lineTo(ux - 46 + sway, beamBottom);
    ctx.closePath();
    ctx.fill();

    // descending scan pulses
    for (let k = 0; k < 3; k++) {
      const t = (fx.age * 0.55 + k / 3) % 1;
      const by = uy + 24 + t * (beamBottom - uy - 24);
      const bw = 18 + t * 100;
      ctx.strokeStyle = `rgba(190,255,225,${(0.32 * (1 - t) * env).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(Math.round(ux + sway * t), Math.round(by), bw, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    daynight.drawGlow(ctx, ux, uy + 10, 74, [130, 255, 205], 0.5 * env);

    // pixel-art flying saucer
    ctx.save();
    ctx.translate(ux, uy);
    ctx.globalAlpha = env;
    ctx.imageSmoothingEnabled = false;
    // glass dome
    ctx.fillStyle = '#d9fbff'; ctx.fillRect(-12, -22, 24, 4);
    ctx.fillStyle = '#a9f1ff'; ctx.fillRect(-20, -18, 40, 4);
    ctx.fillStyle = '#7fdcff'; ctx.fillRect(-28, -14, 56, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-8, -21, 8, 3);
    // rim + hull
    ctx.fillStyle = '#d8e3f4'; ctx.fillRect(-40, -10, 80, 5);
    ctx.fillStyle = '#93a6c4'; ctx.fillRect(-44, -5, 88, 9);
    ctx.fillStyle = '#6a7d9c'; ctx.fillRect(-32, 4, 64, 6);
    ctx.fillStyle = '#4c5d79'; ctx.fillRect(-16, 10, 32, 4);
    // blinking lights along hull
    const lightCols = ['#9dff8a', '#8be9ff', '#ffb3d1', '#ffe45e'];
    const step = Math.floor(fx.age * 8) % 4;
    for (let i = 0; i < 5; i++) {
      const on = (i + step) % 3 !== 0;
      ctx.fillStyle = on ? lightCols[i % lightCols.length] : '#3a4a64';
      ctx.fillRect(-33 + i * 14, -1, 6, 4);
    }
    // antenna
    ctx.fillStyle = (Math.floor(fx.age * 6) % 2 === 0) ? '#ffe45e' : '#c8a640';
    ctx.fillRect(-2, -25, 4, 3);
    ctx.restore();
    ctx.restore();
  }

  _drawMeteor(ctx, w, h, fx) {
    const env = Math.min(1, fx.age / 0.2) * Math.min(1, Math.max(0, (fx.life - fx.age) / 0.5));
    if (env <= 0.01) return;
    ctx.save();
    // warm dim tint over the whole map
    ctx.fillStyle = `rgba(52,16,8,${(0.16 * env).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    const count = 20;
    for (let i = 0; i < count; i++) {
      const h1 = hash2(i, 1, fx.seed), h2 = hash2(i, 2, fx.seed);
      const h3 = hash2(i, 3, fx.seed), h4 = hash2(i, 4, fx.seed);
      const delay = (i / count) * 2.3 + h1 * 0.22;
      const dur = 0.55 + h2 * 0.3;
      const t = (fx.age - delay) / dur;
      if (t < 0 || t > 1.7) continue;
      const endX = w * (0.04 + 0.92 * h3);
      const endY = h * (0.3 + 0.62 * h4);
      const startX = endX + 380 + h2 * 180;
      const startY = endY - 470 - h1 * 150;
      if (t <= 1) {
        const x = startX + (endX - startX) * t;
        const y = startY + (endY - startY) * t;
        const dx = (endX - startX);
        const dy = (endY - startY);
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        const big = i % 4 === 0;
        for (let k = 9; k >= 1; k--) {
          const a = (1 - k / 10) * env;
          const tx = Math.round(x - ux * k * 20 * (big ? 1.25 : 1));
          const ty = Math.round(y - uy * k * 20 * (big ? 1.25 : 1));
          const sz = Math.max(2, (big ? 15 : 11) - k);
          ctx.fillStyle = k < 3 ? `rgba(255,236,160,${a.toFixed(3)})`
            : k < 6 ? `rgba(255,148,62,${a.toFixed(3)})`
              : `rgba(214,62,30,${(a * 0.78).toFixed(3)})`;
          ctx.fillRect(tx - (sz >> 1), ty - (sz >> 1), sz, sz);
        }
        daynight.drawGlow(ctx, x, y, big ? 52 : 38, [255, 170, 70], 0.7 * env);
        const hs = big ? 16 : 12;
        ctx.fillStyle = `rgba(255,246,200,${env.toFixed(3)})`;
        ctx.fillRect(Math.round(x - hs / 2), Math.round(y - hs / 2), hs, hs);
        ctx.fillStyle = `rgba(255,220,120,${env.toFixed(3)})`;
        ctx.fillRect(Math.round(x - hs / 2 - 4), Math.round(y - hs / 2 - 4), 5, 5);
        ctx.fillRect(Math.round(x + hs / 2 - 1), Math.round(y + hs / 2 - 1), 5, 5);
        ctx.fillStyle = `rgba(255,255,255,${(env * 0.95).toFixed(3)})`;
        ctx.fillRect(Math.round(x - 3), Math.round(y - 3), 6, 6);
      } else {
        const k = (t - 1) / 0.7;
        if (k > 1) continue;
        const a = (1 - k) * env;
        const r = 14 + k * 84;
        daynight.drawGlow(ctx, endX, endY, 40 + k * 36, [255, 140, 50], 0.62 * a);
        ctx.strokeStyle = `rgba(255,170,80,${(a * 0.9).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 7 * (1 - k));
        ctx.beginPath();
        ctx.arc(Math.round(endX), Math.round(endY), r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,244,208,${(a * 0.8).toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(Math.round(endX), Math.round(endY), r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,246,214,${(a * 0.95).toFixed(3)})`;
        const fs = Math.round(10 * (1 - k));
        if (fs > 0) ctx.fillRect(Math.round(endX - fs / 2), Math.round(endY - fs / 2), fs, fs);
      }
    }
    // drifting embers across the whole viewport
    for (let i = 0; i < 36; i++) {
      const hx = hash2(i, 7, fx.seed), hy = hash2(i, 8, fx.seed), sp = 0.4 + hash2(i, 9, fx.seed) * 0.7;
      const x = ((hx * w + fx.age * 26 * (0.4 + hx)) % w + w) % w;
      const y = ((hy * h + fx.age * 120 * sp) % (h + 40)) - 20;
      const s = 2 + (i % 3);
      ctx.fillStyle = i % 3 === 0 ? `rgba(255,230,150,${(0.75 * env).toFixed(3)})`
        : i % 3 === 1 ? `rgba(255,150,70,${(0.65 * env).toFixed(3)})`
          : `rgba(255,95,50,${(0.55 * env).toFixed(3)})`;
      ctx.fillRect(Math.round(x), Math.round(y), s, s);
    }
    ctx.restore();
  }

  _drawDragon(ctx, w, h, fx) {
    const env = Math.min(1, fx.age / 0.25) * Math.min(1, Math.max(0, (fx.life - fx.age) / 0.6));
    if (env <= 0.01) return;
    ctx.save();
    // warm fire tint over the whole map
    ctx.fillStyle = `rgba(255,96,32,${(0.10 * env).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    const pathX = (t) => -130 + (w + 270) * t;
    const pathY = (t) => h * 0.46 + Math.sin(t * Math.PI * 2.2 + fx.seed) * h * 0.17 - Math.sin(t * Math.PI) * h * 0.1;
    const total = fx.life - 0.4;
    const headP = Math.max(0, Math.min(1, fx.age / total));

    // glow behind body
    for (let i = 2; i < 34; i += 8) {
      const tt = headP - i * 0.0085;
      if (tt < 0) continue;
      daynight.drawGlow(ctx, pathX(tt), pathY(tt), 36, [255, 130, 50], 0.3 * env);
    }

    const hx = pathX(headP), hy = pathY(headP);
    const t2 = Math.min(1, headP + 0.01), t1 = Math.max(0, headP - 0.01);
    const ang = Math.atan2(pathY(t2) - pathY(t1), pathX(t2) - pathX(t1));

    if (dragonSprite.complete && dragonSprite.naturalWidth && headP > 0 && headP < 1) {
      // Pixel-art fire dragon flies head-first along the path, tail trailing behind.
      const len = Math.min(400, h * 0.42);
      const dw = len * (DRAGON_FRAME_W / DRAGON_FRAME_H);
      const frame = Math.floor(fx.age * 9) % DRAGON_FRAME_COUNT;
      const wob = Math.sin(fx.age * 5.5 + fx.seed) * 0.05;
      daynight.drawGlow(ctx, hx, hy, 74, [255, 160, 60], 0.55 * env);
      ctx.save();
      ctx.translate(hx - Math.cos(ang) * len * 0.42, hy - Math.sin(ang) * len * 0.42);
      ctx.rotate(ang + Math.PI / 2 + wob);
      ctx.globalAlpha = env;
      ctx.imageSmoothingEnabled = false;
      daynight.drawGlow(ctx, 0, 0, len * 0.55, [255, 140, 50], 0.2 * env);
      ctx.drawImage(
        dragonSprite,
        frame * DRAGON_FRAME_W, 0, DRAGON_FRAME_W, DRAGON_FRAME_H,
        -dw / 2, -len / 2, dw, len,
      );
      ctx.restore();
    } else {
      this._drawDragonFallback(ctx, fx, env, pathX, pathY, headP);
    }

    // rising embers across the whole viewport
    for (let i = 0; i < 44; i++) {
      const hx = hash2(i, 11, fx.seed), hy = hash2(i, 12, fx.seed);
      const sp = 30 + hash2(i, 13, fx.seed) * 70;
      const x = ((hx * w + Math.sin(fx.age * 1.3 + i) * 20 + fx.age * 14) % w + w) % w;
      const y = ((hy * h - fx.age * sp) % h + h) % h;
      const s = 2 + (i % 3);
      ctx.globalAlpha = env * (0.55 + 0.3 * Math.sin(fx.age * 8 + i));
      ctx.fillStyle = i % 3 === 0 ? '#ffe27a' : i % 3 === 1 ? '#ff9a3c' : '#ff5a2a';
      ctx.fillRect(Math.round(x), Math.round(y), s, s);
    }
    ctx.restore();
  }

  // Canvas-drawn dragon used until the pixel-art sprite finishes loading.
  _drawDragonFallback(ctx, fx, env, pathX, pathY, headP) {
    // serpentine pixel body (tail first, head last)
    const segs = 34;
    for (let i = segs; i >= 1; i--) {
      const tt = headP - i * 0.0085;
      if (tt < 0) continue;
      const x = pathX(tt), y = pathY(tt);
      const k = i / segs;
      const sz = Math.round(26 - 16 * k);
      const wob = Math.sin(fx.age * 9 + i * 0.7) * (2 + 4 * k);
      ctx.globalAlpha = env * (1 - k * 0.55);
      ctx.fillStyle = k < 0.16 ? '#ffe27a' : k < 0.4 ? '#ffb347' : k < 0.68 ? '#ff7a2f' : '#d9431f';
      ctx.fillRect(Math.round(x - sz / 2), Math.round(y - sz / 2 + wob), sz, sz);
      if (k < 0.5) {
        ctx.fillStyle = 'rgba(255,246,190,0.75)';
        const cs = Math.max(4, Math.round(sz * 0.4));
        ctx.fillRect(Math.round(x - cs / 2), Math.round(y - cs / 2 + wob), cs, cs);
      }
    }

    // dragon head
    if (headP > 0 && headP < 1) {
      const hx = pathX(headP), hy = pathY(headP);
      const t2 = Math.min(1, headP + 0.01), t1 = Math.max(0, headP - 0.01);
      const ang = Math.atan2(pathY(t2) - pathY(t1), pathX(t2) - pathX(t1));
      daynight.drawGlow(ctx, hx, hy, 74, [255, 160, 60], 0.55 * env);
      ctx.save();
      ctx.translate(Math.round(hx), Math.round(hy));
      ctx.rotate(ang);
      ctx.globalAlpha = env;
      // horns / flame mane (flicker)
      const flick = Math.floor(fx.age * 14) % 2;
      ctx.fillStyle = '#ffe27a';
      ctx.fillRect(-14, -20, 6, 8);
      ctx.fillRect(-14, 12, 6, 8);
      ctx.fillRect(-24, -12 - flick * 2, 8, 4);
      ctx.fillRect(-24, 6 + flick * 2, 8, 4);
      ctx.fillRect(-28, -2, 7, 4);
      // head base
      ctx.fillStyle = '#e2531f'; ctx.fillRect(-18, -16, 38, 30);
      ctx.fillStyle = '#8f2413'; ctx.fillRect(-8, -16, 8, 6); ctx.fillRect(-8, 10, 8, 6);
      ctx.fillStyle = '#ff7a2f'; ctx.fillRect(-6, -12, 26, 22);
      ctx.fillStyle = '#ffb347'; ctx.fillRect(4, -8, 20, 14);
      ctx.fillStyle = '#ffe27a'; ctx.fillRect(16, -5, 12, 8);
      ctx.fillStyle = '#7a1d10'; ctx.fillRect(24, -2, 4, 3); ctx.fillRect(8, 5, 16, 3);
      // eye
      ctx.fillStyle = '#ffffff'; ctx.fillRect(4, -8, 7, 7);
      ctx.fillStyle = '#22110c'; ctx.fillRect(7, -6, 4, 4);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawScreen(ctx, width, height) {
    // soft camera flash
    if (this.flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = clamp(this.flash, 0, 1);
      ctx.fillStyle = '#fff8d8';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // map-wide gift overlays
    if (this.mapFx.length) this._drawMapFx(ctx, width, height);

    // toast stack (top-right, below the HUD)
    if (!this.toasts.length) return;
    const now = performance.now();
    const cardW = 300, cardH = 38;
    let y = 66;
    ctx.save();
    ctx.textBaseline = 'middle';
    for (const t of this.toasts) {
      const age = now - t.createdAt;
      const alpha = age > t.ttl - 700 ? clamp(1 - (age - (t.ttl - 700)) / 700, 0, 1) : 1;
      const slide = clamp(age / 220, 0, 1);
      const x = width - cardW - 18 + (1 - slide) * 40;
      ctx.globalAlpha = alpha;
      // shadow + glass card
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      roundRectPath(ctx, x + 2, y + 3, cardW, cardH, 10); ctx.fill();
      ctx.fillStyle = 'rgba(14, 32, 22, 0.86)';
      roundRectPath(ctx, x, y, cardW, cardH, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 216, 107, 0.55)';
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, x + 0.75, y + 0.75, cardW - 1.5, cardH - 1.5, 9.5); ctx.stroke();
      // accent bar
      ctx.fillStyle = '#ffd86b';
      roundRectPath(ctx, x + 8, y + 9, 4, cardH - 18, 2); ctx.fill();
      // text (single line, ellipsis)
      ctx.fillStyle = '#fff7d6';
      ctx.font = 'bold 12.5px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      let text = String(t.text);
      while (text.length > 6 && ctx.measureText(text).width > cardW - 36) text = text.slice(0, -2);
      if (text !== String(t.text)) text = text.trim() + '…';
      ctx.fillText(text, x + 20, y + cardH / 2 + 1);
      y += cardH + 8;
    }
    ctx.restore();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
