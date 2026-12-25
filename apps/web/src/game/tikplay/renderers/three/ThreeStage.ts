import * as THREE from "three";

/**
 * Sân khấu WebGL dùng chung cho các game 3D của TikPlay.
 *
 * - Tự tạo `<canvas>` riêng và gắn vào container (không tái sử dụng canvas 2D).
 * - Renderer cấu hình sẵn: sRGB, ACES tone mapping (exposure 1.05), bóng mềm PCFSoft.
 * - Tự theo dõi kích thước container (kể cả khi StageScaler thu phóng bằng CSS transform)
 *   và giới hạn số pixel để giữ 60fps trên màn hình lớn / DPR cao.
 * - `dispose()` giải phóng context (an toàn với React StrictMode) và gỡ canvas khỏi DOM.
 *   Tài nguyên scene do game renderer tự dispose (xem `shared/dispose.ts`).
 */

export type Vec3Tuple = [number, number, number];

export interface ThreeStageOptions {
  container: HTMLElement;
  fov?: number;
  near?: number;
  far?: number;
  /** Vị trí camera mặc định [0, 30, 40]. */
  cameraPosition?: Vec3Tuple;
  /** Điểm camera nhìn tới, mặc định [0, 0, 0]. */
  cameraTarget?: Vec3Tuple;
  /** Giới hạn device pixel ratio (mặc định 2). */
  maxPixelRatio?: number;
  /** Giới hạn tổng số pixel của buffer vẽ (mặc định 3_686_400 ≈ 2560×1440). */
  maxPixels?: number;
  /** Gọi mỗi khi kích thước hiển thị (CSS px) thay đổi. */
  onResize?: (cssWidth: number, cssHeight: number, aspect: number) => void;
}

const DEFAULT_FOV = 42;
const DEFAULT_NEAR = 0.1;
const DEFAULT_FAR = 400;
const DEFAULT_CAMERA_POSITION: Vec3Tuple = [0, 30, 40];
const DEFAULT_CAMERA_TARGET: Vec3Tuple = [0, 0, 0];
const DEFAULT_MAX_PIXEL_RATIO = 2;
const DEFAULT_MAX_PIXELS = 3_686_400;

export class ThreeStage {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private readonly container: HTMLElement;
  private readonly maxPixelRatio: number;
  private readonly maxPixels: number;
  private readonly onResize?: (cssWidth: number, cssHeight: number, aspect: number) => void;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly observedAncestors: Element[] = [];
  private readonly handleWindowResize: () => void;

  private cssWidth = 1;
  private cssHeight = 1;
  private disposed = false;

  constructor(options: ThreeStageOptions) {
    const { container } = options;
    if (!container) throw new Error("ThreeStage: thiếu container");

    this.container = container;
    this.maxPixelRatio = Math.max(1, options.maxPixelRatio ?? DEFAULT_MAX_PIXEL_RATIO);
    this.maxPixels = Math.max(1, options.maxPixels ?? DEFAULT_MAX_PIXELS);
    this.onResize = options.onResize;

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.position = "absolute";
    canvas.style.inset = "0";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.border = "0";
    canvas.style.outline = "none";
    canvas.style.margin = "0";
    canvas.style.padding = "0";
    this.canvas = canvas;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch (error) {
      canvas.remove();
      throw error;
    }
    this.renderer = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1220);

    const [px, py, pz] = options.cameraPosition ?? DEFAULT_CAMERA_POSITION;
    const [tx, ty, tz] = options.cameraTarget ?? DEFAULT_CAMERA_TARGET;
    this.camera = new THREE.PerspectiveCamera(options.fov ?? DEFAULT_FOV, 16 / 9, options.near ?? DEFAULT_NEAR, options.far ?? DEFAULT_FAR);
    this.camera.position.set(px, py, pz);
    this.camera.lookAt(tx, ty, tz);

    container.appendChild(canvas);

    this.handleWindowResize = () => this.resize();
    window.addEventListener("resize", this.handleWindowResize);
    window.visualViewport?.addEventListener("resize", this.handleWindowResize);

    // StageScaler thu phóng bằng CSS transform nên content-box của container không đổi;
    // theo dõi cả các ancestor để bắt được thay đổi kích thước thực tế của khung hiển thị.
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      let node: Element | null = container;
      while (node && node !== document.documentElement) {
        this.resizeObserver.observe(node);
        this.observedAncestors.push(node);
        node = node.parentElement;
      }
    } else {
      this.resizeObserver = null;
    }

    this.resize();
  }

  get width(): number {
    return this.cssWidth;
  }

  get height(): number {
    return this.cssHeight;
  }

  get aspect(): number {
    return this.cssWidth / this.cssHeight;
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  /** Đo lại kích thước theo phần hiển thị thực tế (gọi thủ công nếu cần). */
  resize(): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const cssWidth = Math.max(1, rect.width);
    const cssHeight = Math.max(1, rect.height);

    const dpr = Math.min(this.maxPixelRatio, window.devicePixelRatio || 1);
    let pixelRatio = dpr;
    const pixels = cssWidth * cssHeight * dpr * dpr;
    if (pixels > this.maxPixels) {
      pixelRatio = dpr * Math.sqrt(this.maxPixels / pixels);
    }
    const width = Math.max(1, Math.round(cssWidth * pixelRatio));
    const height = Math.max(1, Math.round(cssHeight * pixelRatio));

    const sizeChanged = width !== this.canvas.width || height !== this.canvas.height;
    const cssChanged = cssWidth !== this.cssWidth || cssHeight !== this.cssHeight;
    if (!sizeChanged && !cssChanged) return;

    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;

    if (sizeChanged) {
      // Buffer vẽ khớp pixel vật lý hiển thị; kích thước CSS do style 100% đảm nhiệm.
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(width, height, false);
    }

    const aspect = cssWidth / cssHeight;
    if (this.camera.aspect !== aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    this.onResize?.(cssWidth, cssHeight, aspect);
  }

  /** Vẽ một khung hình. Ném lỗi nếu renderer hỏng để lớp ngoài fallback 2D. */
  render(): void {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  /** Số draw call của khung hình vừa vẽ (theo dõi badge debug). */
  getDrawCalls(): number {
    return this.renderer.info.render.calls;
  }

  /** Kích thước buffer vẽ thực tế (pixel) - dùng cho particle shader size. */
  getBufferHeight(): number {
    return this.canvas.height;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    window.removeEventListener("resize", this.handleWindowResize);
    window.visualViewport?.removeEventListener("resize", this.handleWindowResize);
    this.resizeObserver?.disconnect();
    this.observedAncestors.length = 0;

    try {
      this.renderer.dispose();
    } catch {
      /* renderer có thể đã mất context */
    }
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* tuỳ trình duyệt / driver */
    }
    this.canvas.remove();
  }
}
