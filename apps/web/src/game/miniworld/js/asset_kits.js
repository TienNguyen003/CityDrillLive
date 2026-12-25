// Asset loaders for the three art kits used by the visual overhaul:
//  - cityKit  : assets/cityandcharactor  (city landscape textures + character sprites)
//  - homeKit  : assets/home              (houses, buildings, decoration - named frames)
//  - animKit  : assets/animation/modern-exteriors-lite (modern details / animated props)

async function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadJson(src) {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// cityandcharactor sheet layout (27 x 18 cells of 16px) - verified against the sheet:
//   character columns : 23=left, 24=down(front), 25=up(back), 26=right
//   character rows    : 6 characters x 3 walk frames (rows charIndex*3 .. +2)
//   landscape trees   : cols 16/17, rows 8-10 (green) and rows 11-13 (autumn), each 16x48 (pixel-verified)
const CHAR_COLS = { left: 0, down: 1, up: 2, right: 3 };
const CHAR_BASE_COL = 23;
const CHAR_BASE_ROW = 0;
const CHAR_TILE = 16;

export class CityCharacterKit {
  constructor() {
    this.sheet = null;
    this.tile = 16;
    this.ready = false;
    this.charCount = 6;
    this.dirs = 4;
    this.framesPerWalk = 3;
  }

  async load() {
    this.sheet = await loadImage('/assets/cityandcharactor/Tilemap/tilemap_packed.png');
    this.ready = !!this.sheet;
    return this.ready;
  }

  // Draw a single 16x16 cell from the sheet.
  draw(ctx, col, row, dx, dy, dw = 32, dh = 32) {
    if (!this.sheet) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sheet, col * this.tile, row * this.tile, this.tile, this.tile, dx, dy, dw, dh);
    return true;
  }

  drawCell(ctx, col, row, dx, dy, dw = 32, dh = 32) {
    return this.draw(ctx, col, row, dx, dy, dw, dh);
  }

  // Draw a sub-rectangle of the sheet (in tiles) scaled to (dw, dh).
  drawSub(ctx, col, row, cols, rows, dx, dy, dw, dh) {
    if (!this.sheet) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      this.sheet,
      col * this.tile, row * this.tile, cols * this.tile, rows * this.tile,
      dx, dy, dw, dh,
    );
    return true;
  }

  // Character sprite from the cityandcharactor sheet.
  // charIndex 0..5, dir: 'left'|'down'|'up'|'right', frame: 0..2
  drawChar(ctx, charIndex, dir, frame, dx, dy, dw = 36, dh = 36) {
    if (!this.sheet) return false;
    const ci = ((charIndex % this.charCount) + this.charCount) % this.charCount;
    const colOffset = CHAR_COLS[dir] ?? CHAR_COLS.down;
    const f = ((frame % this.framesPerWalk) + this.framesPerWalk) % this.framesPerWalk;
    const sx = (CHAR_BASE_COL + colOffset) * CHAR_TILE;
    const sy = (CHAR_BASE_ROW + ci * 3 + f) * CHAR_TILE;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sheet, sx, sy, CHAR_TILE, CHAR_TILE, dx, dy, dw, dh);
    return true;
  }

  // Landscape tree from the city kit: 0 green pine, 1 green round, 2 autumn pine, 3 autumn round.
  // Each tree is 16x48 px (1 col x 3 rows) on the packed sheet.
  drawTree(ctx, variant, dx, dy, dw, dh) {
    if (!this.sheet) return false;
    const map = [
      [16, 8], [17, 8], [16, 11], [17, 11],
    ];
    const [col, row] = map[((variant % 4) + 4) % 4];
    return this.drawSub(ctx, col, row, 1, 3, dx, dy, dw, dh);
  }

  // Top-down / 3-4 RPG Urban vehicles from cityandcharactor (never rotated sideways).
  // variant: 'yellow' | 'red' | 'green', dir: 'N' | 'S' | 'E' | 'W'
  drawVehicle(ctx, variant, dir, dx, dy, dw, dh) {
    if (!this.sheet) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (variant === 'green') {
      if (dir === 'S') {
        this.drawSub(ctx, 21, 14, 1, 2, dx, dy, dw, dh);
      } else if (dir === 'N') {
        this.drawSub(ctx, 22, 14, 1, 2, dx, dy, dw, dh);
      } else {
        // Side-view green vehicle (cols 21..22, row 16..17)
        if (dir === 'E') {
          ctx.translate(dx + dw, dy);
          ctx.scale(-1, 1);
          this.drawSub(ctx, 21, 16, 2, 2, 0, 0, dw, dh);
        } else {
          this.drawSub(ctx, 21, 16, 2, 2, dx, dy, dw, dh);
        }
      }
      ctx.restore();
      return true;
    }
    const baseRow = variant === 'red' ? 16 : 14;
    if (dir === 'S') {
      this.drawSub(ctx, 15, baseRow, 2, 2, dx, dy, dw, dh);
    } else if (dir === 'N') {
      this.drawSub(ctx, 18, baseRow, 2, 2, dx, dy, dw, dh);
    } else if (dir === 'E') {
      ctx.translate(dx + dw, dy);
      ctx.scale(-1, 1);
      this.drawSub(ctx, 17, baseRow, 1, 2, 0, 0, dw, dh);
    } else {
      this.drawSub(ctx, 17, baseRow, 1, 2, dx, dy, dw, dh);
    }
    ctx.restore();
    return true;
  }

  // Draw a sprite region with horizontal flip support.
  drawSubFlipped(ctx, col, row, cols, rows, dx, dy, dw, dh, flipX = false) {
    if (!this.sheet) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flipX) {
      ctx.translate(dx + dw, dy);
      ctx.scale(-1, 1);
      this.drawSub(ctx, col, row, cols, rows, 0, 0, dw, dh);
    } else {
      this.drawSub(ctx, col, row, cols, rows, dx, dy, dw, dh);
    }
    ctx.restore();
    return true;
  }
}

export class HomeKit {
  constructor() {
    this.image = null;
    this.frames = {};
    this.ready = false;
  }

  async load() {
    const [img, json] = await Promise.all([
      loadImage('/assets/home/spritesheet.png'),
      loadJson('/assets/home/spritesheet.json'),
    ]);
    this.image = img;
    this.frames = (json && json.frames) || {};
    this.ready = !!(this.image && Object.keys(this.frames).length);
    return this.ready;
  }

  draw(ctx, name, dx, dy, dw = 32, dh = 32) {
    const f = this.frames[name];
    if (!this.image || !f) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.image, f.x, f.y, f.w, f.h, dx, dy, dw, dh);
    return true;
  }

  has(name) {
    return !!this.frames[name];
  }
}

export class AnimationKit {
  constructor() {
    this.image = null;
    this.frames = {};
    this.ready = false;
  }

  async load() {
    const [img, json] = await Promise.all([
      loadImage('/assets/animation/modern-exteriors-lite/modern-exteriors-lite-sheet.png'),
      loadJson('/assets/animation/modern-exteriors-lite/modern-exteriors-lite-atlas.json'),
    ]);
    this.image = img;
    this.frames = (json && json.frames) || {};
    this.ready = !!(this.image && Object.keys(this.frames).length);
    return this.ready;
  }

  draw(ctx, name, dx, dy, dw = 32, dh = 32) {
    const f = this.frames[name];
    if (!this.image || !f) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.image, f.x, f.y, f.w, f.h, dx, dy, dw, dh);
    return true;
  }

  has(name) {
    return !!this.frames[name];
  }
}

export const cityKit = new CityCharacterKit();
export const homeKit = new HomeKit();
export const animKit = new AnimationKit();

export async function loadAllKits() {
  const [c, h, a] = await Promise.all([cityKit.load(), homeKit.load(), animKit.load()]);
  return { city: c, home: h, anim: a };
}
