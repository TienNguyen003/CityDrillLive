export class TopDownCityKit {
  constructor() {
    this.tiles = null;
    this.charIdle = null;
    this.charWalk = null;
    this.ready = false;
    this.tileSize = 12; // source grid
  }

  async load() {
    const [tiles, idle, walk] = await Promise.all([
      this._img('/assets/topdowncitypack/Sprites/sTiles.png'),
      this._img('/assets/topdowncitypack/Sprites/sCharacterIdle.png'),
      this._img('/assets/topdowncitypack/Sprites/sCharacterWalking.png'),
    ]);
    this.tiles = tiles;
    this.charIdle = idle;
    this.charWalk = walk;
    this.ready = !!tiles;
    return this.ready;
  }

  _img(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  // draw a 12x12 tile from sTiles.png by col,row
  drawTile(ctx, col, row, dx, dy, dw = 32, dh = 32) {
    if (!this.tiles) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.tiles, col * 12, row * 12, 12, 12, dx, dy, dw, dh);
    return true;
  }

  // draw a region (multiple 12x12 cells) from sTiles.png
  drawRegion(ctx, col, row, cols, rows, dx, dy, dw, dh) {
    if (!this.tiles) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.tiles, col * 12, row * 12, cols * 12, rows * 12, dx, dy, dw, dh);
    return true;
  }

  // Characters are 26x26 frames. Idle: 1 col x 2 rows? (26x52) => 2 frames stacked vertically.
  // Walking: 26x156 => 6 frames stacked vertically.
  drawCharacter(ctx, { moving = false, frame = 0, dx = 0, dy = 0, dw = 32, dh = 32 }) {
    const img = moving ? this.charWalk : this.charIdle;
    if (!img) return false;
    const frames = moving ? 6 : 2;
    const f = ((frame % frames) + frames) % frames;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, f * 26, 26, 26, dx, dy, dw, dh);
    return true;
  }
}

export const topdown = new TopDownCityKit();
