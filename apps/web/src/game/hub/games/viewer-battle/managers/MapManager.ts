import Phaser from 'phaser';
import { BattleMapId } from "@vlg/shared";
import { BATTLE_WORLD_HEIGHT, BATTLE_WORLD_WIDTH, SKETCH_TOWN_ISO_CONFIG } from '../config/battleConfig';

function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class MapManager {
  private currentMapId: BattleMapId | null = null;
  private container: Phaser.GameObjects.Container | null = null;
  private props: Phaser.GameObjects.GameObject[] = [];

  public buildMap(scene: Phaser.Scene, mapId: BattleMapId): void {
    if (this.currentMapId === mapId && this.container) return;
    this.clear();

    this.currentMapId = mapId;
    this.container = scene.add.container(0, 0);
    this.container.setDepth(-100);

    switch (mapId) {
      case 'fantasy-forest':
        this.buildFantasyForest(scene, this.container);
        break;
      case 'village-forest':
        this.buildVillageForest(scene, this.container);
        break;
      case 'dungeon':
        this.buildDungeon(scene, this.container);
        break;
      case 'sketch-town':
        this.buildSketchTownIsometric(scene, this.container);
        break;
    }
  }

  /**
   * Props (trees, houses, pillars, ...) are y-sorted against the characters instead
   * of living in the ground container, so a character behind a tree is occluded by it
   * and a character in front is drawn on top.
   */
  private addProp(
    scene: Phaser.Scene,
    obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite,
    depth: number
  ): void {
    obj.setDepth(Math.max(0, Math.round(depth)));
    this.props.push(obj);
  }

  public clear(): void {
    this.container?.destroy(true);
    this.container = null;
    for (const p of this.props) p.destroy();
    this.props = [];
    this.currentMapId = null;
  }

  private buildFantasyForest(scene: Phaser.Scene, root: Phaser.GameObjects.Container): void {
    const tileSize = 48; // 16px * 3
    const scale = 3;
    const cols = Math.ceil(BATTLE_WORLD_WIDTH / tileSize); // 50
    const rows = Math.ceil(BATTLE_WORLD_HEIGHT / tileSize); // 50
    const padC = 18;
    const padR = 6;
    const rng = createRng(104729);

    // Organic clearings & meandering forest paths (wide enough for smooth 8-neighbor corners)
    const isGrass = (c: number, r: number) => {
      if (c < 2 || c > cols - 3 || r < 2 || r > rows - 3) return true;
      const dCenter = Math.hypot((c - 25) * 0.9, (r - 25) * 1.05) + Math.sin(c * 0.5) * 0.7;
      const dNW = Math.hypot(c - 12, r - 12) + Math.cos(r * 0.6) * 0.6;
      const dNE = Math.hypot(c - 38, r - 13) + Math.sin(r * 0.5) * 0.6;
      const dSW = Math.hypot(c - 13, r - 38) + Math.cos(c * 0.5) * 0.6;
      const dSE = Math.hypot(c - 37, r - 37) + Math.sin(c * 0.6) * 0.6;
      const trailH = Math.abs(r - (25 + Math.round(Math.sin(c * 0.22) * 2.5))) <= 1.2 && c >= 9 && c <= 41;
      const trailV = Math.abs(c - (25 + Math.round(Math.cos(r * 0.22) * 2.5))) <= 1.2 && r >= 9 && r <= 41;
      return !(dCenter < 4.6 || dNW < 3.2 || dNE < 3.2 || dSW < 3.2 || dSE < 3.2 || trailH || trailV);
    };

    // Dark moss patches beneath wooded corners (Mockup1 & Mockup2 style)
    const isDarkMoss = (c: number, r: number) => {
      return (
        Math.hypot(c - 6, r - 7) < 4.2 ||
        Math.hypot(c - 43, r - 7) < 4.2 ||
        Math.hypot(c - 7, r - 43) < 4.2 ||
        Math.hypot(c - 43, r - 43) < 4.2 ||
        Math.hypot(c - 18, r - 30) < 2.8 ||
        Math.hypot(c - 33, r - 18) < 2.8
      );
    };

    for (let r = -padR; r < rows + padR; r++) {
      for (let c = -padC; c < cols + padC; c++) {
        const dirtHash = Math.abs(r * 13 + c * 7) % 15;
        const dirtFrame = dirtHash === 0 ? 7 : dirtHash === 5 ? 6 : dirtHash === 10 ? 14 : 15;
        root.add(
          scene.add
            .image(c * tileSize + tileSize / 2, r * tileSize + tileSize / 2, 'vb_map_ff_tiles', dirtFrame)
            .setScale(scale)
        );

        if (isGrass(c, r)) {
          const up = isGrass(c, r - 1);
          const down = isGrass(c, r + 1);
          const left = isGrass(c - 1, r);
          const right = isGrass(c + 1, r);
          const upLeft = isGrass(c - 1, r - 1);
          const upRight = isGrass(c + 1, r - 1);
          const downLeft = isGrass(c - 1, r + 1);
          const downRight = isGrass(c + 1, r + 1);

          let gFrame = 9;
          if (!up && !left) gFrame = 0;
          else if (!up && !right) gFrame = 2;
          else if (!down && !left) gFrame = 16;
          else if (!down && !right) gFrame = 18;
          else if (!up) gFrame = 1;
          else if (!down) gFrame = 17;
          else if (!left) gFrame = 8;
          else if (!right) gFrame = 10;
          else if (!downRight) gFrame = 3;
          else if (!downLeft) gFrame = 4;
          else if (!upRight) gFrame = 11;
          else if (!upLeft) gFrame = 12;
          else {
            const n = Math.abs(Math.sin(r * 127.1 + c * 311.7) * 43758.5453) % 1;
            gFrame = n < 0.04 ? 5 : n < 0.08 ? 13 : n < 0.11 ? 21 : 9;
          }

          root.add(
            scene.add
              .image(c * tileSize + tileSize / 2, r * tileSize + tileSize / 2, 'vb_map_ff_tiles', gFrame)
              .setScale(scale)
          );

          // Dark olive moss overlay in wooded patches
          if (gFrame === 9 && isDarkMoss(c, r)) {
            const mu = isDarkMoss(c, r - 1);
            const md = isDarkMoss(c, r + 1);
            const ml = isDarkMoss(c - 1, r);
            const mr = isDarkMoss(c + 1, r);
            let mFrame = 33;
            if (!mu && !ml) mFrame = 24;
            else if (!mu && !mr) mFrame = 26;
            else if (!md && !ml) mFrame = 40;
            else if (!md && !mr) mFrame = 42;
            else if (!mu) mFrame = 25;
            else if (!md) mFrame = 41;
            else if (!ml) mFrame = 32;
            else if (!mr) mFrame = 34;
            root.add(
              scene.add
                .image(c * tileSize + tileSize / 2, r * tileSize + tileSize / 2, 'vb_map_ff_tiles', mFrame)
                .setScale(scale)
            );
          }
        }
      }
    }

    // Raised stone-rimmed cliff plateaus (Mockup1 style)
    const plateaus = [
      { oc: 10, or: 4, w: 5, h: 3 },
      { oc: 34, or: 4, w: 6, h: 3 },
      { oc: 4, or: 29, w: 4, h: 3 },
      { oc: 40, or: 30, w: 5, h: 3 },
    ];
    for (const pl of plateaus) {
      for (let pr = 0; pr < pl.h; pr++) {
        for (let pc = 0; pc < pl.w; pc++) {
          let cf = 9;
          if (pr === 0 && pc === 0) cf = 27;
          else if (pr === 0 && pc === pl.w - 1) cf = 29;
          else if (pr === 0) cf = 28;
          else if (pr === pl.h - 1 && pc === 0) cf = 43;
          else if (pr === pl.h - 1 && pc === pl.w - 1) cf = 45;
          else if (pr === pl.h - 1) cf = 44;
          else if (pc === 0) cf = 35;
          else if (pc === pl.w - 1) cf = 37;
          root.add(
            scene.add
              .image((pl.oc + pc) * tileSize + tileSize / 2, (pl.or + pr) * tileSize + tileSize / 2, 'vb_map_ff_tiles', cf)
              .setScale(scale)
          );
        }
      }
    }

    // 3 Scenic Stone-Bordered Ponds with Lilypads (frames 111, 118)
    const ponds = [
      { oc: 34, or: 23, w: 5, h: 4 },
      { oc: 8, or: 22, w: 4, h: 3 },
      { oc: 23, or: 7, w: 4, h: 3 },
    ];
    for (const pond of ponds) {
      for (let pr = 0; pr < pond.h; pr++) {
        for (let pc = 0; pc < pond.w; pc++) {
          let pf = 89;
          if (pr === 0 && pc === 0) pf = 80;
          else if (pr === 0 && pc === pond.w - 1) pf = 82;
          else if (pr === 0) pf = 81;
          else if (pr === pond.h - 1 && pc === 0) pf = 96;
          else if (pr === pond.h - 1 && pc === pond.w - 1) pf = 98;
          else if (pr === pond.h - 1) pf = 97;
          else if (pc === 0) pf = 88;
          else if (pc === pond.w - 1) pf = 90;
          else if ((pr + pc) % 2 === 1) pf = 111;
          else if (pr === 2 && pc === 2) pf = 118;
          root.add(
            scene.add
              .image((pond.oc + pc) * tileSize + tileSize / 2, (pond.or + pr) * tileSize + tileSize / 2, 'vb_map_ff_tiles', pf)
              .setScale(scale)
          );
        }
      }
    }

    // Core collision trees & rocks matching MatchManager
    const props: Array<{ x: number; y: number; frame: string; s: number }> = [
      { x: 450, y: 450, frame: 'ff_oak', s: 2.0 },
      { x: 1950, y: 450, frame: 'ff_oak', s: 2.0 },
      { x: 450, y: 1950, frame: 'ff_oak', s: 2.0 },
      { x: 1950, y: 1950, frame: 'ff_oak', s: 2.0 },
      { x: 320, y: 1200, frame: 'ff_pine', s: 2.05 },
      { x: 2080, y: 1200, frame: 'ff_pine', s: 2.05 },
      { x: 1200, y: 340, frame: 'ff_oak', s: 1.95 },
      { x: 1200, y: 2060, frame: 'ff_oak', s: 1.95 },
      { x: 820, y: 820, frame: 'ff_rock', s: 2.5 },
      { x: 1580, y: 820, frame: 'ff_rock', s: 2.5 },
      { x: 820, y: 1580, frame: 'ff_log', s: 2.2 },
      { x: 1580, y: 1580, frame: 'ff_bush', s: 2.3 },
    ];

    // Natural woodland groves (clusters of 2-4 trees + accompanying mushrooms, logs & bushes)
    const groveCenters = [
      [180, 260], [680, 260], [1680, 280], [2180, 300],
      [160, 780], [640, 620], [1760, 620], [2200, 780],
      [180, 1660], [660, 1780], [1740, 1780], [2200, 1660],
      [220, 2180], [880, 2160], [1540, 2160], [2160, 2180],
      [960, 600], [1460, 600], [960, 1800], [1460, 1800],
      [-320, 420], [-280, 1180], [-360, 1920], [2720, 420], [2680, 1220], [2740, 1940],
    ];
    for (const [gx = 0, gy = 0] of groveCenters) {
      const treeCount = 2 + Math.floor(rng() * 3);
      for (let t = 0; t < treeCount; t++) {
        const tx = gx + (rng() - 0.5) * 180;
        const ty = gy + (rng() - 0.5) * 160;
        const gc = Math.floor(tx / tileSize);
        const gr = Math.floor(ty / tileSize);
        if (!isGrass(gc, gr)) continue;
        const nearPond = ponds.some(
          (p) => tx > p.oc * tileSize - 50 && tx < (p.oc + p.w) * tileSize + 50 && ty > p.or * tileSize - 50 && ty < (p.or + p.h) * tileSize + 50
        );
        if (nearPond) continue;
        const isOak = rng() < 0.55;
        props.push({
          x: tx,
          y: ty,
          frame: isOak ? 'ff_oak' : 'ff_pine',
          s: 1.75 + rng() * 0.45,
        });
      }
      // Companion mushrooms, fallen log or bush near the grove
      props.push({
        x: gx + (rng() - 0.5) * 140,
        y: gy + 55 + rng() * 40,
        frame: rng() < 0.5 ? 'ff_mushroom_lg' : 'ff_mushroom_sm',
        s: 1.7 + rng() * 0.4,
      });
      if (rng() < 0.65) {
        props.push({
          x: gx + (rng() - 0.5) * 150,
          y: gy + (rng() - 0.5) * 130,
          frame: rng() < 0.45 ? 'ff_bush' : rng() < 0.75 ? 'ff_log' : 'ff_rock_sm',
          s: 1.8 + rng() * 0.4,
        });
      }
    }

    // Small meadow bushes & mushroom clusters
    for (let i = 0; i < 65; i++) {
      const rx = -550 + rng() * (BATTLE_WORLD_WIDTH + 1100);
      const ry = -120 + rng() * (BATTLE_WORLD_HEIGHT + 240);
      if (!isGrass(Math.floor(rx / tileSize), Math.floor(ry / tileSize))) continue;
      const roll = rng();
      const frame = roll < 0.45 ? 'ff_bush_sm' : roll < 0.75 ? 'ff_mushroom_md' : 'ff_rock_sm';
      props.push({ x: rx, y: ry, frame, s: 1.65 + rng() * 0.45 });
    }

    for (const pond of ponds) {
      const px = pond.oc * tileSize;
      const py = pond.or * tileSize;
      props.push({ x: px - 18, y: py + 55, frame: 'ff_cattail', s: 2.1 });
      props.push({ x: px + pond.w * tileSize + 14, y: py + 70, frame: 'ff_cattail', s: 2.1 });
      props.push({ x: px + 85, y: py - 14, frame: 'ff_reed', s: 2.0 });
      props.push({ x: px + 115, y: py + pond.h * tileSize + 8, frame: 'ff_reed', s: 2.0 });
    }

    props.sort((a, b) => a.y - b.y);
    for (const item of props) {
      const isTree = item.frame === 'ff_oak' || item.frame === 'ff_pine';
      this.addProp(
        scene,
        scene.add.image(item.x, item.y, 'vb_ff_deco_atlas', item.frame).setScale(item.s),
        item.y + (isTree ? 58 : 10)
      );
    }
  }

  private buildVillageForest(scene: Phaser.Scene, root: Phaser.GameObjects.Container): void {
    const tileSize = 64; // 32px * 2
    const scale = 2;
    const cols = Math.ceil(BATTLE_WORLD_WIDTH / tileSize); // 38
    const rows = Math.ceil(BATTLE_WORLD_HEIGHT / tileSize); // 38
    const padC = 14;
    const padR = 5;
    const rng = createRng(99371);

    // 1. Organic, curved & branching village roads (minimum 2 tiles wide for smooth 13-tile autotiling)
    const isPathTile = (c: number, r: number) => {
      if (c < 1 || c > cols - 2 || r < 1 || r > rows - 2) return false;
      const dPlaza = Math.hypot((c - 18.5) * 0.95, (r - 18) * 1.05) + Math.sin(c * 0.7) * 0.45;
      if (dPlaza < 3.4) return true;

      const curveY = 18 + Math.round(Math.sin(c * 0.24) * 2.2);
      if (c >= 4 && c <= 33 && Math.abs(r - curveY) <= 0.8) return true;

      const curveX = 18 + Math.round(Math.cos(r * 0.22) * 2.0);
      if (r >= 5 && r <= 33 && Math.abs(c - curveX) <= 0.8) return true;

      const nwX = 10 + Math.round(Math.sin(r * 0.3) * 1.2);
      if (r >= 7 && r <= 18 && Math.abs(c - nwX) <= 0.6) return true;

      const neY = 9 + Math.round(Math.cos(c * 0.28) * 1.3);
      if (c >= 18 && c <= 31 && Math.abs(r - neY) <= 0.6) return true;

      const swX = 10 + Math.round(Math.cos(r * 0.25) * 1.3);
      if (r >= 19 && r <= 29 && Math.abs(c - swX) <= 0.6) return true;

      const seY = 27 + Math.round(Math.sin(c * 0.3) * 1.2);
      if (c >= 18 && c <= 28 && Math.abs(r - seY) <= 0.6) return true;

      return false;
    };

    for (let r = -padR; r < rows + padR; r++) {
      for (let c = -padC; c < cols + padC; c++) {
        let frame = 0;
        if (isPathTile(c, r)) {
          const up = isPathTile(c, r - 1);
          const down = isPathTile(c, r + 1);
          const left = isPathTile(c - 1, r);
          const right = isPathTile(c + 1, r);
          const upLeft = isPathTile(c - 1, r - 1);
          const upRight = isPathTile(c + 1, r - 1);
          const downLeft = isPathTile(c - 1, r + 1);
          const downRight = isPathTile(c + 1, r + 1);

          if (!up && !left) frame = 5;
          else if (!up && !right) frame = 7;
          else if (!down && !left) frame = 11;
          else if (!down && !right) frame = 13;
          else if (!up) frame = 6;
          else if (!down) frame = 12;
          else if (!left) frame = 8;
          else if (!right) frame = 10;
          else if (!upLeft) frame = 14;
          else if (!upRight) frame = 15;
          else if (!downLeft) frame = 16;
          else if (!downRight) frame = 17;
          else frame = 9;
        } else {
          const h = Math.abs(r * 29 + c * 13) % 11;
          frame = h === 0 || h === 5 ? 2 : h % 3 === 0 ? 1 : 0;
        }

        root.add(
          scene.add
            .image(c * tileSize + tileSize / 2, r * tileSize + tileSize / 2, 'vb_map_vf_tiles', frame)
            .setScale(scale)
        );
      }
    }

    // 2. Asymmetrical, irregularly shaped lakes with 13-tile water autotiling
    const isWaterTile = (c: number, r: number) => {
      const inSELakeA = c >= 26 && c <= 31 && r >= 22 && r <= 26;
      const inSELakeB = c >= 28 && c <= 33 && r >= 24 && r <= 28;
      const inNWPond = Math.hypot((c - 5.5) * 0.9, (r - 11.5) * 1.1) < 2.0;
      return inSELakeA || inSELakeB || inNWPond;
    };

    for (let r = -padR; r < rows + padR; r++) {
      for (let c = -padC; c < cols + padC; c++) {
        if (!isWaterTile(c, r)) continue;
        const wu = isWaterTile(c, r - 1);
        const wd = isWaterTile(c, r + 1);
        const wl = isWaterTile(c - 1, r);
        const wr = isWaterTile(c + 1, r);
        const wul = isWaterTile(c - 1, r - 1);
        const wur = isWaterTile(c + 1, r - 1);
        const wdl = isWaterTile(c - 1, r + 1);
        const wdr = isWaterTile(c + 1, r + 1);

        let wf = 22;
        if (!wu && !wl) wf = 18;
        else if (!wu && !wr) wf = 20;
        else if (!wd && !wl) wf = 24;
        else if (!wd && !wr) wf = 26;
        else if (!wu) wf = 19;
        else if (!wd) wf = 25;
        else if (!wl) wf = 21;
        else if (!wr) wf = 23;
        else if (!wul) wf = 27;
        else if (!wur) wf = 28;
        else if (!wdl) wf = 29;
        else if (!wdr) wf = 30;

        const wx = c * tileSize + tileSize / 2;
        const wy = r * tileSize + tileSize / 2;
        root.add(scene.add.image(wx, wy, 'vb_map_vf_tiles', wf).setScale(scale));
        if (wf === 22 && scene.anims.exists('vb_anim_water')) {
          const wAnim = scene.add.sprite(wx, wy, 'vb_vf_water').setScale(scale);
          wAnim.play('vb_anim_water');
          root.add(wAnim);
        }
      }
    }

    const ySortedProps: Array<{ y: number; obj: Phaser.GameObjects.GameObject }> = [];

    // 3. Organically arranged cottages (asymmetrical, varied spacing, never in rows)
    const houses = [
      { x: 480, y: 390 },
      { x: 860, y: 470 },
      { x: 1620, y: 360 },
      { x: 2020, y: 640 },
      { x: 310, y: 1220 },
      { x: 1180, y: 860 },
      { x: 1960, y: 1140 },
      { x: 560, y: 1860 },
      { x: 1480, y: 1960 },
    ];

    for (let i = 0; i < houses.length; i++) {
      const h = houses[i]!;
      ySortedProps.push({ y: h.y, obj: scene.add.image(h.x, h.y, 'vb_vf_house').setScale(0.98 + (i % 3) * 0.04) });
      if (scene.anims.exists('vb_anim_smoke')) {
        const smoke = scene.add.sprite(h.x + 32, h.y - 78, 'vb_anim_smoke').setScale(1.25);
        smoke.play('vb_anim_smoke');
        ySortedProps.push({ y: h.y + 1, obj: smoke });
      }
      if (i % 2 === 0) {
        ySortedProps.push({ y: h.y + 56, obj: scene.add.image(h.x - 88, h.y + 56, 'vb_vf_barrel').setScale(1.45) });
      } else {
        ySortedProps.push({ y: h.y + 56, obj: scene.add.image(h.x + 88, h.y + 56, 'vb_vf_crate').setScale(1.45) });
      }
      ySortedProps.push({ y: h.y + 82, obj: scene.add.image(h.x - 62, h.y + 82, 'vb_vf_flowers').setScale(1.5) });
      ySortedProps.push({ y: h.y + 80, obj: scene.add.image(h.x + 64, h.y + 80, 'vb_vf_bush').setScale(1.5) });
    }

    // Fenced Village Flower Gardens (strictly on dry grass)
    const gardens = [
      { x: 340, y: 2010, w: 3, h: 2 },
      { x: 1860, y: 820, w: 2, h: 2 },
    ];
    for (const g of gardens) {
      for (let r = 0; r < g.h; r++) {
        for (let c = 0; c < g.w; c++) {
          const fx = g.x + c * 62;
          const fy = g.y + r * 52;
          if (!isWaterTile(Math.floor(fx / tileSize), Math.floor(fy / tileSize))) {
            ySortedProps.push({ y: fy, obj: scene.add.image(fx, fy, 'vb_vf_flowers').setScale(1.6) });
          }
        }
      }
      for (let c = 0; c < g.w; c++) {
        const fx = g.x + c * 62;
        const fy = g.y - 36;
        if (!isWaterTile(Math.floor(fx / tileSize), Math.floor(fy / tileSize))) {
          ySortedProps.push({ y: fy, obj: scene.add.image(fx, fy, 'vb_vf_fence_h').setScale(1.8) });
        }
      }
    }

    // Central Plaza Stone Landmark, Signposts & Campfires (strictly on dry land)
    ySortedProps.push({ y: 1140, obj: scene.add.image(1180, 1140, 'vb_vf_rock').setScale(2.6) });
    ySortedProps.push({ y: 1360, obj: scene.add.image(1040, 1360, 'vb_vf_sign').setScale(1.75) });
    ySortedProps.push({ y: 990, obj: scene.add.image(1360, 990, 'vb_vf_sign').setScale(1.75) });

    for (const [cx = 0, cy = 0] of [
      [1310, 1240],
      [1610, 1520],
      [1960, 290],
      [420, 2120],
    ]) {
      if (!isWaterTile(Math.floor(cx / tileSize), Math.floor(cy / tileSize)) && scene.anims.exists('vb_anim_campfire')) {
        const fire = scene.add.sprite(cx, cy, 'vb_anim_campfire').setScale(1.25);
        fire.play('vb_anim_campfire');
        ySortedProps.push({ y: cy, obj: fire });
      }
    }

    for (const [bx = 0, by = 0] of [
      [1460, 1080], [880, 1180], [700, 740], [1700, 1520], [1140, 820], [1520, 1980],
    ]) {
      if (scene.anims.exists('vb_anim_butterfly')) {
        const bf = scene.add.sprite(bx, by, 'vb_anim_butterfly').setScale(1.4);
        bf.play('vb_anim_butterfly');
        ySortedProps.push({ y: by + 20, obj: bf });
      }
    }

    // Organic tree clusters & flowers around the village & bleed margins (zero straight lines!)
    for (let i = 0; i < 110; i++) {
      const rx = -700 + rng() * (BATTLE_WORLD_WIDTH + 1400);
      const ry = -160 + rng() * (BATTLE_WORLD_HEIGHT + 320);
      const gc = Math.floor(rx / tileSize);
      const gr = Math.floor(ry / tileSize);
      if (isPathTile(gc, gr)) continue;

      const nearHouse = houses.some((h) => Math.hypot(rx - h.x, ry - h.y) < 175);
      if (nearHouse || isWaterTile(gc, gr)) continue;

      const roll = rng();
      const k =
        roll < 0.34
          ? 'vb_vf_tree_oak'
          : roll < 0.65
            ? 'vb_vf_tree_pine'
            : roll < 0.84
              ? 'vb_vf_bush'
              : 'vb_vf_flowers';
      const s = k.includes('tree') ? 1.35 + rng() * 0.45 : 1.4 + rng() * 0.4;
      ySortedProps.push({ y: ry, obj: scene.add.image(rx, ry, k).setScale(s) });
    }

    ySortedProps.sort((a, b) => a.y - b.y);
    for (const item of ySortedProps) {
      const key = (item.obj as Phaser.GameObjects.Image).texture?.key ?? '';
      const bias = key.includes('smoke')
        ? 80
        : key.includes('butterfly')
          ? 40
          : key.includes('house')
            ? 56
            : key.includes('tree')
              ? 36
              : key.includes('barrel') || key.includes('crate')
                ? 16
                : key.includes('fence')
                  ? 4
                  : 8;
      this.addProp(scene, item.obj as Phaser.GameObjects.Image, item.y + bias);
    }
  }

  private buildDungeon(scene: Phaser.Scene, root: Phaser.GameObjects.Container): void {
    const tileSize = 64; // 32px * 2
    const scale = 2;
    const cols = Math.ceil(BATTLE_WORLD_WIDTH / tileSize);
    const rows = Math.ceil(BATTLE_WORLD_HEIGHT / tileSize);

    const padC = 14;
    const padR = 5;

    for (let r = -padR; r < rows + padR; r++) {
      for (let c = -padC; c < cols + padC; c++) {
        let frame = Math.abs(r * 5 + c * 3) % 4;
        if (r <= 0 || r >= rows - 1 || c < 0 || c >= cols) frame = 17;
        else if (r === 1) frame = c % 3 === 0 ? 13 : c % 2 === 0 ? 14 : 7;
        else if (r === 2) frame = 6;
        else if (c === 0) frame = 15;
        else if (c === cols - 1) frame = 21;
        else if (Math.abs(r + c) % 7 === 0) frame = 4;

        root.add(
          scene.add
            .image(c * tileSize + tileSize / 2, r * tileSize + tileSize / 2, 'vb_map_dg_tiles', frame)
            .setScale(scale)
        );
      }
    }

    // Center Ritual Staircase & North Altar
    root.add(scene.add.image(1200, 1200, 'vb_map_dg_tiles', 5).setScale(2.8));
    root.add(scene.add.image(1200, 520, 'vb_map_dg_tiles', 9).setScale(2.6));
    root.add(scene.add.image(1200, 565, 'vb_map_dg_tiles', 7).setScale(2.6));

    // 8 3D Stone Pillars creating Dungeon Halls
    for (const p of [
      { x: 640, y: 640 },
      { x: 1760, y: 640 },
      { x: 640, y: 1760 },
      { x: 1760, y: 1760 },
      { x: 640, y: 1200 },
      { x: 1760, y: 1200 },
      { x: 1200, y: 860 },
      { x: 1200, y: 1540 },
    ]) {
      this.addProp(scene, scene.add.image(p.x, p.y - 28, 'vb_map_dg_tiles', 9).setScale(2.2), p.y + 22);
      this.addProp(scene, scene.add.image(p.x, p.y + 14, 'vb_map_dg_tiles', 7).setScale(2.2), p.y + 22);
    }

    // Animated Wall Torches along North wall & Crypt Pillars
    for (const [tx = 0, ty = 0] of [
      [260, 96], [540, 96], [860, 96], [1200, 96], [1540, 96], [1860, 96], [2140, 96],
      [640, 620], [1760, 620], [640, 1740], [1760, 1740],
      [640, 1180], [1760, 1180],
    ]) {
      if (scene.anims.exists('vb_anim_torch')) {
        const torch = scene.add.sprite(tx, ty, 'vb_anim_torch').setScale(2.2);
        torch.play('vb_anim_torch');
        this.addProp(scene, torch, ty + 10);
      } else {
        this.addProp(scene, scene.add.image(tx, ty, 'vb_dg_torch', 0).setScale(2.2), ty + 10);
      }
    }

    // Treasure Chests, Animated Red Potions, Animated Gold Coins, Barrels, Crates & Pots
    for (const [cx = 0, cy = 0] of [
      [960, 2120], [1040, 2120], [1120, 2120], [1280, 2120], [1360, 2120], [1440, 2120],
      [240, 340], [2160, 340], [1200, 1110],
    ]) {
      if (scene.anims.exists('vb_anim_coin')) {
        const coin = scene.add.sprite(cx, cy, 'vb_anim_coin').setScale(1.8);
        coin.play('vb_anim_coin');
        this.addProp(scene, coin, cy + 10);
      }
    }

    for (const [px = 0, py = 0] of [
      [840, 2120], [1560, 2120], [310, 260], [2090, 260], [310, 2140], [2090, 2140],
    ]) {
      if (scene.anims.exists('vb_anim_potion')) {
        const pot = scene.add.sprite(px, py, 'vb_anim_potion').setScale(1.9);
        pot.play('vb_anim_potion');
        this.addProp(scene, pot, py + 10);
      }
    }

    const lootSpots = [
      { x: 240, y: 260, k: 'vb_dg_chest', f: 0, s: 2.4 },
      { x: 2160, y: 260, k: 'vb_dg_chest', f: 0, s: 2.4 },
      { x: 240, y: 2140, k: 'vb_dg_chest', f: 0, s: 2.4 },
      { x: 2160, y: 2140, k: 'vb_dg_chest', f: 0, s: 2.4 },
      { x: 1200, y: 440, k: 'vb_dg_chest', f: 6, s: 2.4 },
      { x: 320, y: 1120, k: 'vb_map_dg_tiles', f: 23, s: 2.1 },
      { x: 320, y: 1200, k: 'vb_map_dg_tiles', f: 22, s: 2.1 },
      { x: 320, y: 1280, k: 'vb_map_dg_tiles', f: 27, s: 2.1 },
      { x: 2080, y: 1120, k: 'vb_map_dg_tiles', f: 22, s: 2.1 },
      { x: 2080, y: 1200, k: 'vb_map_dg_tiles', f: 23, s: 2.1 },
      { x: 2080, y: 1280, k: 'vb_map_dg_tiles', f: 27, s: 2.1 },
      { x: 900, y: 420, k: 'vb_map_dg_tiles', f: 22, s: 2.0 },
      { x: 1500, y: 420, k: 'vb_map_dg_tiles', f: 23, s: 2.0 },
      { x: 220, y: 2160, k: 'vb_map_dg_tiles', f: 27, s: 2.1 },
      { x: 2180, y: 2160, k: 'vb_map_dg_tiles', f: 27, s: 2.1 },
    ];
    for (const ls of lootSpots) {
      this.addProp(scene, scene.add.image(ls.x, ls.y, ls.k, ls.f).setScale(ls.s), ls.y + 10);
    }
  }

  /**
   * Dedicated Isometric Pipeline for Kenney Sketch Town Expansion.
   * Covers 100% of the 2400x2400 viewport using grass_block_E & flat furrow_E/N roads,
   * with grid-snapped towers, 2x2 roofed buildings, castle walls, wheat fields & pine groves.
   */
  private buildSketchTownIsometric(scene: Phaser.Scene, root: Phaser.GameObjects.Container): void {
    const { tileWidth, tileHeight, scale } = SKETCH_TOWN_ISO_CONFIG;
    const isoW = tileWidth * scale; // 97.44px
    const isoH = tileHeight * scale; // 46.2px
    const originX = BATTLE_WORLD_WIDTH / 2;
    const originY = -1400;
    const gridN = 114; // Center (56, 56) maps exactly to (1200, 1187)

    const isoToScreen = (gx: number, gy: number) => ({
      x: originX + (gx - gy) * (isoW * 0.5),
      y: originY + (gx + gy) * (isoH * 0.5),
    });

    // 1. Full-coverage ground layer (grass_block_E + connected primary & secondary furrow roads)
    const isTownRoad = (gx: number, gy: number) => {
      // Central Town Square (54..57, 54..57)
      if (gx >= 54 && gx <= 57 && gy >= 54 && gy <= 57) return 'E';
      // Primary avenues
      if (gy === 55 || gy === 56) return gx >= 44 && gx <= 68 ? 'E' : null;
      if (gx === 55 || gx === 56) return gy >= 44 && gy <= 68 ? 'N' : null;
      // Secondary district branches
      if (gy === 49 && gx >= 46 && gx <= 55) return 'E'; // To Castle
      if (gx === 62 && gy >= 47 && gy <= 56) return 'N'; // To Residential
      if (gy === 62 && gx >= 46 && gx <= 56) return 'E'; // To Farm
      if (gx === 62 && gy >= 56 && gy <= 64) return 'N'; // To Marketplace
      return null;
    };

    const elevStep = 44; // Vertical pixel height per isometric terrain level (Sample.png style)
    const getElevation = (gx: number, gy: number): number => {
      // Level 2: Castle Hill (NW)
      if (gx >= 44 && gx <= 51 && gy >= 44 && gy <= 50) return 2;
      // Level 1: Residential Terrace (NE)
      if (gx >= 58 && gx <= 66 && gy >= 44 && gy <= 52) return 1;
      // Level 1: Farm & Manor Terrace (SW)
      if (gx >= 45 && gx <= 52 && gy >= 58 && gy <= 67) return 1;
      // Level 1: East Watchtower Ridge
      if (gx >= 62 && gx <= 66 && gy >= 58 && gy <= 65) return 1;
      return 0;
    };

    for (let gy = 0; gy < gridN; gy++) {
      for (let gx = 0; gx < gridN; gx++) {
        const { x: sx, y: sy } = isoToScreen(gx, gy);
        if (sx < -isoW || sx > BATTLE_WORLD_WIDTH + isoW || sy < -isoH || sy > BATTLE_WORLD_HEIGHT + isoH) {
          continue;
        }
        const elev = getElevation(gx, gy);
        for (let lv = 0; lv <= elev; lv++) {
          root.add(scene.add.image(sx, sy - lv * elevStep, 'vb_st_grass_block_E').setScale(scale));
        }

        const topY = sy - elev * elevStep;
        const roadDir = isTownRoad(gx, gy);
        if (roadDir === 'E') {
          root.add(scene.add.image(sx, topY - 14, 'vb_st_furrow_E').setScale(scale));
        } else if (roadDir === 'N') {
          root.add(scene.add.image(sx, topY - 14, 'vb_st_furrow_N').setScale(scale));
        }
      }
    }

    // 2. Grid-snapped districts sorted in painter's order (gx + gy)
    const items: Array<{ gx: number; gy: number; key: string; dy?: number }> = [];

    const addTower = (gx: number, gy: number, color: 'Purple' | 'Brown' | 'Beige' | 'Green') => {
      items.push({ gx, gy, key: `vb_st_castle_tower${color}Base_E`, dy: -28 });
      items.push({ gx, gy, key: `vb_st_castle_tower${color}Top_E`, dy: -76 });
    };

    const add2x2House = (gx: number, gy: number, beige = false) => {
      const body = beige ? 'vb_st_building_stackBeige_E' : 'vb_st_building_stack_E';
      items.push({ gx, gy, key: body, dy: -28 });
      items.push({ gx: gx + 1, gy, key: body, dy: -28 });
      items.push({ gx, gy: gy + 1, key: body, dy: -28 });
      items.push({ gx: gx + 1, gy: gy + 1, key: body, dy: -28 });
      items.push({ gx, gy, key: 'vb_st_roof_gableCornerBrown_N', dy: -76 });
      items.push({ gx: gx + 1, gy, key: 'vb_st_roof_gableCornerBrown_E', dy: -76 });
      items.push({ gx, gy: gy + 1, key: 'vb_st_roof_gableCornerBrown_W', dy: -76 });
      items.push({ gx: gx + 1, gy: gy + 1, key: 'vb_st_roof_gableCornerBrown_S', dy: -76 });
    };

    // Central Town Square Landmark
    items.push({ gx: 55, gy: 55, key: 'vb_st_well_E', dy: -26 });

    // District 1: Castle / Fortified Area (NW)
    addTower(46, 46, 'Purple');
    items.push({ gx: 47, gy: 46, key: 'vb_st_castle_end_E', dy: -28 });
    items.push({ gx: 48, gy: 46, key: 'vb_st_castle_end_E', dy: -28 });
    addTower(49, 46, 'Brown');
    items.push({ gx: 46, gy: 47, key: 'vb_st_castle_end_N', dy: -28 });
    items.push({ gx: 46, gy: 49, key: 'vb_st_castle_endRound_E', dy: -28 });

    // District 2: Residential District (NE)
    add2x2House(59, 46, false);
    add2x2House(63, 47, true);
    add2x2House(59, 50, true);
    for (let fx = 59; fx <= 61; fx++) {
      items.push({ gx: fx, gy: 45, key: 'vb_st_fence_wood_E', dy: -22 });
    }

    // District 3: Farm District (SW)
    add2x2House(47, 59, true);
    for (let wx = 47; wx <= 51; wx++) {
      for (let wy = 63; wy <= 65; wy++) {
        items.push({
          gx: wx,
          gy: wy,
          key: (wx + wy) % 2 === 0 ? 'vb_st_furrow_cropWheat_E' : 'vb_st_furrow_crop_E',
          dy: -16,
        });
      }
    }
    for (let fx = 47; fx <= 51; fx++) {
      items.push({ gx: fx, gy: 66, key: 'vb_st_fence_wood_E', dy: -22 });
    }
    for (let fy = 63; fy <= 65; fy++) {
      items.push({ gx: 46, gy: fy, key: 'vb_st_fence_wood_N', dy: -22 });
    }

    // District 4: Marketplace & Town Hall (SE)
    add2x2House(59, 59, false);
    addTower(64, 63, 'Beige');
    items.push({ gx: 60, gy: 63, key: 'vb_st_well_E', dy: -26 });
    items.push({ gx: 63, gy: 59, key: 'vb_st_castle_endRound_E', dy: -28 });

    // Forest Outskirts (organic pine clusters framing the town)
    const treeCoords: Array<[number, number, boolean]> = [
      [43, 50, true], [44, 52, false], [44, 57, true], [43, 60, false],
      [45, 65, true], [50, 67, false], [53, 67, true], [57, 66, false],
      [66, 65, true], [67, 60, false], [67, 56, true], [66, 52, false],
      [65, 47, true], [60, 43, false], [54, 43, true], [49, 43, false],
      [52, 52, true], [58, 58, false], [53, 60, true], [58, 51, false],
      [42, 54, true], [68, 54, true], [54, 69, true], [56, 41, true],
    ];
    for (const [tx, ty, large] of treeCoords) {
      items.push({
        gx: tx,
        gy: ty,
        key: large ? 'vb_st_tree_pineLarge_E' : 'vb_st_tree_pine_E',
        dy: -28,
      });
    }

    items.sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
    for (const it of items) {
      const { x: sx, y: sy } = isoToScreen(it.gx, it.gy);
      if (sx < -200 || sx > BATTLE_WORLD_WIDTH + 200 || sy < -200 || sy > BATTLE_WORLD_HEIGHT + 200) {
        continue;
      }
      const elevOffset = getElevation(it.gx, it.gy) * elevStep;
      this.addProp(
        scene,
        scene.add.image(sx, sy - elevOffset + (it.dy ?? 0), it.key).setScale(scale),
        sy - elevOffset + (it.dy ?? 0)
      );
    }
  }
}
