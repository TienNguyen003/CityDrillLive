import * as THREE from "three";

/**
 * Lớp canvas 2D trong suốt nằm ngay trên canvas WebGL (nhưng dưới HUD React)
 * để vẽ nhãn tên / thanh máu / chữ nổi. Toàn bộ toạ độ vẽ dùng CSS px của host;
 * buffer được nhân theo DPR (tối đa 2) để chữ sắc nét.
 */
export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

export interface LabelTextOptions {
  font?: string;
  color?: string;
  stroke?: string;
  strokeWidth?: number;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  alpha?: number;
}

export const drawLabelText = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, options: LabelTextOptions = {}): void => {
  ctx.save();
  ctx.font = options.font ?? "700 15px Oswald, 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = options.align ?? "center";
  ctx.textBaseline = options.baseline ?? "middle";
  ctx.globalAlpha *= options.alpha ?? 1;
  ctx.lineJoin = "round";
  if (options.stroke !== "none") {
    ctx.strokeStyle = options.stroke ?? "rgba(0,0,0,0.85)";
    ctx.lineWidth = options.strokeWidth ?? 4;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = options.color ?? "#ffffff";
  ctx.fillText(text, x, y);
  ctx.restore();
};

export const roundedRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void => {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
};

export const clampLabel = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export class LabelLayer {
  readonly canvas: HTMLCanvasElement;

  private parent: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private cssWidth = 1;
  private cssHeight = 1;
  private dpr = 1;
  private disposed = false;
  private readonly projected = new THREE.Vector3();

  constructor(parent: HTMLElement) {
    this.parent = parent;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;";
    // Chèn ngay sau canvas WebGL để nhãn nằm trên 3D nhưng vẫn dưới HUD (z-20).
    const anchor = parent.querySelector("canvas");
    if (anchor && anchor.nextSibling) parent.insertBefore(canvas, anchor.nextSibling);
    else parent.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  }

  get width(): number {
    return this.cssWidth;
  }

  get height(): number {
    return this.cssHeight;
  }

  /** Đồng bộ kích thước theo host, xoá khung cũ và trả về context đã setTransform theo CSS px. */
  begin(): CanvasRenderingContext2D | null {
    if (this.disposed) return null;
    const rect = this.parent.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (w !== this.cssWidth || h !== this.cssHeight || dpr !== this.dpr) {
      this.cssWidth = w;
      this.cssHeight = h;
      this.dpr = dpr;
      this.canvas.width = Math.max(1, Math.round(w * dpr));
      this.canvas.height = Math.max(1, Math.round(h * dpr));
    }
    const ctx = this.ctx;
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);
    return ctx;
  }

  /** Chiếu một điểm world sang toạ độ CSS px của host. Camera cần được updateMatrixWorld trước. */
  project(x: number, y: number, z: number, camera: THREE.Camera): ScreenPoint {
    const v = this.projected.set(x, y, z).project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.cssWidth,
      y: (-v.y * 0.5 + 0.5) * this.cssHeight,
      visible: v.z > -1 && v.z < 1 && v.x > -1.5 && v.x < 1.5 && v.y > -1.5 && v.y < 1.5,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.remove();
    this.parent = document.body;
  }
}
