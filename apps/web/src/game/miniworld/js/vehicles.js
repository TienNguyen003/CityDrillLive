// Visual-only city traffic that follows the actual road network.
// Purely decorative: never touches gameplay/NPC logic or collision.
//
// Roads are single-tile asphalt corridors. Cars keep to the right-hand lane, drive straight
// between intersections and turn at the corner points inside each intersection tile. Every
// corridor ends at the map border, where cars enter/exit (no wrapping across grass or lake).
import { animKit } from './asset_kits.js';
import { daynight } from './daynight.js';
import { hash2 } from './palette.js';
import { trafficState } from './traffic.js';

const CAR_SPRITES = ['car_red', 'car_blue', 'taxi'];
const CAR_COLORS = { car_red: [255, 120, 105], car_blue: [120, 170, 255], taxi: [255, 214, 110] };
const CAR_PALETTE = {
  car_red: { body: '#d94f47', shade: '#a6332e', roof: '#f06d65', glass: '#9ee6ff', trim: '#2a2f3d' },
  car_blue: { body: '#3e7be0', shade: '#2a56a6', roof: '#6ba0f5', glass: '#a8ecff', trim: '#252b3b' },
  taxi: { body: '#f2be38', shade: '#c48f18', roof: '#ffd966', glass: '#a8ecff', trim: '#2a2f3d' },
};
const CAR_W = 42;
const CAR_H = 22;
const LANE = 6; // lateral lane offset from the road centre line (px)

const DIRS = ['E', 'W', 'S', 'N'];
const DIR_VEC = {
  E: { x: 1, y: 0 }, W: { x: -1, y: 0 }, S: { x: 0, y: 1 }, N: { x: 0, y: -1 },
};
const OPPOSITE = { E: 'W', W: 'E', S: 'N', N: 'S' };

function isHorizontalDir(d) { return d === 'E' || d === 'W'; }

export class Vehicles {
  constructor(tileMap) {
    this.map = tileMap;
    this.ts = tileMap.tileSize;
    this.W = tileMap.widthPx;
    this.H = tileMap.heightPx;
    this.lane = LANE;
    this.intersections = new Map();
    this.entries = [];
    this.straightTiles = [];
    this.cars = [];
    this._buildGraph();

    const count = 12;
    for (let i = 0; i < count; i++) {
      const car = {
        id: i,
        sprite: CAR_SPRITES[i % CAR_SPRITES.length],
        speed: 54 + hash2(i, 9, 31) * 38,
        w: CAR_W,
        h: CAR_H,
        x: -999,
        y: -999,
        dir: 'E',
        targetX: 0,
        targetY: 0,
        nextTurn: null, // { key: "tx,ty", outDir } or null when heading off-map
        respawned: false,
        // Night sleep: once the street empties out, cars stay parked off-map
        // until the morning traffic wakes them up again.
        nightThreshold: hash2(i, 5, 17),
        asleep: false,
        // Occasional short curbside stop (drop-off / parking) with hazard lights.
        stopTimer: 0,
        parkShift: 0,
        hazardPhase: hash2(i, 8, 23) * Math.PI * 2,
        nextStopCheck: 3 + hash2(i, 9, 31) * 8,
      };
      this.cars.push(car);
      if (this._activity() < car.nightThreshold) {
        car.asleep = true;
        continue;
      }
      let placed = false;
      for (let attempt = 0; attempt < 10 && !placed; attempt++) {
        this._placeInitial(car);
        placed = !this.cars.some((o) => o !== car && !o.asleep && Math.hypot(o.x - car.x, o.y - car.y) < 74);
      }
    }
  }

  // 1 = full daytime traffic, ~0.15 deep at night (people are asleep).
  _activity() {
    const n = daynight.night;
    const s = n * n * (3 - 2 * n); // smoothstep
    return 1 - 0.85 * s;
  }

  // ------------------------------------------------------------------ graph
  _key(tx, ty) { return tx + ',' + ty; }
  _inBounds(tx, ty) { return tx >= 0 && ty >= 0 && tx < this.map.widthTiles && ty < this.map.heightTiles; }
  _isRoad(tx, ty) { return this.map.isRoadTile(tx, ty); }
  _isIntersection(tx, ty) {
    if (!this._isRoad(tx, ty)) return false;
    const sideRoad = this._isRoad(tx - 1, ty) || this._isRoad(tx + 1, ty);
    const upDownRoad = this._isRoad(tx, ty - 1) || this._isRoad(tx, ty + 1);
    return sideRoad && upDownRoad;
  }

  // Walk from a road tile in `dir` until hitting an intersection, the map border, or a gap.
  _walkFrom(tx, ty, dir) {
    const v = DIR_VEC[dir];
    let cx = tx, cy = ty;
    for (let guard = 0; guard < 160; guard++) {
      cx += v.x; cy += v.y;
      if (!this._inBounds(cx, cy)) return { kind: 'exit' };
      if (!this._isRoad(cx, cy)) return null;
      const I = this.intersections.get(this._key(cx, cy));
      if (I) return { kind: 'intersection', inter: I };
    }
    return null;
  }

  _buildGraph() {
    const ts = this.ts;
    // 1) Intersections
    for (let ty = 0; ty < this.map.heightTiles; ty++) {
      for (let tx = 0; tx < this.map.widthTiles; tx++) {
        if (!this._isIntersection(tx, ty)) continue;
        this.intersections.set(this._key(tx, ty), {
          key: this._key(tx, ty),
          tx, ty,
          cx: tx * ts + ts / 2,
          cy: ty * ts + ts / 2,
          edges: {},
        });
      }
    }
    // 2) Edges between intersections / exits
    for (const I of this.intersections.values()) {
      for (const dir of DIRS) {
        const v = DIR_VEC[dir];
        const nx = I.tx + v.x, ny = I.ty + v.y;
        if (!this._isRoad(nx, ny)) continue;
        const res = this._walkFrom(I.tx, I.ty, dir);
        if (!res) continue;
        I.edges[dir] = res.kind === 'intersection'
          ? { kind: 'intersection', key: res.inter.key }
          : { kind: 'exit' };
      }
    }
    // 3) Border entries (roads running off the edge of the map)
    const lastX = this.map.widthTiles - 1;
    const lastY = this.map.heightTiles - 1;
    const addEntry = (tx, ty, dir) => {
      const res = this._walkFrom(tx, ty, dir);
      if (!res || res.kind !== 'intersection') return;
      this.entries.push({ tx, ty, dir, firstKey: res.inter.key });
    };
    for (let ty = 0; ty < this.map.heightTiles; ty++) {
      if (this._isRoad(0, ty) && this.map._isHorizontalRoad(0, ty)) addEntry(0, ty, 'E');
      if (this._isRoad(lastX, ty) && this.map._isHorizontalRoad(lastX, ty)) addEntry(lastX, ty, 'W');
    }
    for (let tx = 0; tx < this.map.widthTiles; tx++) {
      if (this._isRoad(tx, 0) && this.map._isVerticalRoad(tx, 0)) addEntry(tx, 0, 'S');
      if (this._isRoad(tx, lastY) && this.map._isVerticalRoad(tx, lastY)) addEntry(tx, lastY, 'N');
    }
    // 4) Straight road tiles usable for initial placement (direction must reach an intersection)
    for (let ty = 0; ty < this.map.heightTiles; ty++) {
      for (let tx = 0; tx < this.map.widthTiles; tx++) {
        if (!this._isRoad(tx, ty) || this._isIntersection(tx, ty)) continue;
        let dirs = [];
        if (this.map._isHorizontalRoad(tx, ty) && !this.map._isVerticalRoad(tx, ty)) {
          if (this._walkFrom(tx, ty, 'E')?.kind === 'intersection') dirs.push('E');
          if (this._walkFrom(tx, ty, 'W')?.kind === 'intersection') dirs.push('W');
        } else if (this.map._isVerticalRoad(tx, ty) && !this.map._isHorizontalRoad(tx, ty)) {
          if (this._walkFrom(tx, ty, 'S')?.kind === 'intersection') dirs.push('S');
          if (this._walkFrom(tx, ty, 'N')?.kind === 'intersection') dirs.push('N');
        }
        if (dirs.length) this.straightTiles.push({ tx, ty, dirs });
      }
    }
  }

  // --------------------------------------------------------------- geometry
  _corner(B, inDir, outDir) {
    if (isHorizontalDir(inDir)) {
      const y = B.cy + (inDir === 'E' ? LANE : -LANE);
      if (isHorizontalDir(outDir)) {
        // straight through on the same horizontal lane
        return { x: B.cx + (inDir === 'E' ? LANE : -LANE), y };
      }
      return { x: B.cx + (outDir === 'S' ? -LANE : LANE), y };
    }
    const x = B.cx + (inDir === 'S' ? -LANE : LANE);
    if (!isHorizontalDir(outDir)) {
      // straight through on the same vertical lane
      return { x, y: B.cy + (inDir === 'S' ? LANE : -LANE) };
    }
    return { x, y: B.cy + (outDir === 'E' ? LANE : -LANE) };
  }

  _pickOutDir(B, inDir) {
    const options = [];
    for (const d of DIRS) {
      if (!B.edges[d] || d === OPPOSITE[inDir]) continue;
      options.push(d);
    }
    if (!options.length) return OPPOSITE[inDir];
    let total = 0;
    const weights = options.map((d) => {
      const w = d === inDir ? 0.5 : 0.25;
      total += w;
      return w;
    });
    let r = Math.random() * total;
    for (let i = 0; i < options.length; i++) {
      r -= weights[i];
      if (r <= 0) return options[i];
    }
    return options[options.length - 1];
  }

  // Choose an outgoing direction at B and set the corner waypoint inside B.
  _setTurn(car, B, inDir) {
    const outDir = this._pickOutDir(B, inDir);
    const P = this._corner(B, inDir, outDir);
    car.targetX = P.x;
    car.targetY = P.y;
    car.nextTurn = { key: B.key, outDir };
  }

  _setExitTarget(car, dir) {
    const pad = 90;
    if (dir === 'E') { car.targetX = this.W + pad; car.targetY = car.y; }
    else if (dir === 'W') { car.targetX = -pad; car.targetY = car.y; }
    else if (dir === 'S') { car.targetX = car.x; car.targetY = this.H + pad; }
    else { car.targetX = car.x; car.targetY = -pad; }
    car.nextTurn = null;
  }

  _entryStart(e) {
    const cx = e.tx * this.ts + this.ts / 2;
    const cy = e.ty * this.ts + this.ts / 2;
    const out = 56;
    if (e.dir === 'E') return { x: -out, y: cy + LANE };
    if (e.dir === 'W') return { x: this.W + out, y: cy - LANE };
    if (e.dir === 'S') return { x: cx - LANE, y: -out };
    return { x: cx + LANE, y: this.H + out };
  }

  _placeInitial(car) {
    const spot = this.straightTiles[(Math.random() * this.straightTiles.length) | 0];
    const dir = spot.dirs[(Math.random() * spot.dirs.length) | 0];
    const cx = spot.tx * this.ts + this.ts / 2;
    const cy = spot.ty * this.ts + this.ts / 2;
    let x, y;
    if (isHorizontalDir(dir)) {
      x = cx + (Math.random() - 0.5) * 18;
      y = cy + (dir === 'E' ? LANE : -LANE);
    } else {
      x = cx + (dir === 'S' ? -LANE : LANE);
      y = cy + (Math.random() - 0.5) * 18;
    }
    const res = this._walkFrom(spot.tx, spot.ty, dir);
    const B = res && res.kind === 'intersection' ? res.inter : null;
    car.x = x;
    car.y = y;
    car.dir = dir;
    car.respawned = false;
    if (B) this._setTurn(car, B, dir);
  }

  _enterFromBoundary(car) {
    if (!this.entries.length) { this._placeInitial(car); return; }
    for (let attempt = 0; attempt < 8; attempt++) {
      const e = this.entries[(Math.random() * this.entries.length) | 0];
      const start = this._entryStart(e);
      if (attempt < 7 && this.cars.some((o) => o !== car && !o.asleep && Math.hypot(o.x - start.x, o.y - start.y) < 120)) continue;
      const B = this.intersections.get(e.firstKey);
      car.x = start.x;
      car.y = start.y;
      car.dir = e.dir;
      car.respawned = false;
      if (B) this._setTurn(car, B, e.dir);
      else this._setExitTarget(car, e.dir);
      return;
    }
  }

  _arrive(car) {
    if (car.nextTurn) {
      const B = this.intersections.get(car.nextTurn.key);
      const outDir = car.nextTurn.outDir;
      car.dir = outDir;
      const edge = B ? B.edges[outDir] : null;
      if (edge && edge.kind === 'intersection') {
        const C = this.intersections.get(edge.key);
        this._setTurn(car, C, outDir);
      } else {
        this._setExitTarget(car, outDir);
      }
    } else if (this._activity() < car.nightThreshold) {
      // Left the map after dark: park off-map until morning traffic resumes.
      car.asleep = true;
      car.respawned = true;
    } else {
      // Left the map: re-enter at another border road.
      this._enterFromBoundary(car);
      car.respawned = true;
    }
  }

  // Simple same-lane following so cars never overlap in a lane.
  _limitStep(car, step) {
    let allowed = step;
    for (const o of this.cars) {
      if (o === car || o.asleep || o.dir !== car.dir) continue;
      if (isHorizontalDir(car.dir)) {
        if (Math.abs(o.y - car.y) > 4) continue;
        const ahead = (o.x - car.x) * (car.dir === 'E' ? 1 : -1);
        if (ahead > 0 && ahead < 64) allowed = Math.min(allowed, Math.max(0, ahead - 52));
      } else {
        if (Math.abs(o.x - car.x) > 4) continue;
        const ahead = (o.y - car.y) * (car.dir === 'S' ? 1 : -1);
        if (ahead > 0 && ahead < 64) allowed = Math.min(allowed, Math.max(0, ahead - 52));
      }
    }
    return Math.max(0, allowed);
  }

  // Stop at the red light just before the intersection tile (yellow: only if far enough).
  _lightLimit(car, allowed, now) {
    if (!car.nextTurn) return allowed;
    const B = this.intersections.get(car.nextTurn.key);
    if (!B) return allowed;
    const axis = isHorizontalDir(car.dir) ? 'h' : 'v';
    const st = trafficState(now, B.tx, B.ty, axis);
    if (st === 'green') return allowed;
    const margin = this.ts / 2 + 10; // stop line 10px before the intersection tile
    let dist;
    if (isHorizontalDir(car.dir)) {
      const stopX = car.dir === 'E' ? B.cx - margin : B.cx + margin;
      dist = car.dir === 'E' ? stopX - car.x : car.x - stopX;
    } else {
      const stopY = car.dir === 'S' ? B.cy - margin : B.cy + margin;
      dist = car.dir === 'S' ? stopY - car.y : car.y - stopY;
    }
    if (dist < 0) return allowed; // already past the stop line: never stop inside the junction
    if (st === 'yellow' && dist < 18) return allowed; // too close to brake safely
    return Math.min(allowed, dist);
  }

  // Occasional short stop in the right lane (drop-off / brief parking) with hazard lights.
  // At most one car is stopped at a time and only when nobody is close behind.
  _maybeStop(car, dt, activity) {
    if (this.cars.some((o) => o !== car && o.stopTimer > 0)) return;
    car.nextStopCheck -= dt;
    if (car.nextStopCheck > 0) return;
    car.nextStopCheck = 10 + Math.random() * 14;
    if (Math.random() > 0.22 + 0.33 * activity) return;
    if (!this._clearBehind(car)) return;
    car.stopTimer = 3 + Math.random() * 2;
  }

  _clearBehind(car) {
    const v = DIR_VEC[car.dir];
    for (const o of this.cars) {
      if (o === car || o.asleep) continue;
      const dx = o.x - car.x, dy = o.y - car.y;
      const ahead = dx * v.x + dy * v.y;
      const lateral = Math.abs(dx * -v.y + dy * v.x);
      if (ahead < 0 && ahead > -78 && lateral < 10) return false;
    }
    if (car.nextTurn) {
      const B = this.intersections.get(car.nextTurn.key);
      if (B) {
        const dist = isHorizontalDir(car.dir) ? Math.abs(B.cx - car.x) : Math.abs(B.cy - car.y);
        if (dist < 72) return false;
      }
    }
    return true;
  }

  // ----------------------------------------------------------------- update
  update(dt) {
    const activity = this._activity();
    const now = performance.now();
    for (const c of this.cars) {
      if (c.asleep) {
        // Morning: wake up and re-enter from a border road.
        if (activity >= c.nightThreshold) {
          this._enterFromBoundary(c);
          c.asleep = false;
        }
        continue;
      }
      // Ease toward the curb while stopped (visual only; the traffic graph stays on the lane).
      const parkTarget = c.stopTimer > 0 ? 1 : 0;
      c.parkShift += (parkTarget - c.parkShift) * Math.min(1, dt * 3.5);
      if (c.stopTimer > 0) {
        c.stopTimer = Math.max(0, c.stopTimer - dt);
        continue;
      }
      this._maybeStop(c, dt, activity);
      if (c.stopTimer > 0) continue;

      let step = this._lightLimit(c, c.speed * dt, now);
      step = this._limitStep(c, step);
      let remaining = step;
      let guard = 0;
      while (remaining > 0.0001 && guard++ < 6) {
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const dist = isHorizontalDir(c.dir) ? Math.abs(dx) : Math.abs(dy);
        if (dist > remaining) {
          const v = DIR_VEC[c.dir];
          c.x += v.x * remaining;
          c.y += v.y * remaining;
          remaining = 0;
          break;
        }
        c.x = c.targetX;
        c.y = c.targetY;
        remaining -= dist;
        this._arrive(c);
        if (c.respawned || c.asleep) { c.respawned = false; break; }
      }
    }
  }

  // Sort key for the y-sorted render pass (bottom edge of the car footprint).
  sortY(c) {
    return c.y + ((c.dir === 'N' || c.dir === 'S') ? 16 : 10);
  }

  // Draw position including the lateral pull-over offset while stopped at the curb.
  _drawPos(c) {
    const shift = (c.parkShift || 0) * 5;
    const curbX = c.dir === 'S' ? -1 : c.dir === 'N' ? 1 : 0;
    const curbY = c.dir === 'E' ? 1 : c.dir === 'W' ? -1 : 0;
    return { x: c.x + curbX * shift, y: c.y + curbY * shift };
  }

  _drawVerticalCar(ctx, c) {
    const pal = CAR_PALETTE[c.sprite] || CAR_PALETTE.car_red;
    const facingSouth = c.dir === 'S';
    // Crisp 18x30 top-down pixel car
    // Tires
    ctx.fillStyle = '#1d222d';
    ctx.fillRect(-10, -11, 3, 6);
    ctx.fillRect(7, -11, 3, 6);
    ctx.fillRect(-10, 5, 3, 6);
    ctx.fillRect(7, 5, 3, 6);
    // Outer outline
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-9, -15, 18, 30);
    // Main body
    ctx.fillStyle = pal.shade;
    ctx.fillRect(-8, -14, 16, 28);
    ctx.fillStyle = pal.body;
    ctx.fillRect(-8, -13, 15, 25);
    // Hood / trunk highlight
    ctx.fillStyle = pal.roof;
    ctx.fillRect(-6, -8, 12, 16);
    // Front & rear windshields
    ctx.fillStyle = pal.glass;
    if (facingSouth) {
      ctx.fillRect(-6, 3, 12, 5);
      ctx.fillRect(-5, -10, 10, 3);
      // Glint
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, 4, 4, 2);
      // Headlights (bottom) & taillights (top)
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(-7, 12, 4, 2);
      ctx.fillRect(3, 12, 4, 2);
      ctx.fillStyle = '#ff5a52';
      ctx.fillRect(-7, -14, 4, 2);
      ctx.fillRect(3, -14, 4, 2);
    } else {
      ctx.fillRect(-6, -8, 12, 5);
      ctx.fillRect(-5, 7, 10, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -7, 4, 2);
      // Headlights (top) & taillights (bottom)
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(-7, -14, 4, 2);
      ctx.fillRect(3, -14, 4, 2);
      ctx.fillStyle = '#ff5a52';
      ctx.fillRect(-7, 12, 4, 2);
      ctx.fillRect(3, 12, 4, 2);
    }
    if (c.sprite === 'taxi') {
      ctx.fillStyle = '#2a2f3d';
      ctx.fillRect(-4, -2, 8, 4);
      ctx.fillStyle = '#fff9d6';
      ctx.fillRect(-3, -1, 6, 2);
    }
  }

  drawCar(ctx, c, nowMs, effects = null) {
    const vertical = c.dir === 'N' || c.dir === 'S';
    const dp = this._drawPos(c);
    const impact = effects?.getEntityImpact(dp.x, dp.y);
    const liftY = impact?.liftY || 0;
    const panicBounce = impact?.panic ? Math.abs(Math.sin(nowMs / 65 + c.id)) * 5 * impact.panic : 0;
    const x = Math.round(dp.x + (impact?.wobble || 0));
    const y0 = Math.round(dp.y);
    const bob = vertical ? 0 : Math.round(Math.sin(nowMs / 90 + c.id * 1.4) * 0.6);
    const y = Math.round(y0 + bob - liftY - panicBounce);

    // Ground contact shadow (shrinks when levitated by UFO)
    const shScale = Math.max(0.45, 1 - (liftY + panicBounce) * 0.02);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    if (vertical) ctx.ellipse(x + 1, y0 + 2, 10 * shScale, 16 * shScale, 0, 0, Math.PI * 2);
    else ctx.ellipse(x, y0 + 6, 20 * shScale, 4.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (liftY > 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 255, 210, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y0 + 5, 18, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);
    if (liftY > 2) ctx.rotate(Math.sin(nowMs / 160 + c.id) * 0.14);
    ctx.imageSmoothingEnabled = false;
    if (vertical) {
      this._drawVerticalCar(ctx, c);
    } else {
      if (c.dir === 'E') ctx.scale(-1, 1);
      if (!animKit.draw(ctx, c.sprite, -CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H)) {
        ctx.fillStyle = c.sprite === 'car_blue' ? '#4a86e8' : c.sprite === 'taxi' ? '#f2c33c' : '#e05a4a';
        ctx.fillRect(-18, -8, 36, 16);
        ctx.fillStyle = '#bfe9ff';
        ctx.fillRect(-10, -5, 14, 7);
      }
    }
    ctx.restore();

    // Hazard lights while briefly stopped at the curb OR shocked by a meteor impact
    if ((c.stopTimer > 0 || (impact?.panic || 0) > 0.15) && Math.sin(nowMs / 120 + c.hazardPhase) > 0) {
      const front = vertical ? (c.dir === 'S' ? 14 : -16) : 18;
      const back = vertical ? (c.dir === 'S' ? -16 : 14) : -20;
      ctx.fillStyle = 'rgba(255, 190, 64, 0.96)';
      if (vertical) {
        ctx.fillRect(x - 7, y + front, 3, 3);
        ctx.fillRect(x + 4, y + front, 3, 3);
        ctx.fillRect(x - 7, y + back, 3, 3);
        ctx.fillRect(x + 4, y + back, 3, 3);
      } else {
        ctx.fillRect(x + front, y - 4, 3, 3);
        ctx.fillRect(x + front, y + 2, 3, 3);
        ctx.fillRect(x + back, y - 4, 3, 3);
        ctx.fillRect(x + back, y + 2, 3, 3);
      }
    }
  }

  // Additive headlights / tail glow at night (call in the lighting pass).
  drawNight(ctx, night, nowMs) {
    if (night <= 0.08) return;
    for (const c of this.cars) {
      if (c.asleep) continue;
      const dp = this._drawPos(c);
      const v = DIR_VEC[c.dir];
      const col = CAR_COLORS[c.sprite] || [255, 220, 150];
      // headlight cone in front + soft body glow
      daynight.drawGlow(ctx, dp.x + v.x * 24, dp.y + v.y * 24, 34, [255, 236, 170], 0.52 * night);
      daynight.drawGlow(ctx, dp.x, dp.y, 20, col, 0.16 * night);
      // red tail light
      daynight.drawGlow(ctx, dp.x - v.x * 20, dp.y - v.y * 20, 13, [255, 80, 70], 0.3 * night);
    }
  }
}
