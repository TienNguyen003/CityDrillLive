import { astar, nearestWalkable, tileKey } from "./pathfinding.js";
import type { Grid, TilePoint } from "./pathfinding.js";

export const NPC_STATES = ["IDLE", "WALKING", "WORKING", "SHOPPING", "RESTING", "CELEBRATING"] as const;

// Dùng cho cả seed ban đầu lẫn NPC mới xuất hiện khi có quà tặng.
export const NPC_NAME_POOL: Array<[string, string]> = [
  ["Linh", "shopkeeper"], ["Minh", "farmer"], ["An", "citizen"], ["Bảo", "citizen"],
  ["Chi", "vendor"], ["Duy", "guard"], ["Hà", "citizen"], ["Khoa", "farmer"],
  ["Lan", "citizen"], ["Phúc", "vendor"], ["Mai", "citizen"], ["Hùng", "guard"],
  ["Thảo", "citizen"], ["Nam", "farmer"], ["Vy", "citizen"], ["Long", "vendor"],
];

export interface NpcRuntime {
  id: number;
  name: string;
  role: string;
  skinKey: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  state: string;
  direction: string;
  waitSeconds: number;
  /** Thời gian còn lại trong thành phố (giây); 0 = không giới hạn. */
  ttl: number;
}

export interface NpcSnapshot {
  id: number;
  name: string;
  role: string;
  skin_key: string;
  x: number;
  y: number;
  target_x: number;
  target_y: number;
  speed: number;
  state: string;
  direction: string;
  wait_seconds: number;
  ttl: number;
}

/** RNG nhỏ, tất định để seed ổn định giữa các lần chạy. */
const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const clamp = (min: number, max: number, value: number): number => Math.max(min, Math.min(max, value));

/** Quản lý NPC trong thành phố: spawn, tuần tra A*, TTL theo hiện diện. */
export class NpcEngine {
  public readonly mapWidthPx: number;
  public readonly mapHeightPx: number;
  public readonly maxNpcs: number;
  public readonly tileSize: number;
  public readonly idleTtl: number;
  public npcs: NpcRuntime[] = [];
  public grid: Grid | null = null;

  private readonly rng: () => number;
  private readonly paths = new Map<number, TilePoint[]>();

  constructor(mapWidthPx: number, mapHeightPx: number, maxNpcs = 20, tileSize = 32, idleTtl = 0) {
    this.mapWidthPx = mapWidthPx;
    this.mapHeightPx = mapHeightPx;
    this.maxNpcs = maxNpcs;
    this.tileSize = tileSize;
    this.idleTtl = Math.max(0, idleTtl);
    this.rng = mulberry32(42);
  }

  public setGrid(grid: Grid): void {
    this.grid = grid;
  }

  private random(): number {
    return this.rng();
  }

  private uniform(min: number, max: number): number {
    return min + this.random() * (max - min);
  }

  private randInt(min: number, max: number): number {
    if (max < min) return min;
    return Math.floor(this.random() * (max - min + 1)) + min;
  }

  private choice<T>(items: T[]): T {
    const item = items[Math.floor(this.random() * items.length)];
    if (item === undefined) throw new Error("Danh sách rỗng");
    return item;
  }

  private spawnPosition(tx: number, ty: number): TilePoint {
    if (this.grid) {
      const found = nearestWalkable(this.grid, tx, ty, 10);
      if (found) return found;
    }
    return [tx, ty];
  }

  public seedDefaults(): void {
    if (this.npcs.length > 0) return;
    const count = Math.min(this.maxNpcs, 8);
    for (let i = 1; i <= count; i++) {
      const entry = NPC_NAME_POOL[i - 1];
      if (!entry) break;
      const [name, role] = entry;
      const [tx, ty] = this.spawnPosition(28 + (i % 5), 18 + (i % 3));
      const x = tx * this.tileSize + this.tileSize / 2;
      const y = ty * this.tileSize + this.tileSize / 2;
      this.npcs.push({
        id: i,
        name,
        role,
        skinKey: `npc_${(i % 4) + 1}`,
        x,
        y,
        targetX: x,
        targetY: y,
        speed: this.uniform(35, 55),
        state: "IDLE",
        direction: "down",
        waitSeconds: this.uniform(0.5, 2),
        ttl: this.idleTtl,
      });
    }
  }

  public tick(dt: number, occupiedInput?: Set<string>): NpcSnapshot[] {
    const occupied = occupiedInput ?? new Set<string>();
    // Giữ chỗ các ô hiện tại.
    for (const npc of this.npcs) {
      occupied.add(tileKey(Math.floor(npc.x / this.tileSize), Math.floor(npc.y / this.tileSize)));
    }

    for (const npc of this.npcs) {
      const curTile = tileKey(Math.floor(npc.x / this.tileSize), Math.floor(npc.y / this.tileSize));
      if (npc.state === "IDLE" || npc.state === "RESTING" || npc.state === "CELEBRATING") {
        npc.waitSeconds -= dt;
        if (npc.waitSeconds <= 0) {
          npc.state = "IDLE";
          this.pickNewTarget(npc, occupied);
        }
        continue;
      }

      if (npc.state === "WALKING") {
        const path = this.paths.get(npc.id) ?? [];
        const next = path[0];
        if (next) {
          const nextKey = tileKey(next[0], next[1]);
          // Va chạm động: chờ nếu ô kế tiếp đã có người khác.
          if (occupied.has(nextKey) && nextKey !== curTile) {
            npc.state = "IDLE";
            npc.waitSeconds = 0.3;
            continue;
          }
          npc.targetX = next[0] * this.tileSize + this.tileSize / 2;
          npc.targetY = next[1] * this.tileSize + this.tileSize / 2;
        }
        const dx = npc.targetX - npc.x;
        const dy = npc.targetY - npc.y;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < 4) {
          occupied.delete(curTile);
          npc.x = npc.targetX;
          npc.y = npc.targetY;
          occupied.add(tileKey(Math.floor(npc.x / this.tileSize), Math.floor(npc.y / this.tileSize)));
          if (path.length > 0) {
            const rest = path.slice(1);
            if (rest.length > 0) {
              this.paths.set(npc.id, rest);
            } else {
              this.paths.delete(npc.id);
              npc.state = this.random() < 0.2 ? "RESTING" : "IDLE";
              npc.waitSeconds = this.uniform(1, 4);
            }
          } else {
            npc.state = "IDLE";
            npc.waitSeconds = this.uniform(1, 4);
          }
          continue;
        }
        const dist = Math.sqrt(dist2);
        const step = Math.min(dist, npc.speed * dt);
        const nx = npc.x + (dx / dist) * step;
        const ny = npc.y + (dy / dist) * step;
        const nextTile = tileKey(Math.floor(nx / this.tileSize), Math.floor(ny / this.tileSize));
        if (nextTile !== curTile && occupied.has(nextTile)) {
          npc.state = "IDLE";
          npc.waitSeconds = 0.2;
          continue;
        }
        occupied.delete(curTile);
        npc.x = nx;
        npc.y = ny;
        occupied.add(nextTile);
        npc.direction = NpcEngine.directionFromDelta(dx, dy);
      }
    }

    return this.snapshot();
  }

  // ------------------------------------------------------------ hiện diện
  /** Đếm ngược TTL từng NPC và loại bỏ những NPC đã hết thời gian ở thành phố. */
  public expirePresence(dt: number): NpcRuntime[] {
    const removed: NpcRuntime[] = [];
    for (const npc of [...this.npcs]) {
      if (npc.ttl <= 0) continue;
      npc.ttl -= dt;
      if (npc.ttl <= 0) removed.push(npc);
    }
    for (const npc of removed) {
      const index = this.npcs.indexOf(npc);
      if (index >= 0) this.npcs.splice(index, 1);
      this.paths.delete(npc.id);
    }
    return removed;
  }

  public nearest(x: number, y: number): NpcRuntime | null {
    if (this.npcs.length === 0) return null;
    let best: NpcRuntime | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const npc of this.npcs) {
      const dist = (npc.x - x) ** 2 + (npc.y - y) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = npc;
      }
    }
    return best;
  }

  /** Giữ NPC gần nhất ở lại thành phố lâu hơn sau khi có quà. */
  public refreshPresence(x: number, y: number, seconds: number): NpcRuntime | null {
    const npc = this.nearest(x, y);
    if (!npc) return null;
    const base = this.idleTtl > 0 ? this.idleTtl : 300;
    npc.ttl = base + Math.max(0, seconds);
    npc.waitSeconds = Math.max(npc.waitSeconds, 1);
    return npc;
  }

  /** Đưa NPC mới vào thành phố (dùng khi có quà mà không còn NPC nào). */
  public spawnWanderer(x?: number, y?: number): NpcRuntime | null {
    if (this.npcs.length >= this.maxNpcs) return null;
    const used = new Set(this.npcs.map((npc) => npc.name));
    const available = NPC_NAME_POOL.filter(([name]) => !used.has(name));
    const [name, role] = this.choice(available.length > 0 ? available : NPC_NAME_POOL);

    const widthTiles = Math.max(1, Math.floor(this.mapWidthPx / this.tileSize));
    const heightTiles = Math.max(1, Math.floor(this.mapHeightPx / this.tileSize));
    let tx: number;
    let ty: number;
    if (x !== undefined && y !== undefined) {
      tx = Math.floor(x / this.tileSize);
      ty = Math.floor(y / this.tileSize);
    } else {
      tx = this.randInt(2, Math.max(2, widthTiles - 3));
      ty = this.randInt(2, Math.max(2, heightTiles - 3));
    }
    tx = clamp(0, widthTiles - 1, tx);
    ty = clamp(0, heightTiles - 1, ty);
    [tx, ty] = this.spawnPosition(tx, ty);
    const px = tx * this.tileSize + this.tileSize / 2;
    const py = ty * this.tileSize + this.tileSize / 2;
    const npc: NpcRuntime = {
      id: Math.max(0, ...this.npcs.map((n) => n.id)) + 1,
      name,
      role,
      skinKey: `npc_${(this.npcs.length % 4) + 1}`,
      x: px,
      y: py,
      targetX: px,
      targetY: py,
      speed: this.uniform(35, 55),
      state: "CELEBRATING",
      direction: "down",
      waitSeconds: 1,
      ttl: this.idleTtl,
    };
    this.npcs.push(npc);
    return npc;
  }

  private pickNewTarget(npc: NpcRuntime, occupied?: Set<string>): void {
    const occ = occupied ?? new Set<string>();
    if (this.grid) {
      const width = this.grid[0]?.length ?? 0;
      const height = this.grid.length;
      if (width > 2 && height > 2) {
        const sx = clamp(0, width - 1, Math.floor(npc.x / this.tileSize));
        const sy = clamp(0, height - 1, Math.floor(npc.y / this.tileSize));
        for (let attempt = 0; attempt < 20; attempt++) {
          const gx = this.randInt(1, width - 2);
          const gy = this.randInt(1, height - 2);
          if (!nearestWalkable(this.grid, gx, gy, 1)) continue;
          const goal = nearestWalkable(this.grid, gx, gy, 2);
          if (!goal || occ.has(tileKey(goal[0], goal[1]))) continue;
          const path = astar(this.grid, [sx, sy], goal);
          if (path.length > 0) {
            this.paths.set(npc.id, path);
            npc.state = "WALKING";
            return;
          }
        }
      }
    }
    // Fallback: đi thẳng tới một điểm ngẫu nhiên.
    npc.targetX = this.uniform(64, Math.max(65, this.mapWidthPx - 64));
    npc.targetY = this.uniform(64, Math.max(65, this.mapHeightPx - 64));
    npc.state = "WALKING";
  }

  private static directionFromDelta(dx: number, dy: number): string {
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
    return dy >= 0 ? "down" : "up";
  }

  public snapshot(): NpcSnapshot[] {
    return this.npcs.map((npc) => ({
      id: npc.id,
      name: npc.name,
      role: npc.role,
      skin_key: npc.skinKey,
      x: npc.x,
      y: npc.y,
      target_x: npc.targetX,
      target_y: npc.targetY,
      speed: npc.speed,
      state: npc.state,
      direction: npc.direction,
      wait_seconds: npc.waitSeconds,
      ttl: npc.ttl,
    }));
  }
}
