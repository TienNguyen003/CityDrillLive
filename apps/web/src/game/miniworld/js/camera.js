export class Camera {
  constructor(worldWidth, worldHeight, viewportWidth, viewportHeight) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;

    this.x = worldWidth / 2;
    this.y = worldHeight / 2;
    this.zoom = 1;
    this.targetX = this.x;
    this.targetY = this.y;
    this.targetZoom = 1;
    this.smoothness = 0.08;
    this.minZoom = 0.6;
    this.maxZoom = 2.0;
    this.mode = 'auto'; // auto | manual | focus | follow
    this.focusLabel = 'Toàn thành phố';
  }

  resize(viewportWidth, viewportHeight) {
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.clampToBounds();
  }

  setWorldSize(width, height) {
    this.worldWidth = width;
    this.worldHeight = height;
    this.clampToBounds();
  }

  clampToBounds() {
    this.targetZoom = clamp(this.targetZoom, this.minZoom, this.maxZoom);
    this.zoom = clamp(this.zoom, this.minZoom, this.maxZoom);
    // The target is clamped against the target zoom and the current position against the
    // current zoom; using only the current zoom would clamp zoom-in focus calls to the old
    // (larger) view bounds and leave the camera stuck away from the requested point.
    const x = this._clampAxis(this.targetX, this.x, this.viewportWidth, this.worldWidth, this.zoom, this.targetZoom);
    this.targetX = x.target;
    this.x = x.current;
    const y = this._clampAxis(this.targetY, this.y, this.viewportHeight, this.worldHeight, this.zoom, this.targetZoom);
    this.targetY = y.target;
    this.y = y.current;
  }

  _clampAxis(targetValue, currentValue, viewport, world, zoom, targetZoom) {
    const halfCurrent = viewport / zoom / 2;
    const halfTarget = viewport / targetZoom / 2;
    const minCurrent = Math.min(halfCurrent, world - halfCurrent);
    const maxCurrent = Math.max(halfCurrent, world - halfCurrent);
    const minTarget = Math.min(halfTarget, world - halfTarget);
    const maxTarget = Math.max(halfTarget, world - halfTarget);
    return {
      target: clamp(targetValue, minTarget, maxTarget),
      current: clamp(currentValue, minCurrent, maxCurrent),
    };
  }

  focusOn(x, y, { zoom = this.targetZoom, mode = 'focus', label = 'Tiêu điểm', immediate = false } = {}) {
    this.targetX = x;
    this.targetY = y;
    this.targetZoom = clamp(zoom, this.minZoom, this.maxZoom);
    if (immediate) this.zoom = this.targetZoom;
    this.mode = mode;
    this.focusLabel = label;
    this.clampToBounds();
    if (immediate) {
      this.x = this.targetX;
      this.y = this.targetY;
    }
  }

  panBy(dx, dy) {
    this.mode = 'manual';
    this.focusLabel = 'Thủ công';
    this.targetX += dx / this.zoom;
    this.targetY += dy / this.zoom;
    this.clampToBounds();
  }

  zoomBy(delta, anchorX = this.viewportWidth / 2, anchorY = this.viewportHeight / 2) {
    // Zoom around anchor point in screen space.
    const before = this.screenToWorld(anchorX, anchorY);
    this.targetZoom = clamp(this.targetZoom * delta, this.minZoom, this.maxZoom);
    this.zoom = this.targetZoom; // apply immediately for responsiveness
    const after = this.screenToWorld(anchorX, anchorY);
    this.targetX += before.x - after.x;
    this.targetY += before.y - after.y;
    this.x = this.targetX;
    this.y = this.targetY;
    this.mode = 'manual';
    this.focusLabel = 'Thủ công';
    this.clampToBounds();
  }

  update() {
    this.clampToBounds();
    const a = this.smoothness;
    this.x += (this.targetX - this.x) * a;
    this.y += (this.targetY - this.y) * a;
    this.zoom += (this.targetZoom - this.zoom) * a;
    // Snap tiny differences to avoid endless micro movement.
    if (Math.abs(this.targetX - this.x) < 0.05) this.x = this.targetX;
    if (Math.abs(this.targetY - this.y) < 0.05) this.y = this.targetY;
    if (Math.abs(this.targetZoom - this.zoom) < 0.001) this.zoom = this.targetZoom;
  }

  applyTransform(ctx) {
    ctx.save();
    ctx.translate(this.viewportWidth / 2, this.viewportHeight / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.x, -this.y);
  }

  restoreTransform(ctx) {
    ctx.restore();
  }

  screenToWorld(screenX, screenY) {
    return {
      x: (screenX - this.viewportWidth / 2) / this.zoom + this.x,
      y: (screenY - this.viewportHeight / 2) / this.zoom + this.y,
    };
  }

  worldToScreen(worldX, worldY) {
    return {
      x: (worldX - this.x) * this.zoom + this.viewportWidth / 2,
      y: (worldY - this.y) * this.zoom + this.viewportHeight / 2,
    };
  }

  getVisibleBounds() {
    const halfW = (this.viewportWidth / this.zoom) / 2;
    const halfH = (this.viewportHeight / this.zoom) / 2;
    return {
      left: this.x - halfW,
      top: this.y - halfH,
      right: this.x + halfW,
      bottom: this.y + halfH,
      width: halfW * 2,
      height: halfH * 2,
    };
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
