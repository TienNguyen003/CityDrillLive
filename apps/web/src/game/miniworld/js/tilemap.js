// Layered world renderer:
//  - static cached ground layer (ground / sidewalks / roads / water base / tufts)
//  - animated water shimmer
//  - flat decorations (flowers, rocks)
//  - tall decorations (trees, lamps, benches, fences...) provided to the y-sorted pass
//  - additive night lamp lights
import { cityKit, homeKit, animKit } from './asset_kits.js';
import { hash2, clamp, PALETTE } from './palette.js';
import { trafficState, trafficFrame } from './traffic.js';

const GRASS_CHOICES = ['grass_1', 'grass_2', 'grass_3', 'grass_2', 'grass_1', 'grass_3', 'grass_dark'];
const ROAD_CURB = {
  t: 'road_curb_t', b: 'road_curb_b', l: 'road_curb_l', r: 'road_curb_r',
};

export class TileMap {
  constructor(mapData) {
    this._zoneCache = new Map();
    this.updateMap(mapData);
  }

  updateMap(mapData) {
    this.tileSize = mapData.tile_size || 32;
    this.widthTiles = mapData.width_tiles || 60;
    this.heightTiles = mapData.height_tiles || 34;
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;
    this.zones = mapData.zones || [];
    this.buildings = mapData.buildings || [];
    this._zoneCache.clear();
    this._assignHouseStyles();

    this.waterTiles = [];
    this.roadTiles = [];
    this.sidewalkSet = new Set();
    this._indexTiles();
    this._buildDecorations();
    this.rebuildStatic();
  }

  // Balanced roof/wall style assignment across all house slots (deterministic shuffle).
  _assignHouseStyles() {
    const houses = this.buildings
      .filter((b) => b.building_type === 'house_slot')
      .sort((a, b) => (a.tile_y - b.tile_y) || (a.tile_x - b.tile_x));
    const n = 6; // HOUSE_STYLES count in sprites.js
    // Deterministic shuffle of style indices (mulberry32)
    let seed = 0x9e3779b9;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    houses.forEach((b, i) => { b.house_style = order[i % n]; });
  }

  // ------------------------------------------------------------------ helpers
  _key(tx, ty) { return tx + ',' + ty; }

  getZoneAtTile(tx, ty) {
    const k = tx + ',' + ty;
    if (this._zoneCache.has(k)) return this._zoneCache.get(k);
    let found = null;
    for (const z of this.zones) {
      if (tx >= z.x && tx < z.x + z.width && ty >= z.y && ty < z.y + z.height) { found = z; break; }
    }
    this._zoneCache.set(k, found);
    return found;
  }

  // Road layout: a clean, fully connected grid that never crosses the lake or sits under
  // buildings. Every corridor ends at the map edge (natural traffic entry/exit points).
  //   Horizontal: residential access (rows 7 & 13), north boulevard (row 11),
  //               plaza south road (row 18), farm/playground road (row 21).
  //   Vertical:   west boulevard (col 22), central-east boulevard (col 33), lake-side (col 37).
  isRoadTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.widthTiles || ty >= this.heightTiles) return false;
    if (this.isWaterTile(tx, ty)) return false; // asphalt never runs over the lake
    const lastX = this.widthTiles - 1;
    const lastY = this.heightTiles - 1;
    const horizontal =
      (ty === 7 && tx >= 0 && tx <= 22) ||
      (ty === 11 && tx >= 0 && tx <= lastX) ||
      (ty === 13 && tx >= 0 && tx <= 22) ||
      (ty === 18 && tx >= 0 && tx <= 37) ||
      (ty === 21 && tx >= 0 && tx <= 37);
    const vertical =
      (tx === 22 && ty >= 0 && ty <= lastY) ||
      (tx === 33 && ty >= 0 && ty <= lastY) ||
      (tx === 37 && ty >= 0 && ty <= lastY);
    return horizontal || vertical;
  }

  _isHorizontalRoad(tx, ty) { return ty === 7 || ty === 11 || ty === 13 || ty === 18 || ty === 21; }
  _isVerticalRoad(tx, ty) { return tx === 22 || tx === 33 || tx === 37; }

  isWaterTile(tx, ty) {
    const zone = this.getZoneAtTile(tx, ty);
    if (!zone || zone.zone_type !== 'lake') return false;
    const cx = zone.x + zone.width / 2, cy = zone.y + zone.height / 2;
    const rx = zone.width / 2 - 0.8, ry = zone.height / 2 - 0.8;
    const dx = (tx + 0.5 - cx) / rx, dy = (ty + 0.5 - cy) / ry;
    return dx * dx + dy * dy <= 1;
  }

  _indexTiles() {
    for (let ty = 0; ty < this.heightTiles; ty++) {
      for (let tx = 0; tx < this.widthTiles; tx++) {
        if (this.isRoadTile(tx, ty)) this.roadTiles.push({ tx, ty });
        else if (this.isWaterTile(tx, ty)) this.waterTiles.push({ tx, ty });
      }
    }
    // Sidewalk = non-road, non-water tile orthogonally touching a road (1-tile kerb strip).
    for (let ty = 0; ty < this.heightTiles; ty++) {
      for (let tx = 0; tx < this.widthTiles; tx++) {
        if (this.isRoadTile(tx, ty) || this.isWaterTile(tx, ty)) continue;
        const near = this.isRoadTile(tx + 1, ty) || this.isRoadTile(tx - 1, ty)
          || this.isRoadTile(tx, ty + 1) || this.isRoadTile(tx, ty - 1);
        if (near) this.sidewalkSet.add(this._key(tx, ty));
      }
    }
  }

  // ------------------------------------------------------------- decorations
  _buildDecorations() {
    const occupied = new Set();
    const markRect = (x, y, w, h) => {
      for (let iy = y; iy < y + h; iy++) for (let ix = x; ix < x + w; ix++) occupied.add(this._key(ix, iy));
    };
    // Buildings (+ label strip below)
    for (const b of this.buildings) markRect(b.tile_x, b.tile_y, b.width, b.height + 1);
    // Water
    for (const { tx, ty } of this.waterTiles) {
      occupied.add(this._key(tx, ty));
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) occupied.add(this._key(tx + ox, ty + oy));
    }
    // Roads + sidewalks
    for (const t of this.roadTiles) occupied.add(this._key(t.tx, t.ty));
    for (const k of this.sidewalkSet) occupied.add(k);

    const flat = [];
    const tall = [];

    // Street furniture sits on sidewalk tiles (tracked separately so items never overlap).
    const decorTaken = new Set();
    const addSidewalk = (type, tx, ty, extra = {}) => {
      const k = this._key(tx, ty);
      if (!this.sidewalkSet.has(k) || decorTaken.has(k)) return false;
      decorTaken.add(k);
      tall.push({ type, tx, ty, variant: Math.floor(hash2(tx, ty, 41) * 7), ...extra });
      return true;
    };

    // Street lamps + street signs at spaced intervals along sidewalks.
    for (const k of Array.from(this.sidewalkSet).sort()) {
      const [tx, ty] = k.split(',').map(Number);
      const h = hash2(tx, ty, 91);
      if ((tx * 7 + ty * 13) % 23 === 5 && h < 0.85) addSidewalk('lamp', tx, ty, { variant: (tx + ty) % 2 });
      else if ((tx * 5 + ty * 11) % 61 === 3 && h < 0.8) addSidewalk('sign', tx, ty, { variant: hash2(tx, ty, 5) < 0.45 ? 0 : 1 });
    }

    // Animated traffic lights on corners of every road intersection.
    const intersections = [
      [22, 7], [22, 11], [33, 11], [37, 11], [22, 13],
      [22, 18], [33, 18], [37, 18], [22, 21], [33, 21], [37, 21],
    ];
    for (const [ix, iy] of intersections) {
      const corners = [[ix - 1, iy - 1], [ix + 1, iy - 1], [ix - 1, iy + 1], [ix + 1, iy + 1]];
      let placed = 0;
      for (const [tx, ty] of corners) {
        if (placed >= 2) break;
        if (addSidewalk('trafficlight', tx, ty, { variant: 0, ix, iy, axis: tx <= ix ? 'h' : 'v' })) placed++;
      }
    }

    // Two bus shelters, spaced apart: one near the shops, one by the plaza.
    const busSpots = [[39, 10], [23, 19], [36, 20], [24, 20]];
    let buses = 0;
    for (const [tx, ty] of busSpots) {
      if (buses >= 2) break;
      if (addSidewalk('busstop', tx, ty)) buses++;
    }

    const tryPlace = (type, zoneFilter, extra = {}) => {
      for (let guard = 0; guard < 400; guard++) {
        const tx = 1 + Math.floor(hash2(guard, this._seed++, 17) * (this.widthTiles - 2));
        const ty = 2 + Math.floor(hash2(this._seed++, guard, 29) * (this.heightTiles - 4));
        const k = this._key(tx, ty);
        if (occupied.has(k)) continue;
        if (this.isRoadTile(tx, ty) || this.isWaterTile(tx, ty)) continue;
        if (this.sidewalkSet.has(k)) continue;
        const zone = this.getZoneAtTile(tx, ty);
        const zt = zone ? zone.zone_type : 'none';
        if (zoneFilter && !zoneFilter(zt)) continue;
        occupied.add(k);
        const item = { type, tx, ty, variant: Math.floor(hash2(tx, ty, 41) * 7), ...extra };
        if (extra.flat) flat.push(item);
        else tall.push(item);
        return true;
      }
      return false;
    };

    this._seed = 1337;
    const many = (n, type, filter, extra) => { for (let i = 0; i < n; i++) tryPlace(type, filter, extra); };

    many(24, 'tree', (z) => ['residential', 'park', 'farm', 'future', 'playground', 'lake', 'plaza', 'commercial'].includes(z), { flat: false });
    many(24, 'citytree', (z) => ['residential', 'park', 'lake', 'future', 'playground', 'commercial', 'farm'].includes(z), { flat: false });
    many(32, 'bush', (z) => ['residential', 'park', 'lake', 'farm', 'future', 'playground', 'commercial', 'plaza'].includes(z), { flat: false });
    many(60, 'flower', (z) => ['residential', 'park', 'plaza', 'playground', 'commercial'].includes(z), { flat: true });
    many(18, 'flowerpot', (z) => ['residential', 'plaza', 'commercial', 'playground'].includes(z), { flat: false });
    many(12, 'bench', (z) => ['park', 'plaza', 'playground'].includes(z), { flat: false });
    many(8, 'cafe', (z) => ['commercial', 'plaza'].includes(z), { flat: false });
    many(8, 'rock', (z) => ['park', 'future', 'farm', 'lake'].includes(z), { flat: true });
    many(14, 'fence', (z) => ['farm', 'park', 'residential'].includes(z), { flat: false });
    many(6, 'hydrant', (z) => ['residential', 'commercial', 'plaza'].includes(z), { flat: false });
    many(6, 'mailbox', (z) => ['residential', 'commercial'].includes(z), { flat: false });

    // Decorative lakeside lily pads inside water tiles
    this.lilyPads = [];
    for (const { tx, ty } of this.waterTiles) {
      const h = hash2(tx, ty, 307);
      if (h > 0.84) {
        this.lilyPads.push({
          tx, ty,
          ox: 6 + Math.floor(hash2(tx, ty, 311) * 12),
          oy: 6 + Math.floor(hash2(tx, ty, 313) * 12),
          lotus: hash2(tx, ty, 317) > 0.55,
          phase: hash2(tx, ty, 319) * Math.PI * 2,
        });
      }
    }

    this.flatDecor = flat;
    this.tallDecor = tall;
    this.lampList = tall.filter((d) => d.type === 'lamp');
    this.trafficLightList = tall.filter((d) => d.type === 'trafficlight');
  }

  _nearPavedLot(tx, ty) {
    for (const b of this.buildings) {
      const bt = b.building_type;
      if (bt !== 'shop' && bt !== 'market') continue;
      if (tx >= b.tile_x - 2 && tx < b.tile_x + b.width + 2 && ty >= b.tile_y - 1 && ty < b.tile_y + b.height + 2) return true;
    }
    return false;
  }

  // ------------------------------------------------------------- static layer
  _paintGround(c, tx, ty, ts) {
    const zone = this.getZoneAtTile(tx, ty);
    const zt = zone ? zone.zone_type : 'none';
    const h = hash2(tx, ty, 3);
    const water = this.isWaterTile(tx, ty);

    if (water) {
      if (cityKit.ready) {
        cityKit.drawCell(c, 9, 7, tx * ts, ty * ts, ts, ts);
      } else {
        const w = ['water_1', 'water_2', 'water_3'][Math.floor(hash2(tx, ty, 8) * 3)];
        homeKit.draw(c, w, tx * ts, ty * ts, ts, ts);
      }
      return;
    }

    // Cohesive RPG Urban grass base for natural zones
    const drawCityGrass = () => {
      if (cityKit.ready) {
        cityKit.drawCell(c, 1, 1, tx * ts, ty * ts, ts, ts);
        if (h > 0.88) cityKit.drawCell(c, 5, 0, tx * ts, ty * ts, ts, ts);
        else if (h > 0.78) cityKit.drawCell(c, 6, 0, tx * ts, ty * ts, ts, ts);
        return true;
      }
      return homeKit.draw(c, GRASS_CHOICES[Math.floor(h * GRASS_CHOICES.length)], tx * ts, ty * ts, ts, ts);
    };

    let name = 'grass_1';
    let painted = false;
    switch (zt) {
      case 'plaza': {
        // Warm sandstone plaza medallion around the statue, lush lawn border
        const d = Math.abs(tx - 30) + Math.abs(ty - 17);
        if (d <= 5) {
          if (cityKit.ready) {
            if (d <= 1) cityKit.drawCell(c, 9, 4, tx * ts, ty * ts, ts, ts);
            else if (d <= 3) cityKit.drawCell(c, 1, 4, tx * ts, ty * ts, ts, ts);
            else cityKit.drawCell(c, 9, 1, tx * ts, ty * ts, ts, ts);
            painted = true;
          } else {
            name = d <= 1 ? 'cobble_2' : 'pavement_1';
          }
        } else {
          painted = drawCityGrass();
        }
        break;
      }
      case 'commercial': {
        if (this._nearPavedLot(tx, ty)) {
          if (cityKit.ready) {
            cityKit.drawCell(c, ((tx + ty) & 1) ? 9 : 13, 1, tx * ts, ty * ts, ts, ts);
            painted = true;
          } else {
            const ch = hash2(tx, ty, 24);
            name = ch < 0.34 ? 'cobble_1' : ch < 0.68 ? 'cobble_2' : 'cobble_3';
          }
        } else {
          painted = drawCityGrass();
        }
        break;
      }
      case 'playground':
        if (h < 0.14 && cityKit.ready) {
          cityKit.drawCell(c, 9, 1, tx * ts, ty * ts, ts, ts);
          painted = true;
        } else if (cityKit.ready && h < 0.85) {
          cityKit.drawCell(c, 1, 4, tx * ts, ty * ts, ts, ts);
          painted = true;
        } else {
          name = h < 0.12 ? 'pavement_2' : 'sand';
        }
        break;
      case 'farm':
        if (h > 0.90) name = 'dirt';
        else painted = drawCityGrass();
        break;
      case 'future':
        if (cityKit.ready) {
          cityKit.drawCell(c, h < 0.45 ? 9 : 1, h < 0.45 ? 4 : 4, tx * ts, ty * ts, ts, ts);
          if (h > 0.72) {
            c.fillStyle = 'rgba(70, 88, 72, 0.22)';
            c.fillRect(tx * ts, ty * ts, ts, ts);
          }
          painted = true;
        } else {
          name = h < 0.4 ? 'grass_dark' : h < 0.78 ? 'grass_3' : 'dirt';
        }
        break;
      case 'park':
        painted = drawCityGrass();
        break;
      case 'lake': {
        let nearWater = false;
        for (let oy = -1; oy <= 1 && !nearWater; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (this.isWaterTile(tx + ox, ty + oy)) { nearWater = true; break; }
        }
        if (nearWater) {
          if (cityKit.ready) {
            cityKit.drawCell(c, 1, 4, tx * ts, ty * ts, ts, ts);
            painted = true;
          } else {
            name = 'sand';
          }
        } else {
          painted = drawCityGrass();
        }
        break;
      }
      case 'residential':
      default:
        painted = drawCityGrass();
        break;
    }

    if (!painted && !homeKit.draw(c, name, tx * ts, ty * ts, ts, ts)) {
      const colors = { plaza: '#c9c9cf', commercial: '#b9bcc8', playground: '#f2d9a0', farm: '#56c1a4', park: '#56c1a4', lake: '#56c1a4' };
      c.fillStyle = colors[zt] || '#56c1a4';
      c.fillRect(tx * ts, ty * ts, ts, ts);
      return;
    }

    // Subtle organic grass blades & wildflowers
    const isNaturalGrass = zt !== 'playground' && zt !== 'future' && !(zt === 'plaza' && Math.abs(tx - 30) + Math.abs(ty - 17) <= 5) && !(zt === 'commercial' && this._nearPavedLot(tx, ty));
    if (isNaturalGrass) {
      const t1 = hash2(tx, ty, 11), t2 = hash2(tx, ty, 12);
      if (t1 < 0.45) {
        const gx = tx * ts + 4 + Math.floor(t2 * (ts - 12));
        const gy = ty * ts + 8 + Math.floor(hash2(tx, ty, 13) * (ts - 14));
        c.fillStyle = 'rgba(32, 116, 84, 0.35)';
        c.fillRect(gx, gy, 3, 2); c.fillRect(gx + 4, gy - 2, 2, 3);
        c.fillStyle = 'rgba(182, 245, 206, 0.38)';
        c.fillRect(gx + 1, gy + 2, 2, 2);
      }
      if (t1 > 0.94) {
        const fx = tx * ts + 8 + Math.floor(t2 * (ts - 20));
        const fy = ty * ts + 8 + Math.floor(hash2(tx, ty, 14) * (ts - 20));
        const col = [PALETTE.cream, PALETTE.pinkLight, PALETTE.gold][Math.floor(hash2(tx, ty, 15) * 3)];
        c.fillStyle = col;
        c.fillRect(fx, fy, 3, 3);
        c.fillStyle = 'rgba(255,255,255,0.85)';
        c.fillRect(fx + 1, fy + 1, 1, 1);
      }
    }
  }

  _paintSidewalk(c, tx, ty, ts) {
    const x = tx * ts, y = ty * ts;
    if (cityKit.ready) {
      cityKit.drawCell(c, 9, 1, x, y, ts, ts);
      // Subtle paved seam lines & clean top highlight
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(x, y, ts, 2);
      c.fillStyle = 'rgba(40,46,66,0.14)';
      c.fillRect(x, y + ts - 2, ts, 2);
      if ((tx + ty) % 2 === 0) {
        c.fillStyle = 'rgba(255,255,255,0.06)';
        c.fillRect(x + 2, y + 2, ts - 4, ts - 4);
      }
    } else {
      const h = hash2(tx, ty, 31);
      homeKit.draw(c, h < 0.5 ? 'pavement_1' : 'pavement_2', x, y, ts, ts);
    }
  }

  _paintRoad(c, tx, ty, ts) {
    const x = tx * ts, y = ty * ts;
    const N = this.isRoadTile(tx, ty - 1), S = this.isRoadTile(tx, ty + 1);
    const W = this.isRoadTile(tx - 1, ty), E = this.isRoadTile(tx + 1, ty);
    const horiz = this._isHorizontalRoad(tx, ty);
    const vert = this._isVerticalRoad(tx, ty);
    const isInter = (N || S) && (W || E);

    // Clean RPG Urban asphalt base
    if (cityKit.ready) {
      cityKit.drawCell(c, 1, 16, x, y, ts, ts);
    } else {
      homeKit.draw(c, 'road_h', x, y, ts, ts);
    }

    // Zebra crosswalks right next to intersections!
    const nearInterH = horiz && !vert && ((this.isRoadTile(tx - 1, ty) && this._isVerticalRoad(tx - 1, ty)) || (this.isRoadTile(tx + 1, ty) && this._isVerticalRoad(tx + 1, ty)));
    const nearInterV = vert && !horiz && ((this.isRoadTile(tx, ty - 1) && this._isHorizontalRoad(tx, ty - 1)) || (this.isRoadTile(tx, ty + 1) && this._isHorizontalRoad(tx, ty + 1)));

    if (nearInterH) {
      c.fillStyle = 'rgba(242, 245, 255, 0.72)';
      for (let sy = 4; sy < ts - 4; sy += 6) {
        c.fillRect(x + 6, y + sy, ts - 12, 3);
      }
    } else if (nearInterV) {
      c.fillStyle = 'rgba(242, 245, 255, 0.72)';
      for (let sx = 4; sx < ts - 4; sx += 6) {
        c.fillRect(x + sx, y + 6, 3, ts - 12);
      }
    } else if (isInter) {
      // Subtle intersection guide dot
      c.fillStyle = 'rgba(255, 224, 130, 0.35)';
      c.fillRect(x + ts / 2 - 2, y + ts / 2 - 2, 4, 4);
    } else if (horiz && !vert && !N && !S && tx % 2 === 0) {
      c.fillStyle = 'rgba(255, 225, 130, 0.75)';
      c.fillRect(x + 6, y + ts / 2 - 1, ts - 12, 2);
    } else if (vert && !horiz && !W && !E && ty % 2 === 0) {
      c.fillStyle = 'rgba(255, 225, 130, 0.75)';
      c.fillRect(x + ts / 2 - 1, y + 6, 2, ts - 12);
    }

    // Crisp curb borders on exposed edges
    const th = 3;
    if (!N) {
      c.fillStyle = '#c8cddb'; c.fillRect(x, y, ts, th);
      c.fillStyle = 'rgba(20,26,40,0.22)'; c.fillRect(x, y + th, ts, 1);
    }
    if (!S) {
      c.fillStyle = '#aeb5c7'; c.fillRect(x, y + ts - th, ts, th);
    }
    if (!W) {
      c.fillStyle = '#c8cddb'; c.fillRect(x, y, th, ts);
      c.fillStyle = 'rgba(20,26,40,0.22)'; c.fillRect(x + th, y, 1, ts);
    }
    if (!E) {
      c.fillStyle = '#aeb5c7'; c.fillRect(x + ts - th, y, th, ts);
    }
  }

  _paintWaterDetails(c, tx, ty, ts) {
    // Rounded stone/sand shoreline edges where water touches land
    const x = tx * ts, y = ty * ts;
    const N = !this.isWaterTile(tx, ty - 1);
    const S = !this.isWaterTile(tx, ty + 1);
    const W = !this.isWaterTile(tx - 1, ty);
    const E = !this.isWaterTile(tx + 1, ty);
    if (N) {
      c.fillStyle = 'rgba(240, 226, 188, 0.65)'; c.fillRect(x, y, ts, 3);
      c.fillStyle = 'rgba(215, 248, 255, 0.6)'; c.fillRect(x, y + 3, ts, 2);
    }
    if (S) {
      c.fillStyle = 'rgba(215, 248, 255, 0.5)'; c.fillRect(x, y + ts - 4, ts, 2);
      c.fillStyle = 'rgba(240, 226, 188, 0.65)'; c.fillRect(x, y + ts - 2, ts, 2);
    }
    if (W) {
      c.fillStyle = 'rgba(240, 226, 188, 0.65)'; c.fillRect(x, y, 3, ts);
      c.fillStyle = 'rgba(215, 248, 255, 0.55)'; c.fillRect(x + 3, y, 2, ts);
    }
    if (E) {
      c.fillStyle = 'rgba(215, 248, 255, 0.5)'; c.fillRect(x + ts - 4, y, 2, ts);
      c.fillStyle = 'rgba(240, 226, 188, 0.65)'; c.fillRect(x + ts - 2, y, 2, ts);
    }
  }

  rebuildStatic() {
    const ts = this.tileSize;
    const W = this.widthPx, H = this.heightPx;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#4cae4f';
    c.fillRect(0, 0, W, H);

    for (let ty = 0; ty < this.heightTiles; ty++) {
      for (let tx = 0; tx < this.widthTiles; tx++) {
        this._paintGround(c, tx, ty, ts);
      }
    }
    // sidewalks
    for (const k of this.sidewalkSet) {
      const [tx, ty] = k.split(',').map(Number);
      this._paintSidewalk(c, tx, ty, ts, false);
    }
    // roads
    for (const t of this.roadTiles) this._paintRoad(c, t.tx, t.ty, ts);
    // water shore foam
    for (const t of this.waterTiles) this._paintWaterDetails(c, t.tx, t.ty, ts);
    // cozy wooden pier extending onto the west side of the lake
    this._paintLakePier(c, ts);

    this.staticLayer = cv;
  }

  _paintLakePier(c, ts) {
    const lake = this.zones.find((z) => z.zone_type === 'lake');
    if (!lake) return;
    const py = Math.floor(lake.y + lake.height / 2);
    // Find the first water tile from the left edge of the lake at py
    let startTx = -1;
    for (let tx = lake.x; tx < lake.x + lake.width; tx++) {
      if (this.isWaterTile(tx, py)) { startTx = tx; break; }
    }
    if (startTx < 0) return;
    const x0 = (startTx - 1) * ts + 8;
    const y0 = py * ts + 4;
    const len = ts * 3 - 4;
    const h = ts - 8;
    // Water shadow under pier
    c.fillStyle = 'rgba(18, 48, 78, 0.32)';
    c.fillRect(x0 + 4, y0 + h, len - 4, 5);
    // Wooden deck planks
    c.fillStyle = '#8b5a34';
    c.fillRect(x0, y0, len, h);
    c.fillStyle = '#b47a4c';
    c.fillRect(x0, y0 + 2, len, h - 4);
    for (let px = x0 + 4; px < x0 + len - 3; px += 7) {
      c.fillStyle = 'rgba(72, 42, 20, 0.45)';
      c.fillRect(px, y0 + 2, 1, h - 4);
    }
    // Support posts
    for (const px of [x0 + 2, x0 + Math.floor(len * 0.5), x0 + len - 6]) {
      c.fillStyle = '#5c381c';
      c.fillRect(px, y0 - 2, 5, 5);
      c.fillRect(px, y0 + h - 3, 5, 5);
      c.fillStyle = '#dfb07e';
      c.fillRect(px + 1, y0 - 1, 3, 2);
      c.fillRect(px + 1, y0 + h - 2, 3, 2);
    }
  }

  // ------------------------------------------------------------------ drawing
  drawGround(ctx, camera, nowMs) {
    const ts = this.tileSize;
    const b = camera.getVisibleBounds();
    const cv = this.staticLayer;
    if (cv) {
      const sx = clamp(Math.floor(b.left), 0, this.widthPx);
      const sy = clamp(Math.floor(b.top), 0, this.heightPx);
      const ex = clamp(Math.ceil(b.right), 0, this.widthPx);
      const ey = clamp(Math.ceil(b.bottom), 0, this.heightPx);
      if (ex > sx && ey > sy) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(cv, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
      }
    } else {
      ctx.fillStyle = '#56c1a4';
      ctx.fillRect(0, 0, this.widthPx, this.heightPx);
    }

    // animated water shimmer
    const tSec = nowMs / 1000;
    for (const { tx, ty } of this.waterTiles) {
      const x = tx * ts, y = ty * ts;
      if (x + ts < b.left || x > b.right || y + ts < b.top || y > b.bottom) continue;
      const h = hash2(tx, ty, 51);
      if (h > 0.52) {
        const px = ((h * 1.7 + tSec * 0.06) % 1);
        const gx = x + 4 + px * (ts - 16);
        const gy = y + 6 + hash2(tx, ty, 52) * (ts - 14);
        const a = 0.18 + 0.24 * Math.sin(tSec * 1.6 + h * 12);
        if (a > 0.03) {
          ctx.fillStyle = `rgba(230,250,255,${a.toFixed(3)})`;
          ctx.fillRect(gx, gy, 8, 2);
          ctx.fillRect(gx + 10, gy + 5, 5, 2);
        }
      }
      // gentle wave line
      const wx = x + 6 + Math.sin(tSec * 1.2 + tx * 0.7 + ty * 0.5) * 4;
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(wx, y + ts * 0.55 + Math.sin(tSec + tx) * 2, 10, 1);
    }

    // floating lily pads & lotus blossoms
    for (const lp of (this.lilyPads || [])) {
      const lx = lp.tx * ts + lp.ox + Math.sin(tSec * 0.9 + lp.phase) * 1.5;
      const ly = lp.ty * ts + lp.oy + Math.cos(tSec * 0.7 + lp.phase) * 1.0;
      if (lx + 16 < b.left || lx > b.right || ly + 16 < b.top || ly > b.bottom) continue;
      ctx.fillStyle = '#2d8f58';
      ctx.fillRect(Math.round(lx), Math.round(ly) + 1, 9, 7);
      ctx.fillStyle = '#56cf80';
      ctx.fillRect(Math.round(lx) + 1, Math.round(ly), 7, 6);
      ctx.fillStyle = '#5cb9db';
      ctx.fillRect(Math.round(lx) + 6, Math.round(ly) + 2, 3, 2);
      if (lp.lotus) {
        ctx.fillStyle = '#ff9ecf';
        ctx.fillRect(Math.round(lx) + 2, Math.round(ly) + 1, 4, 4);
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(Math.round(lx) + 3, Math.round(ly) + 2, 2, 2);
      }
    }

    // flat decorations (flowers / rocks)
    for (const d of this.flatDecor) this._drawFlatDecor(ctx, d, ts, nowMs, b);

    // soft drifting cloud shadows across the landscape
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const cx = ((tSec * (9 + i * 2) + i * 540) % (this.widthPx + 420)) - 210;
      const cy = 150 + i * 220 + Math.sin(tSec * 0.2 + i) * 30;
      if (cx + 180 < b.left || cx - 180 > b.right || cy + 100 < b.top || cy - 100 > b.bottom) continue;
      ctx.fillStyle = 'rgba(12, 26, 36, 0.055)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 130 + i * 18, 48 + i * 6, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFlatDecor(ctx, d, ts, nowMs, b) {
    const x = d.tx * ts, y = d.ty * ts;
    if (x + ts < b.left || x > b.right || y + ts < b.top || y > b.bottom) return;
    if (d.type === 'flower') {
      const names = ['flower_red', 'flower_yellow', 'flower_blue'];
      const name = names[d.variant % 3];
      const sway = Math.round(Math.sin(nowMs / 620 + d.tx * 1.3 + d.ty * 0.7) * 1.5);
      if (!homeKit.draw(ctx, name, x + sway, y + 2, 32, 32)) {
        ctx.fillStyle = '#3fae5a'; ctx.fillRect(x + 14, y + 16, 2, 8);
        ctx.fillStyle = [PALETTE.pink, PALETTE.gold, PALETTE.sky][d.variant % 3];
        ctx.fillRect(x + 12, y + 12, 6, 6);
      }
    } else if (d.type === 'rock') {
      if (!homeKit.draw(ctx, 'rock', x, y + 2, 32, 32)) {
        ctx.fillStyle = '#9aa0ad'; ctx.fillRect(x + 8, y + 12, 16, 10);
      }
    }
  }

  // Tall decoration rendered by the game's y-sorted pass.
  // 16px source sprites are drawn at integer 2x / 3x scale for pixel-crisp edges.
  drawDecorItem(ctx, d, ts, nowMs) {
    const x = d.tx * ts, y = d.ty * ts;
    const cx = x + ts / 2, by = y + ts - 1;
    const phase = d.tx * 0.9 + d.ty * 0.6;
    switch (d.type) {
      case 'tree': {
        const names = ['tree_oak', 'tree_light', 'tree_autumn', 'tree_pine', 'tree_oak', 'tree_light'];
        const name = names[d.variant % names.length];
        const sway = Math.sin(nowMs / 1000 + phase) * 0.035;
        ctx.save();
        ctx.translate(cx, by);
        ctx.rotate(sway);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath(); ctx.ellipse(0, -1, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
        if (!homeKit.draw(ctx, name, -24, -47, 48, 48)) {
          ctx.fillStyle = '#7a4f2a'; ctx.fillRect(-3, -12, 6, 12);
          ctx.fillStyle = '#39a452'; ctx.fillRect(-14, -34, 28, 20);
        }
        ctx.restore();
        break;
      }
      case 'citytree': {
        const variant = d.variant % 4;
        const sway = Math.sin(nowMs / 1150 + phase * 1.3) * 0.035;
        const bw = 32, bh = 96;
        ctx.save();
        ctx.translate(cx, by + 2);
        ctx.rotate(sway);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath(); ctx.ellipse(0, -2, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
        if (!cityKit.drawTree(ctx, variant, -bw / 2, -bh + 3, bw, bh)) {
          ctx.fillStyle = '#39a452'; ctx.fillRect(-14, -60, 28, 50);
        }
        ctx.restore();
        break;
      }
      case 'bush': {
        const sway = Math.sin(nowMs / 1000 + phase) * 0.02;
        const bx = cx, byy = y + ts;
        ctx.save();
        ctx.translate(bx, byy);
        ctx.rotate(sway);
        ctx.fillStyle = 'rgba(0,0,0,0.13)';
        ctx.beginPath(); ctx.ellipse(0, -2, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
        if (!homeKit.draw(ctx, 'bush', -24, -44, 48, 48)) {
          ctx.fillStyle = '#3fae5a'; ctx.fillRect(-13, -20, 26, 20);
        }
        ctx.restore();
        break;
      }
      case 'flowerpot': {
        const names = ['flower_pot_red', 'flower_pot_yellow', 'flower_pot_pink'];
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath(); ctx.ellipse(cx, by, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
        if (!homeKit.draw(ctx, names[d.variant % 3], cx - 16, by - 31, 32, 32)) {
          ctx.fillStyle = '#c96a4a'; ctx.fillRect(cx - 8, by - 14, 16, 14);
        }
        break;
      }
      case 'lamp': {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath(); ctx.ellipse(cx, by, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
        if (!animKit.draw(ctx, 'street_lamp', cx - 24, by - 46, 48, 48)) {
          if (!homeKit.draw(ctx, 'lamp_post', cx - 24, by - 46, 48, 48)) {
            ctx.fillStyle = '#3b4252'; ctx.fillRect(cx - 2, by - 40, 4, 40);
            ctx.fillStyle = PALETTE.gold; ctx.fillRect(cx - 8, by - 48, 16, 10);
          }
        }
        break;
      }
      case 'bench': {
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath(); ctx.ellipse(cx, by, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
        homeKit.draw(ctx, 'bench', cx - 24, by - 42, 48, 48);
        break;
      }
      case 'cafe': {
        homeKit.draw(ctx, 'cafe_table', cx - 26, by - 44, 48, 48);
        homeKit.draw(ctx, 'flower_pot_pink', cx + 8, by - 30, 32, 32);
        break;
      }
      case 'fence': {
        const name = d.variant % 3 === 0 ? 'fence_iron' : 'fence_wood';
        homeKit.draw(ctx, name, x, by - 31, 32, 32);
        break;
      }
      case 'hydrant': {
        homeKit.draw(ctx, 'hydrant', cx - 16, by - 31, 32, 32);
        break;
      }
      case 'mailbox': {
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath(); ctx.ellipse(cx, by, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
        if (!animKit.draw(ctx, 'mailbox', cx - 16, by - 31, 32, 32)) {
          homeKit.draw(ctx, 'mailbox', cx - 16, by - 31, 32, 32);
        }
        break;
      }
      case 'sign': {
        const name = d.variant === 0 ? 'street_sign' : 'stop_sign';
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath(); ctx.ellipse(cx, by, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        homeKit.draw(ctx, name, cx - 16, by - 32, 32, 32);
        break;
      }
      case 'trafficlight': {
        const f = trafficFrame(trafficState(nowMs, d.ix ?? d.tx, d.iy ?? d.ty, d.axis || 'h'));
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath(); ctx.ellipse(cx, by, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
        if (!animKit.draw(ctx, `traffic_light_${f}`, cx - 24, by - 46, 48, 48)) {
          ctx.fillStyle = '#2d3340'; ctx.fillRect(cx - 3, by - 44, 6, 44);
          ctx.fillStyle = ['#ff7a6b', '#ffd86b', '#8dff9e'][f];
          ctx.fillRect(cx - 5, by - 46, 10, 10);
        }
        break;
      }
      case 'busstop': {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath(); ctx.ellipse(cx, by, 29, 6, 0, 0, Math.PI * 2); ctx.fill();
        if (!animKit.draw(ctx, 'bus_stop', cx - 32, by - 31, 64, 32)) {
          ctx.fillStyle = '#3d6fb8'; ctx.fillRect(cx - 26, by - 30, 52, 6);
          ctx.fillRect(cx - 24, by - 24, 3, 24); ctx.fillRect(cx + 21, by - 24, 3, 24);
        }
        break;
      }
    }
  }

  // World-space additive night light sources from street lamps + traffic lights.
  collectLampLights(bounds, night, nowMs, out) {
    if (night < 0.05) return;
    const ts = this.tileSize;
    for (const d of this.lampList) {
      const cx = d.tx * ts + ts / 2, cy = d.ty * ts + ts - 1 - 40;
      if (cx + 90 < bounds.left || cx - 90 > bounds.right || cy + 90 < bounds.top || cy - 90 > bounds.bottom) continue;
      const flicker = 0.9 + 0.1 * Math.sin(nowMs / 420 + d.tx * 2.1 + d.ty);
      out.push({ x: cx, y: cy, r: 84, color: [255, 214, 130], alpha: 0.55 * night * flicker, core: true });
    }
    const tlCols = [[255, 110, 100], [255, 220, 110], [120, 255, 150]];
    for (const d of this.trafficLightList) {
      const cx = d.tx * ts + ts / 2, cy = d.ty * ts + ts - 1 - 38;
      if (cx + 40 < bounds.left || cx - 40 > bounds.right || cy + 40 < bounds.top || cy - 40 > bounds.bottom) continue;
      const f = trafficFrame(trafficState(nowMs, d.ix ?? d.tx, d.iy ?? d.ty, d.axis || 'h'));
      out.push({ x: cx, y: cy, r: 24, color: tlCols[f], alpha: 0.42 * night, core: false });
    }
  }

  drawZoneLabels(ctx, camera) {
    const ts = this.tileSize;
    ctx.save();
    ctx.font = '700 12px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const z of this.zones) {
      const cx = (z.x + z.width / 2) * ts;
      const cy = z.y * ts + 14;
      if (cx + 160 < camera.x - camera.viewportWidth / camera.zoom / 2 || cx - 160 > camera.x + camera.viewportWidth / camera.zoom / 2) continue;
      const text = z.name;
      const w = ctx.measureText(text).width + 26;
      const h = 22;
      const x0 = cx - w / 2, y0 = cy - h / 2;
      ctx.fillStyle = 'rgba(9, 19, 25, 0.78)';
      roundRect(ctx, x0, y0, w, h, 999); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 216, 107, 0.55)';
      ctx.lineWidth = 1.25;
      roundRect(ctx, x0 + 0.6, y0 + 0.6, w - 1.2, h - 1.2, 999); ctx.stroke();
      ctx.fillStyle = '#63f5b2';
      ctx.beginPath(); ctx.arc(x0 + 10, cy, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff5cc';
      ctx.fillText(text, cx + 4, cy + 0.5);
    }
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
