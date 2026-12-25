export class AssetLoader {
  constructor() {
    this.tiles = new Map(); // index -> Image
    this.ready = false;
    this.sheet = null;
    this.sheetCols = 27;
    this.sheetRows = 18;
    this.tileSize = 16;
  }

  async loadKenneyTiles(count = 132) {
    const promises = [];
    for (let i = 0; i < count; i++) {
      const n = String(i).padStart(4, '0');
      promises.push(this._loadOne(i, `/assets/kenney/Tiles/tile_${n}.png`));
    }
    await Promise.all(promises);
    // also load packed sheet
    this.sheet = await this._loadImage('/assets/kenney/Tilemap/tilemap_packed.png');
    if (this.sheet) {
      this.sheetCols = Math.floor(this.sheet.width / 16); // 27
      this.sheetRows = Math.floor(this.sheet.height / 16); // 18
    }
    this.ready = this.tiles.size > 0 || !!this.sheet;
    return this.ready;
  }

  _loadOne(index, src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { this.tiles.set(index, img); resolve(true); };
      img.onerror = () => resolve(false);
      img.src = src;
    });
  }

  _loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  get(index) { return this.tiles.get(index) || null; }

  // draw by individual tile index
  drawTile(ctx, index, dx, dy, dw = 32, dh = 32) {
    const img = this.get(index);
    if (!img) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  // draw by packed sheet col,row (16x16)
  drawSheet(ctx, col, row, dx, dy, dw = 32, dh = 32) {
    if (!this.sheet) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sheet, col * 16, row * 16, 16, 16, dx, dy, dw, dh);
    return true;
  }

  // draw by index assuming 27 columns in sheet
  drawIndex(ctx, index, dx, dy, dw = 32, dh = 32) {
    // prefer individual tile
    if (this.drawTile(ctx, index, dx, dy, dw, dh)) return true;
    const col = index % this.sheetCols;
    const row = Math.floor(index / this.sheetCols);
    return this.drawSheet(ctx, col, row, dx, dy, dw, dh);
  }
}

export const assets = new AssetLoader();

