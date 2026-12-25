export class MedievalKit {
  constructor() {
    this.data = null;
    this.atlases = new Map();
    this.ready = false;
    this.characterFrames = new Map(); // key -> Image
  }

  async load() {
    try {
      const res = await fetch('/assets/MedievalTownKit/medieval_town_kit.json');
      if (!res.ok) throw new Error('json not found');
      this.data = await res.json();

      // load atlases referenced
      const atlasNames = new Set();
      for (const v of Object.values(this.data)) {
        if (v && v.atlas) atlasNames.add(v.atlas);
      }
      await Promise.all([...atlasNames].map(async (name) => {
        const img = await this._loadImage(`/assets/MedievalTownKit/tiles/${name}`);
        if (img) this.atlases.set(name, img);
      }));

      // preload a small set of goblin character frames for idle/walk
      await this._loadGoblinFrames();
      this.ready = this.atlases.size > 0;
      return this.ready;
    } catch (e) {
      console.warn('MedievalKit load failed', e);
      this.ready = false;
      return false;
    }
  }

  async _loadGoblinFrames() {
    const actions = ['idle', 'walk', 'run'];
    const dirs = ['S','N','E','W','SE','SW','NE','NW'];
    const jobs = [];
    for (const action of actions) {
      for (const dir of dirs) {
        for (let i=0;i<8;i++) {
          const frame = String(i).padStart(2,'0');
          const path = `/assets/MedievalTownKit/characters/goblin_brawler/frames/classic/${action}/${dir}/${frame}.png`;
          jobs.push(this._loadFrame(`goblin:${action}:${dir}:${frame}`, path));
        }
      }
    }
    await Promise.all(jobs);
  }

  _loadFrame(key, src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { this.characterFrames.set(key, img); resolve(true); };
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

  getPiece(name) {
    return this.data?.[name] || null;
  }

  drawPiece(ctx, name, dx, dy, dw, dh, opts = {}) {
    const p = this.getPiece(name);
    if (!p) return false;
    const atlas = this.atlases.get(p.atlas);
    if (!atlas) return false;
    const cell = p.cell || 96;
    const cellH = p.cell_h || cell;
    const sx = (p.col || 0) * cell;
    const sy = (p.row || 0) * cellH;
    const sw = p.size?.[0] || cell;
    const sh = p.size?.[1] || cellH;
    const drawW = dw ?? sw;
    const drawH = dh ?? sh;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(atlas, sx, sy, sw, sh, dx, dy, drawW, drawH);
    return true;
  }

  drawFloor(ctx, name, dx, dy, size = 32) {
    // Floors are 96x96 but visually represent a tile. Scale to fit our grid.
    return this.drawPiece(ctx, name, dx, dy, size, size);
  }

  getCharacterFrame(action, dir, frameIndex) {
    const frame = String(frameIndex % 8).padStart(2,'0');
    return this.characterFrames.get(`goblin:${action}:${dir}:${frame}`) || null;
  }

  drawCharacter(ctx, action, dir, frameIndex, dx, dy, dw = 64, dh = 64) {
    const img = this.getCharacterFrame(action, dir, frameIndex);
    if (!img) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }
}

export const medieval = new MedievalKit();
