import type { MiniworldSettings, ZoneConfig } from "./types.js";

export type CameraMode = "auto" | "follow" | "focus" | "manual";

export interface CameraSnapshot {
  x: number;
  y: number;
  zoom: number;
  target_x: number;
  target_y: number;
  target_zoom: number;
  mode: string;
  focus_label: string;
  smoothness: number;
  min_zoom: number;
  max_zoom: number;
}

export interface AutoCameraPoint {
  x: number;
  y: number;
  zoom: number;
  label: string;
}

interface CameraState {
  x: number;
  y: number;
  zoom: number;
  targetX: number;
  targetY: number;
  targetZoom: number;
  mode: CameraMode;
  focusLabel: string;
  smoothness: number;
  minZoom: number;
  maxZoom: number;
}

/**
 * Camera director phía server: quyết định điểm nhìn (người chơi mới, sự kiện, tour khu vực)
 * rồi phát cho client; client tự nội suy khi render.
 */
export class CameraEngine {
  public readonly mapWidthPx: number;
  public readonly mapHeightPx: number;
  public state: CameraState;

  private autoPoints: AutoCameraPoint[] = [];
  private autoIndex = 0;
  private autoTimer = 0;
  private readonly autoInterval = 8;

  constructor(mapWidthPx: number, mapHeightPx: number, settings?: MiniworldSettings) {
    const cfg = settings?.camera;
    this.mapWidthPx = mapWidthPx;
    this.mapHeightPx = mapHeightPx;
    this.state = {
      x: mapWidthPx / 2,
      y: mapHeightPx / 2,
      zoom: cfg?.zoom ?? 1,
      targetX: mapWidthPx / 2,
      targetY: mapHeightPx / 2,
      targetZoom: cfg?.zoom ?? 1,
      mode: (cfg?.mode as CameraMode | undefined) ?? "auto",
      focusLabel: "Toàn thành phố",
      smoothness: cfg?.smoothness ?? 0.08,
      minZoom: cfg?.minZoom ?? 0.6,
      maxZoom: cfg?.maxZoom ?? 2,
    };
  }

  public setAutoPoints(points: AutoCameraPoint[]): void {
    this.autoPoints = points;
    this.autoIndex = 0;
    this.autoTimer = 0;
    const first = points[0];
    if (first) this.focus(first.x, first.y, first.zoom, first.label);
  }

  public clampTarget(x: number, y: number): [number, number] {
    return [Math.max(0, Math.min(this.mapWidthPx, x)), Math.max(0, Math.min(this.mapHeightPx, y))];
  }

  public focus(x: number, y: number, zoom?: number | null, label = "Tiêu điểm"): CameraSnapshot {
    const [tx, ty] = this.clampTarget(x, y);
    this.state.targetX = tx;
    this.state.targetY = ty;
    if (zoom !== undefined && zoom !== null) {
      this.state.targetZoom = Math.max(this.state.minZoom, Math.min(this.state.maxZoom, zoom));
    }
    this.state.mode = "focus";
    this.state.focusLabel = label;
    return this.snapshot();
  }

  public panToZone(zone: ZoneConfig, tileSize: number, zoom = 1): CameraSnapshot {
    const cx = (zone.x + zone.width / 2) * tileSize;
    const cy = (zone.y + zone.height / 2) * tileSize;
    return this.focus(cx, cy, zoom, zone.name || zone.key || "Khu vực");
  }

  public follow(x: number, y: number, label = "Theo dõi"): CameraSnapshot {
    const [tx, ty] = this.clampTarget(x, y);
    this.state.targetX = tx;
    this.state.targetY = ty;
    this.state.mode = "follow";
    this.state.focusLabel = label;
    return this.snapshot();
  }

  public setManual(): CameraSnapshot {
    this.state.mode = "manual";
    this.state.focusLabel = "Thủ công";
    return this.snapshot();
  }

  public resumeAuto(): CameraSnapshot {
    this.state.mode = "auto";
    const point = this.autoPoints[this.autoIndex % Math.max(1, this.autoPoints.length)];
    if (point) {
      this.focus(point.x, point.y, point.zoom, point.label);
      this.state.mode = "auto";
    } else {
      this.state.focusLabel = "Tự động";
    }
    return this.snapshot();
  }

  /** Tiến camera director thêm dt giây. */
  public tick(dt: number): CameraSnapshot {
    if (this.state.mode === "auto" && this.autoPoints.length > 0) {
      this.autoTimer += dt;
      if (this.autoTimer >= this.autoInterval) {
        this.autoTimer = 0;
        this.autoIndex = (this.autoIndex + 1) % this.autoPoints.length;
        const point = this.autoPoints[this.autoIndex]!;
        const [tx, ty] = this.clampTarget(point.x, point.y);
        this.state.targetX = tx;
        this.state.targetY = ty;
        this.state.targetZoom = Math.max(this.state.minZoom, Math.min(this.state.maxZoom, point.zoom));
        this.state.focusLabel = point.label;
      }
    }

    // Nội suy mượt để trạng thái server báo về bám theo target.
    const a = Math.min(1, Math.max(0.01, this.state.smoothness));
    this.state.x += (this.state.targetX - this.state.x) * a;
    this.state.y += (this.state.targetY - this.state.y) * a;
    this.state.zoom += (this.state.targetZoom - this.state.zoom) * a;
    return this.snapshot();
  }

  public snapshot(): CameraSnapshot {
    return {
      x: this.state.x,
      y: this.state.y,
      zoom: this.state.zoom,
      target_x: this.state.targetX,
      target_y: this.state.targetY,
      target_zoom: this.state.targetZoom,
      mode: this.state.mode,
      focus_label: this.state.focusLabel,
      smoothness: this.state.smoothness,
      min_zoom: this.state.minZoom,
      max_zoom: this.state.maxZoom,
    };
  }

  /** Khôi phục trạng thái camera từ snapshot đã lưu. */
  public restore(snapshot: Partial<CameraSnapshot>): void {
    if (typeof snapshot.x === "number") this.state.x = snapshot.x;
    if (typeof snapshot.y === "number") this.state.y = snapshot.y;
    if (typeof snapshot.target_x === "number") this.state.targetX = snapshot.target_x;
    if (typeof snapshot.target_y === "number") this.state.targetY = snapshot.target_y;
    if (typeof snapshot.zoom === "number") this.state.zoom = snapshot.zoom;
    if (typeof snapshot.target_zoom === "number") this.state.targetZoom = snapshot.target_zoom;
    if (typeof snapshot.mode === "string") this.state.mode = snapshot.mode as CameraMode;
    if (typeof snapshot.focus_label === "string") this.state.focusLabel = snapshot.focus_label;
  }
}
