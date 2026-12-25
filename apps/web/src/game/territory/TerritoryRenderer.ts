import type {
  TerritoryBallKind,
  TerritoryConfig,
  TerritoryEdition,
  TerritoryFrame,
  TerritoryFx,
  TerritoryInit,
  TerritoryLabel,
  TerritoryTeamRuntime,
} from "@vlg/shared";

interface BallVisual {
  prevX: number;
  prevY: number;
  nextX: number;
  nextY: number;
  radius: number;
  team: number;
  kind: TerritoryBallKind;
  /** Lần đầu thấy bóng (performance.now) - dùng cho nhãn viewer 2 giây đầu. */
  firstSeen: number;
}

interface ActiveFx extends TerritoryFx {
  at: number;
}

interface ActiveLabel extends TerritoryLabel {
  at: number;
}

interface BallName {
  name: string;
  avatar: string | null;
}

const KIND_ORDER: TerritoryBallKind[] = ["small", "medium", "large"];
const KIND_BY_INDEX = (index: number): TerritoryBallKind => KIND_ORDER[index] ?? "small";
const FX_MS = 850;
const LABEL_MS = 1800;

const decodeBase64 = (value: string): Uint8Array => {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
};

const hexToRgb = (hex: string): [number, number, number] => {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [148, 163, 184];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const brighten = (rgb: [number, number, number], amount = 0.35): [number, number, number] => [
  Math.min(255, Math.round(rgb[0] + (255 - rgb[0]) * amount)),
  Math.min(255, Math.round(rgb[1] + (255 - rgb[1]) * amount)),
  Math.min(255, Math.round(rgb[2] + (255 - rgb[2]) * amount)),
];

const rgba = (rgb: [number, number, number], alpha: number): string =>
  `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("") || "?";

const roundedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

/**
 * Renderer Territory War.
 * - Lưới ô vẽ ở độ phân giải gốc (192×108) rồi phóng mượt lên canvas lớn.
 * - Chỉ cập nhật ô đổi chủ; viền lãnh thổ duy trì tăng dần theo tập cạnh biên.
 * - Bóng dùng texture dựng sẵn (cờ/mã + viền) - mỗi frame chỉ drawImage.
 */
export class TerritoryRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly width: number;
  private readonly height: number;
  private readonly scale: number;

  private readonly owners: Uint8Array;
  private readonly mask: Uint8Array;

  private readonly teamRgb: Array<[number, number, number]>;
  private readonly teamBright: Array<[number, number, number]>;
  private readonly teamCodes: string[];
  private readonly teamFlags: Array<string | null>;
  private readonly edition: TerritoryEdition;
  private readonly config: TerritoryConfig;

  private readonly gridCanvas: HTMLCanvasElement;
  private readonly gridCtx: CanvasRenderingContext2D;
  private readonly imageData: ImageData;

  private readonly trailCanvas: HTMLCanvasElement;
  private readonly trailCtx: CanvasRenderingContext2D;
  private readonly bgCanvas: HTMLCanvasElement;
  private readonly flashCanvas: HTMLCanvasElement;
  private readonly flashCtx: CanvasRenderingContext2D;
  private readonly lastPathBuild: number[];

  private readonly edgeTeam = new Map<number, number>();
  private readonly edgesByTeam: Array<Set<number>>;
  private readonly paths: Array<Path2D | null>;
  private readonly pathDirty: boolean[];

  private readonly balls = new Map<number, BallVisual>();
  private readonly ballNames = new Map<number, BallName>();
  private readonly fx: ActiveFx[] = [];
  private readonly labels: ActiveLabel[] = [];

  private readonly textures = new Map<string, HTMLCanvasElement>();
  private readonly flagImages = new Map<string, HTMLImageElement>();
  private readonly avatarImages = new Map<string, HTMLImageElement>();
  private flagVersion = 0;
  private textureVersion = -1;

  private lastSeq: number;
  private lastFrameAt = 0;
  private raf = 0;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    init: TerritoryInit,
    teams: TerritoryTeamRuntime[],
    config: TerritoryConfig,
    edition: TerritoryEdition,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D không khả dụng");
    this.ctx = ctx;
    this.width = init.width;
    this.height = init.height;
    this.scale = canvas.width / this.width;
    this.owners = decodeBase64(init.owners);
    this.mask = decodeBase64(init.mask);
    this.config = config;
    this.edition = edition;
    this.teamRgb = teams.map((t) => hexToRgb(t.color));
    this.teamBright = this.teamRgb.map((c) => brighten(c));
    this.teamCodes = teams.map((t) => t.code);
    this.teamFlags = teams.map((t) => t.flagUrl ?? null);
    this.lastSeq = init.seq;

    this.gridCanvas = document.createElement("canvas");
    this.gridCanvas.width = this.width;
    this.gridCanvas.height = this.height;
    const gridCtx = this.gridCanvas.getContext("2d");
    if (!gridCtx) throw new Error("Canvas 2D không khả dụng");
    this.gridCtx = gridCtx;
    this.imageData = gridCtx.createImageData(this.width, this.height);

    this.trailCanvas = document.createElement("canvas");
    this.trailCanvas.width = this.width;
    this.trailCanvas.height = this.height;
    const trailCtx = this.trailCanvas.getContext("2d");
    if (!trailCtx) throw new Error("Canvas 2D không khả dụng");
    this.trailCtx = trailCtx;

    this.bgCanvas = document.createElement("canvas");
    this.bgCanvas.width = canvas.width;
    this.bgCanvas.height = canvas.height;
    this.buildBackground();

    this.flashCanvas = document.createElement("canvas");
    this.flashCanvas.width = this.width;
    this.flashCanvas.height = this.height;
    const flashCtx = this.flashCanvas.getContext("2d");
    if (!flashCtx) throw new Error("Canvas 2D không khả dụng");
    this.flashCtx = flashCtx;

    this.edgesByTeam = teams.map(() => new Set<number>());
    this.paths = teams.map(() => null);
    this.pathDirty = teams.map(() => false);
    this.lastPathBuild = teams.map(() => 0);

    this.buildGrid();
    this.buildAllEdges();
    this.loop();
  }

  // -------------------------------------------------------------------------
  // Dữ liệu vào
  // -------------------------------------------------------------------------

  onFrame(frame: TerritoryFrame): void {
    if (this.destroyed || frame.seq <= this.lastSeq) return;
    this.lastSeq = frame.seq;
    const now = performance.now();

    const seen = new Set<number>();
    for (const [id, team, x, y, radius, kindIndex] of frame.balls) {
      seen.add(id);
      const existing = this.balls.get(id);
      if (existing) {
        existing.prevX = existing.nextX;
        existing.prevY = existing.nextY;
        existing.nextX = x;
        existing.nextY = y;
        existing.radius = radius;
        existing.team = team;
        existing.kind = KIND_BY_INDEX(kindIndex);
      } else {
        this.balls.set(id, {
          prevX: x,
          prevY: y,
          nextX: x,
          nextY: y,
          radius,
          team,
          kind: KIND_BY_INDEX(kindIndex),
          firstSeen: now,
        });
      }
    }
    for (const id of this.balls.keys()) {
      if (!seen.has(id)) {
        this.balls.delete(id);
        this.ballNames.delete(id);
      }
    }

    for (const [id, name, avatar] of frame.ballLabels) {
      this.ballNames.set(id, { name, avatar });
    }

    if (frame.fx.some((f) => f.kind === "clear")) {
      this.owners.fill(255);
      this.edgeTeam.clear();
      for (const set of this.edgesByTeam) set.clear();
      for (let i = 0; i < this.paths.length; i++) this.paths[i] = null;
      this.trailCtx.clearRect(0, 0, this.width, this.height);
      this.flashCtx.clearRect(0, 0, this.width, this.height);
      this.buildGrid();
    }

    let changed = false;
    for (const [team, cells] of frame.paint) {
      for (const index of cells) {
        if (index < 0 || index >= this.owners.length) continue;
        this.owners[index] = team;
        this.touchCell(index);
        changed = true;
      }
    }
    if (changed) {
      this.paintChangedCells(frame);
      this.paintCaptureFlash(frame);
    }

    for (const effect of frame.fx) this.fx.push({ ...effect, at: now });
    for (const label of frame.labels) this.labels.push({ ...label, at: now });
    if (this.labels.length > 40) this.labels.splice(0, this.labels.length - 40);

    this.updateTrail();
    this.lastFrameAt = now;
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
  }

  // -------------------------------------------------------------------------
  // Lưới lãnh thổ
  // -------------------------------------------------------------------------

  private buildGrid(): void {
    const data = this.imageData.data;
    for (let i = 0; i < this.width * this.height; i++) {
      const o = i * 4;
      const owner = this.owners[i]!;
      if (!this.mask[i]) {
        data[o] = 8;
        data[o + 1] = 9;
        data[o + 2] = 13;
        data[o + 3] = 255;
        continue;
      }
      if (owner === 255) {
        data[o + 3] = 0;
        continue;
      }
      const rgb = this.teamRgb[owner] ?? [148, 163, 184];
      const shade = this.shadeAt(i);
      data[o] = Math.round(rgb[0] * shade);
      data[o + 1] = Math.round(rgb[1] * shade);
      data[o + 2] = Math.round(rgb[2] * shade);
      data[o + 3] = 255;
    }
    this.gridCtx.putImageData(this.imageData, 0, 0);
  }

  /** Chớp sáng ngắn tại các ô vừa đổi chủ - phản hồi chiếm lãnh thổ. */
  private paintCaptureFlash(frame: TerritoryFrame): void {
    for (const [team, cells] of frame.paint) {
      if (cells.length === 0) continue;
      const bright = this.teamBright[team] ?? [244, 236, 216];
      this.flashCtx.globalAlpha = 0.8;
      this.flashCtx.fillStyle = rgba(bright, 1);
      this.flashCtx.beginPath();
      for (const index of cells) {
        const x = index % this.width;
        const y = (index - x) / this.width;
        this.flashCtx.rect(x, y, 1, 1);
      }
      this.flashCtx.fill();
      this.flashCtx.globalAlpha = 1;
    }
  }

  /** Gradient dọc rất nhẹ + nhiễu nhỏ để lãnh thổ có chiều sâu. */
  private shadeAt(index: number): number {
    const x = index % this.width;
    const y = Math.floor(index / this.width);
    const noise = (((x * 73856093) ^ (y * 19349663)) & 7) / 7 - 0.5;
    return (0.9 + 0.1 * (1 - y / this.height)) * (1 + noise * 0.035);
  }

  /** Chỉ cập nhật các ô vừa đổi chủ trong frame này - không quét lại toàn sân. */
  private paintChangedCells(frame: TerritoryFrame): void {
    const data = this.imageData.data;
    for (const [team, cells] of frame.paint) {
      const rgb = this.teamRgb[team] ?? [148, 163, 184];
      for (const index of cells) {
        const o = index * 4;
        const shade = this.shadeAt(index);
        data[o] = Math.round(rgb[0] * shade);
        data[o + 1] = Math.round(rgb[1] * shade);
        data[o + 2] = Math.round(rgb[2] * shade);
        data[o + 3] = 255;
      }
    }
    this.gridCtx.putImageData(this.imageData, 0, 0);
  }

  // -------------------------------------------------------------------------
  // Viền lãnh thổ (tập cạnh biên cập nhật tăng dần)
  // -------------------------------------------------------------------------

  private ownerAt(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return -2;
    const idx = y * this.width + x;
    if (!this.mask[idx]) return -2;
    const owner = this.owners[idx]!;
    return owner === 255 ? -1 : owner;
  }

  private buildAllEdges(): void {
    for (let y = 0; y <= this.height; y++) {
      for (let x = 0; x < this.width; x++) this.updateEdge(x, y, 0, null);
    }
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x <= this.width; x++) this.updateEdge(x, y, 1, null);
    }
    for (let i = 0; i < this.paths.length; i++) this.pathDirty[i] = true;
  }

  private touchCell(index: number): void {
    const x = index % this.width;
    const y = (index - x) / this.width;
    this.updateEdge(x, y, 0, this.owners[index]!);
    this.updateEdge(x, y, 1, this.owners[index]!);
    this.updateEdge(x, y + 1, 0, this.owners[index]!);
    this.updateEdge(x + 1, y, 1, this.owners[index]!);
  }

  private updateEdge(x: number, y: number, dir: 0 | 1, changedTeam: number | null): void {
    if (x < 0 || y < 0 || x > this.width || y > this.height) return;
    if (dir === 0 && (y > this.height || x >= this.width)) return;
    if (dir === 1 && (x > this.width || y >= this.height)) return;
    const a = dir === 0 ? this.ownerAt(x, y - 1) : this.ownerAt(x - 1, y);
    const b = dir === 0 ? this.ownerAt(x, y) : this.ownerAt(x, y);
    let next = -1;
    if (a !== b) {
      if (a >= 0 && b >= 0) next = changedTeam !== null && changedTeam >= 0 ? changedTeam : a;
      else if (a >= 0) next = a;
      else if (b >= 0) next = b;
    }
    const id = (y * (this.width + 1) + x) * 2 + dir;
    const prev = this.edgeTeam.get(id);
    if (prev === next) return;
    if (prev !== undefined && prev >= 0) {
      this.edgesByTeam[prev]?.delete(id);
      this.pathDirty[prev] = true;
    }
    if (next >= 0) {
      this.edgesByTeam[next]?.add(id);
      this.edgeTeam.set(id, next);
      this.pathDirty[next] = true;
    } else {
      this.edgeTeam.delete(id);
    }
  }

  /**
   * Ghép các cạnh biên thành chuỗi, làm mượt Chaikin 2 lần rồi mới vẽ.
   * Toạ độ ô vuông thô trở thành đường biên hữu cơ, không răng cưa.
   * Giới hạn tần suất dựng lại để không tốn CPU mỗi frame.
   */
  private rebuildPath(team: number, now: number): void {
    if (now - (this.lastPathBuild[team] ?? 0) < 220) return;
    this.lastPathBuild[team] = now;
    this.pathDirty[team] = false;
    const set = this.edgesByTeam[team]!;
    if (set.size === 0) {
      this.paths[team] = null;
      return;
    }
    const stride = this.width + 1;
    const segs: Array<[number, number]> = [];
    const adjacency = new Map<number, number[]>();
    for (const id of set) {
      const dir = id & 1;
      const rest = id >> 1;
      const x = rest % stride;
      const y = (rest - x) / stride;
      const a = y * stride + x;
      const b = dir === 0 ? a + 1 : a + stride;
      const index = segs.length;
      segs.push([a, b]);
      const listA = adjacency.get(a);
      if (listA) listA.push(index);
      else adjacency.set(a, [index]);
      const listB = adjacency.get(b);
      if (listB) listB.push(index);
      else adjacency.set(b, [index]);
    }
    const used = new Uint8Array(segs.length);
    const path = new Path2D();
    const pointOf = (key: number): [number, number] => [key % stride, Math.floor(key / stride)];

    for (let s = 0; s < segs.length; s++) {
      if (used[s]) continue;
      used[s] = 1;
      const [a0, b0] = segs[s]!;
      const chain: number[] = [a0, b0];
      let tail = b0;
      for (;;) {
        const list = adjacency.get(tail);
        if (!list) break;
        let next = -1;
        for (const idx of list) {
          if (!used[idx]) {
            next = idx;
            break;
          }
        }
        if (next < 0) break;
        used[next] = 1;
        const [na, nb] = segs[next]!;
        tail = na === tail ? nb : na;
        chain.push(tail);
      }
      let head = chain[0]!;
      for (;;) {
        const list = adjacency.get(head);
        if (!list) break;
        let next = -1;
        for (const idx of list) {
          if (!used[idx]) {
            next = idx;
            break;
          }
        }
        if (next < 0) break;
        used[next] = 1;
        const [na, nb] = segs[next]!;
        head = na === head ? nb : na;
        chain.unshift(head);
      }
      if (chain.length < 3) continue;
      const closed = chain[0] === chain[chain.length - 1];
      let points: Array<[number, number]> = chain.map(pointOf);
      if (closed) points.pop();
      for (let iter = 0; iter < 2 && points.length >= 3; iter++) {
        const next: Array<[number, number]> = [];
        const n = points.length;
        if (!closed) next.push(points[0]!);
        const count = closed ? n : n - 1;
        for (let i = 0; i < count; i++) {
          const p0 = points[i]!;
          const p1 = points[(i + 1) % n]!;
          next.push([p0[0] * 0.75 + p1[0] * 0.25, p0[1] * 0.75 + p1[1] * 0.25]);
          next.push([p0[0] * 0.25 + p1[0] * 0.75, p0[1] * 0.25 + p1[1] * 0.75]);
        }
        if (!closed) next.push(points[n - 1]!);
        points = next;
      }
      if (points.length < 2) continue;
      path.moveTo(points[0]![0], points[0]![1]);
      for (let i = 1; i < points.length; i++) path.lineTo(points[i]![0], points[i]![1]);
      if (closed) path.closePath();
    }
    this.paths[team] = path;
  }

  // -------------------------------------------------------------------------
  // Vệt bóng mờ dần
  // -------------------------------------------------------------------------

  /** Vệt bóng mờ dần: mỗi frame phủ mờ lớp cũ rồi nối đoạn đường mới. */
  private updateTrail(): void {
    const ctx = this.trailCtx;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.11)";
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = "source-over";
    ctx.lineCap = "round";
    ctx.lineWidth = 1.15;
    for (let team = 0; team < this.teamRgb.length; team++) {
      const rgb = this.teamRgb[team]!;
      ctx.strokeStyle = rgba(rgb, 0.5);
      ctx.beginPath();
      let any = false;
      for (const ball of this.balls.values()) {
        if (ball.team !== team) continue;
        ctx.moveTo(ball.prevX, ball.prevY);
        ctx.lineTo(ball.nextX, ball.nextY);
        any = true;
      }
      if (any) ctx.stroke();
    }
  }

  // -------------------------------------------------------------------------
  // Vẽ
  // -------------------------------------------------------------------------

  private loop = (): void => {
    if (this.destroyed) return;
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  private draw(): void {
    const { ctx, canvas } = this;
    const now = performance.now();
    const alpha = Math.min(1, Math.max(0, (now - this.lastFrameAt) / 50));
    const scale = this.scale;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Nền than tối + lưới mờ
    this.drawBackground();

    // Lãnh thổ đã tô
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.gridCanvas, 0, 0, canvas.width, canvas.height);

    // Viền lãnh thổ mảnh, màu đội sáng hơn
    ctx.save();
    ctx.scale(scale, scale);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let team = 0; team < this.paths.length; team++) {
      if (this.pathDirty[team]) this.rebuildPath(team, now);
      const path = this.paths[team];
      if (!path) continue;
      const bright = this.teamBright[team] ?? [244, 236, 216];
      ctx.strokeStyle = rgba(bright, 0.1);
      ctx.lineWidth = 1.15;
      ctx.stroke(path);
      ctx.strokeStyle = rgba(bright, 0.32);
      ctx.lineWidth = 0.5;
      ctx.stroke(path);
      ctx.strokeStyle = rgba(bright, 0.95);
      ctx.lineWidth = 0.16;
      ctx.stroke(path);
    }
    ctx.restore();

    // Chớp sáng ô vừa đổi chủ (mờ dần theo thời gian)
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.6;
    ctx.drawImage(this.flashCanvas, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    this.flashCtx.globalCompositeOperation = "destination-out";
    this.flashCtx.fillStyle = "rgba(0, 0, 0, 0.075)";
    this.flashCtx.fillRect(0, 0, this.width, this.height);
    this.flashCtx.globalCompositeOperation = "source-over";

    // Vệt bóng mờ dần
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.55;
    ctx.drawImage(this.trailCanvas, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // Bóng
    for (const ball of this.balls.values()) {
      const x = lerp(ball.prevX, ball.nextX, alpha) * scale;
      const y = lerp(ball.prevY, ball.nextY, alpha) * scale;
      this.drawBall(ball, x, y);
    }

    // Nhãn viewer dưới bóng (tối đa N)
    this.drawViewerLabels(now, alpha);

    // Hiệu ứng nổ/sét/xoá
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const effect = this.fx[i]!;
      const age = (now - effect.at) / FX_MS;
      if (age >= 1) {
        this.fx.splice(i, 1);
        continue;
      }
      this.drawFx(effect, age);
    }

    // Nhãn tên bay lên tại điểm tác động (bom/sét/...)
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const label = this.labels[i]!;
      const age = (now - label.at) / LABEL_MS;
      if (age >= 1) {
        this.labels.splice(i, 1);
        continue;
      }
      this.drawFloatingLabel(label, age);
    }
  }

  /** Nền than tối + lưới mờ, vẽ một lần rồi tái sử dụng mỗi frame. */
  private buildBackground(): void {
    const ctx = this.bgCanvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = this.bgCanvas;
    ctx.fillStyle = "#12141a";
    ctx.fillRect(0, 0, width, height);
    const step = Math.max(4, Math.round(this.scale));
    ctx.strokeStyle = "rgba(255, 255, 255, 0.032)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = 0; y <= height; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();
  }

  private drawBackground(): void {
    this.ctx.drawImage(this.bgCanvas, 0, 0);
  }

  // ---- bóng ----

  private ballRadiusPx(kind: TerritoryBallKind): number {
    return this.config.ballKinds[kind].radius * this.scale;
  }

  private minLabelKind(): number {
    return KIND_ORDER.indexOf(this.config.minBallSizeForLabel);
  }

  private drawBall(ball: BallVisual, x: number, y: number): void {
    const kindIndex = KIND_ORDER.indexOf(ball.kind);
    if (kindIndex < this.minLabelKind() || ball.kind === "small") {
      // Chấm màu đội + viền - không cờ/chữ vì quá nhỏ.
      const r = Math.max(2, this.ballRadiusPx(ball.kind));
      const rgb = this.teamRgb[ball.team] ?? [148, 163, 184];
      this.ctx.beginPath();
      this.ctx.arc(x, y, r, 0, Math.PI * 2);
      this.ctx.fillStyle = rgba(rgb, 0.95);
      this.ctx.fill();
      this.ctx.lineWidth = Math.max(1, r * 0.3);
      this.ctx.strokeStyle = rgba(brighten(rgb, 0.45), 0.95);
      this.ctx.stroke();
      return;
    }
    const texture = this.getTexture(ball.team, ball.kind);
    if (!texture) return;
    const natural = this.config.ballKinds[ball.kind].radius;
    const factor = natural > 0 ? Math.max(0.6, Math.min(2, ball.radius / natural)) : 1;
    const w = texture.width * factor;
    const h = texture.height * factor;
    this.ctx.drawImage(texture, x - w / 2, y - h / 2, w, h);
  }

  private getTexture(team: number, kind: TerritoryBallKind): HTMLCanvasElement | null {
    if (this.textureVersion !== this.flagVersion) {
      this.textures.clear();
      this.textureVersion = this.flagVersion;
    }
    const key = `${team}:${kind}`;
    const cached = this.textures.get(key);
    if (cached) return cached;
    const texture = this.buildTexture(team, kind);
    this.textures.set(key, texture);
    return texture;
  }

  private buildTexture(team: number, kind: TerritoryBallKind): HTMLCanvasElement {
    const radius = Math.max(6, this.ballRadiusPx(kind));
    const pad = Math.max(3, radius * 0.28);
    const size = Math.ceil(radius * 2 + pad * 2);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const cx = size / 2;
    const cy = size / 2;
    const rgb = this.teamRgb[team] ?? [148, 163, 184];
    const bright = this.teamBright[team] ?? [244, 236, 216];

    // Quầng mảnh
    ctx.beginPath();
    ctx.arc(cx, cy, radius + pad * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = rgba(bright, 0.14);
    ctx.fill();

    // Nền tròn màu đội
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = rgba(rgb, 1);
    ctx.fill();

    const showFlag =
      this.config.ballLabelMode === "flag" ||
      (this.config.ballLabelMode === "auto" && this.edition === "countries");
    const inner = radius * 0.82;
    if (showFlag) {
      const flag = this.flagFor(this.teamFlags[team]);
      if (flag) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, inner, 0, Math.PI * 2);
        ctx.clip();
        const ratio = flag.naturalWidth / Math.max(1, flag.naturalHeight);
        let dw = inner * 2;
        let dh = dw / ratio;
        if (dh < inner * 2) {
          dh = inner * 2;
          dw = dh * ratio;
        }
        ctx.drawImage(flag, cx - dw / 2, cy - dh / 2, dw, dh);
        ctx.restore();
      } else {
        this.drawCode(ctx, cx, cy, radius, this.teamCodes[team] ?? "?", rgb);
      }
    } else {
      this.drawCode(ctx, cx, cy, radius, this.teamCodes[team] ?? "?", rgb);
    }

    // Viền đội dày 2-3px
    ctx.beginPath();
    ctx.arc(cx, cy, radius - Math.max(1, radius * 0.07), 0, Math.PI * 2);
    ctx.strokeStyle = rgba(bright, 1);
    ctx.lineWidth = Math.max(2, radius * 0.16);
    ctx.stroke();

    return canvas;
  }

  private drawCode(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    code: string,
    backgroundRgb: [number, number, number],
  ): void {
    const luminance = 0.299 * backgroundRgb[0] + 0.587 * backgroundRgb[1] + 0.114 * backgroundRgb[2];
    const fill = luminance > 150 ? "#0b0d12" : "#ffffff";
    let fontSize = radius * 0.95;
    const maxWidth = radius * 1.5;
    do {
      ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
      if (ctx.measureText(code).width <= maxWidth) break;
      fontSize *= 0.9;
    } while (fontSize > 4);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(1, radius * 0.1);
    ctx.strokeStyle = luminance > 150 ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.45)";
    ctx.strokeText(code, cx, cy);
    ctx.fillStyle = fill;
    ctx.fillText(code, cx, cy);
  }

  private flagFor(url?: string | null): HTMLImageElement | null {
    if (!url) return null;
    let image = this.flagImages.get(url);
    if (!image) {
      image = new Image();
      image.onload = () => {
        this.flagVersion++;
      };
      image.src = url;
      this.flagImages.set(url, image);
    }
    return image.complete && image.naturalWidth > 0 ? image : null;
  }

  private avatarFor(url?: string | null): HTMLImageElement | null {
    if (!url) return null;
    let image = this.avatarImages.get(url);
    if (!image) {
      image = new Image();
      image.src = url;
      this.avatarImages.set(url, image);
    }
    return image.complete && image.naturalWidth > 0 ? image : null;
  }

  // ---- nhãn viewer dưới bóng ----

  private drawViewerLabels(now: number, alpha: number): void {
    const showMs = this.config.showViewerLabelSeconds * 1000;
    const max = Math.max(0, this.config.maxViewerLabels);
    if (max === 0) return;
    const candidates: Array<{ ball: BallVisual; name: string; avatar: string | null; priority: number }> = [];
    for (const [id, ball] of this.balls) {
      const info = this.ballNames.get(id);
      if (!info) continue;
      const age = now - ball.firstSeen;
      const isLarge = ball.kind === "large";
      if (!isLarge && age > showMs) continue;
      const kindPriority = ball.kind === "large" ? 2 : ball.kind === "medium" ? 1 : 0;
      candidates.push({ ball, name: info.name, avatar: info.avatar, priority: kindPriority * 10_000 - age });
    }
    if (candidates.length === 0) return;
    candidates.sort((a, b) => b.priority - a.priority);
    for (const candidate of candidates.slice(0, max)) {
      const ball = candidate.ball;
      const x = lerp(ball.prevX, ball.nextX, alpha) * this.scale;
      const y = lerp(ball.prevY, ball.nextY, alpha) * this.scale + Math.max(6, this.ballRadiusPx(ball.kind)) + 0.9 * this.scale;
      this.drawNameTag(x, y, candidate.name, candidate.avatar, ball.team);
    }
  }

  private drawNameTag(x: number, y: number, name: string, avatar: string | null, team: number): void {
    const ctx = this.ctx;
    const rgb = this.teamRgb[team] ?? [148, 163, 184];
    const unit = this.scale;
    const fontSize = Math.max(9, unit * 1.7);
    const avatarR = unit * 1.1;
    const text = name.length > 12 ? `${name.slice(0, 12)}…` : name;
    ctx.font = `600 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    const textW = ctx.measureText(text).width;
    const padX = unit * 0.5;
    const h = avatarR * 2 + unit * 0.35;
    const w = padX * 2 + avatarR * 2 + unit * 0.35 + textW;
    const left = x - w / 2;
    const top = y;
    roundedRect(ctx, left, top, w, h, h / 2);
    ctx.fillStyle = "rgba(6, 8, 15, 0.78)";
    ctx.fill();
    ctx.strokeStyle = rgba(rgb, 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();

    const cx = left + padX + avatarR;
    const cy = top + h / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, avatarR, 0, Math.PI * 2);
    ctx.clip();
    const image = this.avatarFor(avatar);
    if (image) {
      ctx.drawImage(image, cx - avatarR, cy - avatarR, avatarR * 2, avatarR * 2);
    } else {
      ctx.fillStyle = rgba(rgb, 0.9);
      ctx.fillRect(cx - avatarR, cy - avatarR, avatarR * 2, avatarR * 2);
      ctx.fillStyle = "#fff";
      ctx.font = `800 ${avatarR}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(initialsOf(name), cx, cy + avatarR * 0.05);
    }
    ctx.restore();

    ctx.fillStyle = "rgba(244, 236, 216, 0.92)";
    ctx.font = `600 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx + avatarR + unit * 0.3, cy);
  }

  // ---- hiệu ứng ----

  private drawFx(effect: ActiveFx, age: number): void {
    const { ctx, canvas } = this;
    const rgb = this.teamRgb[effect.team] ?? [244, 236, 216];
    const x = effect.x * this.scale;
    const y = effect.y * this.scale;
    const fade = 1 - age;
    if (effect.kind === "bomb") {
      const r = (10 + age * 130) * this.scale * 0.35;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(rgb, 0.75 * fade);
      ctx.lineWidth = 8 * fade + 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(251, 146, 60, ${0.28 * fade})`;
      ctx.fill();
    } else if (effect.kind === "lightning") {
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(age * 40) * 30, 0);
      ctx.lineTo(x, y);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * fade})`;
      ctx.lineWidth = 5 * fade + 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, (12 + age * 60) * this.scale * 0.4, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(rgb, 0.8 * fade);
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (effect.kind === "boost") {
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(x, y, (6 + k * 10 + age * 26) * this.scale * 0.4, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(rgb, (0.5 - k * 0.12) * fade);
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = `rgba(244, 236, 216, ${0.35 * fade})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  private drawFloatingLabel(label: ActiveLabel, age: number): void {
    const ctx = this.ctx;
    const rgb = this.teamRgb[label.team] ?? [244, 236, 216];
    const x = label.x * this.scale;
    const y = label.y * this.scale - 26 * this.scale * age;
    const alpha = age < 0.1 ? age / 0.1 : 1 - Math.max(0, (age - 0.55) / 0.45);
    if (alpha <= 0) return;
    const fontSize = Math.max(9, this.scale * 1.4);
    const text = label.name.length > 18 ? `${label.name.slice(0, 17)}…` : label.name;
    ctx.font = `600 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    const textW = ctx.measureText(text).width;
    const padX = this.scale * 0.55;
    const h = fontSize * 2;
    const w = padX * 2 + textW;
    const left = x - w / 2;
    const top = y - h;
    ctx.globalAlpha = alpha;
    roundedRect(ctx, left, top, w, h, h / 2);
    ctx.fillStyle = "rgba(6, 8, 15, 0.85)";
    ctx.fill();
    ctx.strokeStyle = rgba(rgb, 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(244, 236, 216, 0.95)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, top + h / 2);
    ctx.globalAlpha = 1;
  }
}
