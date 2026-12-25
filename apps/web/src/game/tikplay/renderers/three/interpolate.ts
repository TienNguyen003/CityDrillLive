/**
 * Nội suy snapshot TikPlay (server ~8Hz) lên 60fps.
 *
 * Toàn bộ thời gian phía client dùng `Date.now()` làm mốc cục bộ; mốc server lấy từ
 * `snapshot.serverTime` (epoch ms) và được đồng bộ bằng `ServerClock`.
 */

/** Độ trễ hiển thị so với đồng hồ server (ms) để luôn có 2 snapshot kẹp hai bên. */
export const INTERP_DELAY_MS = 160;
/** Ngoại suy tối đa khi chưa có snapshot kế tiếp (ms). */
export const MAX_EXTRAPOLATION_MS = 120;
/** Số snapshot giữ lại trong timeline. */
export const TIMELINE_CAPACITY = 5;
/** Khoảng cách tối đa cho phép "teleport" trước khi snap thẳng tới đích. */
export const DEFAULT_TELEPORT_DISTANCE = 160;

const TAU = Math.PI * 2;
const CLOCK_SMOOTH = 0.08;
const CLOCK_SNAP_MS = 400;
const TIMELINE_BACK_MS = 2000;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

/** Đưa góc về khoảng (-PI, PI]. */
export const wrapAngle = (angle: number): number => {
  if (!Number.isFinite(angle)) return 0;
  let a = angle % TAU;
  if (a > Math.PI) a -= TAU;
  else if (a <= -Math.PI) a += TAU;
  return a;
};

/** Chênh lệch ngắn nhất từ `from` tới `to` theo chiều quay, trong (-PI, PI]. */
export const angleDelta = (from: number, to: number): number => wrapAngle(to - from);

/** Nội suy góc có xử lý quấn vòng. */
export const lerpAngle = (from: number, to: number, t: number): number => {
  const k = clamp01(t);
  return wrapAngle(from + angleDelta(from, to) * k);
};

export interface Pose2D {
  x: number;
  y: number;
  /** Radian. */
  angle: number;
}

export interface PoseInterpolationOptions {
  /** Khoảng cách (đơn vị world) coi là teleport → snap về `to` (mặc định 160). */
  teleportDistance?: number;
}

/**
 * Nội suy vị trí + góc xoay giữa hai snapshot. Nếu khoảng cách vượt ngưỡng teleport
 * (dịch chuyển tức thời, hồi sinh, đổi vòng...) thì trả thẳng `to`.
 */
export const interpolatePose = <T extends Pose2D>(from: T, to: T, t: number, options: PoseInterpolationOptions = {}): T => {
  const teleportDistance = options.teleportDistance ?? DEFAULT_TELEPORT_DISTANCE;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx * dx + dy * dy > teleportDistance * teleportDistance) return to;
  const k = clamp01(t);
  return {
    ...to,
    x: lerp(from.x, to.x, k),
    y: lerp(from.y, to.y, k),
    angle: lerpAngle(from.angle, to.angle, k),
  };
};

/**
 * Đồng bộ đồng hồ server với đồng hồ máy client.
 * offset = serverTime - localNow; làm mượt dần, snap nếu lệch quá 400ms.
 */
export class ServerClock {
  private offsetMs = 0;
  private synced = false;

  /** Cập nhật từ một snapshot có `serverTime` (epoch ms) tại thời điểm localNow (Date.now()). */
  sync(serverTime: number, localNow: number): void {
    if (!Number.isFinite(serverTime) || !Number.isFinite(localNow)) return;
    const target = serverTime - localNow;
    if (!this.synced || Math.abs(target - this.offsetMs) > CLOCK_SNAP_MS) {
      this.offsetMs = target;
      this.synced = true;
      return;
    }
    this.offsetMs += (target - this.offsetMs) * CLOCK_SMOOTH;
  }

  /** Thời gian phía server ước tính tại localNow. */
  now(localNow: number): number {
    return localNow + this.offsetMs;
  }

  /** Độ lệch hiện tại (server - local), ms. */
  get offset(): number {
    return this.offsetMs;
  }

  get isSynced(): boolean {
    return this.synced;
  }

  reset(): void {
    this.offsetMs = 0;
    this.synced = false;
  }
}

export interface TimelineSnapshotBase {
  serverTime: number;
  round?: { number: number };
}

export interface TimelineOptions {
  /** Mặc định INTERP_DELAY_MS (160ms). */
  delayMs?: number;
  /** Mặc định MAX_EXTRAPOLATION_MS (120ms). */
  maxExtrapolationMs?: number;
  /** Mặc định TIMELINE_CAPACITY (5). */
  capacity?: number;
}

export interface TimelineSample<T> {
  from: T;
  to: T;
  /** 0..1 bình thường; có thể > 1 khi đang ngoại suy (`extrapolated = true`). */
  t: number;
  extrapolated: boolean;
  /** Thời điểm server ước tính sẽ vẽ (server ms, đã trừ delay). */
  renderAt: number;
}

/**
 * Giữ các snapshot gần nhất theo `serverTime`, tự xoá khi đổi vòng (`round.number`)
 * hoặc khi serverTime lùi bất thường (> 2 giây). `sample()` cho biết cặp snapshot
 * cần nội suy tại thời điểm hiện tại.
 */
export class SnapshotTimeline<T extends TimelineSnapshotBase> {
  private readonly entries: T[] = [];
  private readonly clock = new ServerClock();
  private readonly delayMs: number;
  private readonly maxExtrapolationMs: number;
  private readonly capacity: number;
  private roundNumber: number | null = null;

  constructor(options: TimelineOptions = {}) {
    this.delayMs = options.delayMs ?? INTERP_DELAY_MS;
    this.maxExtrapolationMs = options.maxExtrapolationMs ?? MAX_EXTRAPOLATION_MS;
    this.capacity = Math.max(2, options.capacity ?? TIMELINE_CAPACITY);
  }

  get size(): number {
    return this.entries.length;
  }

  get latest(): T | null {
    return this.entries[this.entries.length - 1] ?? null;
  }

  push(snapshot: T, localNow: number): void {
    const round = snapshot.round?.number;
    if (this.roundNumber !== null && typeof round === "number" && round !== this.roundNumber) {
      // Sang vòng mới: bỏ toàn bộ mẫu cũ để không nội suy xuyên vòng.
      this.entries.length = 0;
    }
    if (typeof round === "number") this.roundNumber = round;

    const last = this.entries[this.entries.length - 1];
    if (last) {
      if (snapshot.serverTime < last.serverTime) {
        if (last.serverTime - snapshot.serverTime > TIMELINE_BACK_MS) {
          this.entries.length = 0;
        } else {
          // Trùng hoặc lệch nhỏ do packet tới không đúng thứ tự: bỏ qua.
          return;
        }
      } else if (snapshot.serverTime === last.serverTime) {
        return;
      }
    }

    this.clock.sync(snapshot.serverTime, localNow);
    this.entries.push(snapshot);
    while (this.entries.length > this.capacity) this.entries.shift();
  }

  /**
   * Lấy cặp snapshot + hệ số nội suy tại `localNow` (Date.now()).
   * Chưa có dữ liệu → null; mới có 1 snapshot → from = to (đứng yên chờ mẫu kế tiếp).
   */
  sample(localNow: number): TimelineSample<T> | null {
    const count = this.entries.length;
    const first = this.entries[0];
    if (!first) return null;
    const renderAt = this.clock.now(localNow) - this.delayMs;
    const last = this.entries[count - 1] ?? first;

    if (count < 2) {
      return { from: first, to: first, t: 0, extrapolated: false, renderAt };
    }
    if (renderAt <= first.serverTime) {
      return { from: first, to: first, t: 0, extrapolated: false, renderAt };
    }
    if (renderAt >= last.serverTime) {
      const prev = this.entries[count - 2] ?? last;
      const span = last.serverTime - prev.serverTime;
      const ahead = renderAt - last.serverTime;
      if (span <= 0 || ahead > this.maxExtrapolationMs || ahead <= 0) {
        return { from: last, to: last, t: 0, extrapolated: false, renderAt };
      }
      return { from: prev, to: last, t: 1 + ahead / span, extrapolated: true, renderAt };
    }
    for (let i = count - 2; i >= 0; i -= 1) {
      const from = this.entries[i];
      const to = this.entries[i + 1];
      if (!from || !to) continue;
      if (renderAt >= from.serverTime && renderAt <= to.serverTime) {
        const span = to.serverTime - from.serverTime;
        const t = span > 0 ? (renderAt - from.serverTime) / span : 1;
        return { from, to, t, extrapolated: false, renderAt };
      }
    }
    return { from: last, to: last, t: 0, extrapolated: false, renderAt };
  }

  reset(): void {
    this.entries.length = 0;
    this.roundNumber = null;
    this.clock.reset();
  }
}

export interface SmoothedOptions {
  /** Tốc độ bám đích (1/giây). Mặc định 12. */
  rate?: number;
  /** Lệch tối đa trước khi snap thẳng (mặc định Infinity). */
  snapDelta?: number;
}

/**
 * Làm mượt các giá trị vô hướng theo key (vd: góc camera, tiến độ, độ nghiêng...).
 * Công thức: value += (target - value) * (1 - exp(-rate * dt)).
 */
export class SmoothedValues {
  private readonly values = new Map<string, number>();
  private readonly rate: number;
  private readonly snapDelta: number;

  constructor(options: SmoothedOptions = {}) {
    this.rate = options.rate ?? 12;
    this.snapDelta = options.snapDelta ?? Infinity;
  }

  /** Cập nhật `key` về phía `target` trong `dtSec` giây, trả về giá trị đã làm mượt. */
  update(key: string, target: number, dtSec: number, snapDelta: number = this.snapDelta): number {
    const current = this.values.get(key);
    if (current === undefined || !Number.isFinite(current)) {
      this.values.set(key, target);
      return target;
    }
    if (!Number.isFinite(target)) return current;
    if (Math.abs(target - current) >= snapDelta) {
      this.values.set(key, target);
      return target;
    }
    const alpha = 1 - Math.exp(-this.rate * Math.max(0, dtSec));
    const next = current + (target - current) * alpha;
    this.values.set(key, next);
    return next;
  }

  get(key: string): number | undefined {
    return this.values.get(key);
  }

  /** Xoá các key không còn xuất hiện (vd: entity đã biến mất). */
  prune(seen: ReadonlySet<string>): void {
    for (const key of this.values.keys()) {
      if (!seen.has(key)) this.values.delete(key);
    }
  }

  clear(): void {
    this.values.clear();
  }

  get size(): number {
    return this.values.size;
  }
}
