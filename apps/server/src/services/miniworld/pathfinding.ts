/** Lưới bản đồ: 0 = đi được, 1 = chặn. */
export type Grid = number[][];
export type TilePoint = [number, number];

export const tileKey = (x: number, y: number): string => `${x},${y}`;

export const inBounds = (grid: Grid, x: number, y: number): boolean => {
  const row = grid[y];
  return row !== undefined && x >= 0 && x < row.length;
};

export const walkable = (grid: Grid, x: number, y: number): boolean => {
  if (!inBounds(grid, x, y)) return false;
  return grid[y]?.[x] === 0;
};

export function* neighbors(x: number, y: number): Generator<TilePoint> {
  // Di chuyển 4 hướng giống bản Python.
  yield [x + 1, y];
  yield [x - 1, y];
  yield [x, y + 1];
  yield [x, y - 1];
}

interface HeapItem {
  f: number;
  g: number;
  x: number;
  y: number;
}

/** Min-heap nhỏ cho open set của A* (so sánh f, g, x, y như tuple Python). */
class MinHeap {
  private readonly items: HeapItem[] = [];

  public get size(): number {
    return this.items.length;
  }

  public push(item: HeapItem): void {
    this.items.push(item);
    let index = this.items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!this.less(this.items[index]!, this.items[parent]!)) break;
      [this.items[index], this.items[parent]] = [this.items[parent]!, this.items[index]!];
      index = parent;
    }
  }

  public pop(): HeapItem | undefined {
    const first = this.items[0];
    const last = this.items.pop();
    if (!first || !last) return first;
    if (this.items.length === 0) return first;
    this.items[0] = last;
    let index = 0;
    for (;;) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < this.items.length && this.less(this.items[left]!, this.items[smallest]!)) smallest = left;
      if (right < this.items.length && this.less(this.items[right]!, this.items[smallest]!)) smallest = right;
      if (smallest === index) break;
      [this.items[index], this.items[smallest]] = [this.items[smallest]!, this.items[index]!];
      index = smallest;
    }
    return first;
  }

  private less(a: HeapItem, b: HeapItem): boolean {
    if (a.f !== b.f) return a.f < b.f;
    if (a.g !== b.g) return a.g < b.g;
    if (a.x !== b.x) return a.x < b.x;
    return a.y < b.y;
  }
}

const parsePoint = (key: string): TilePoint => {
  const [x, y] = key.split(",").map(Number);
  return [x ?? 0, y ?? 0];
};

/** A* 4 hướng. Trả về đường đi gồm đích, không gồm điểm bắt đầu. Rỗng nếu không tới được. */
export const astar = (grid: Grid, start: TilePoint, goal: TilePoint): TilePoint[] => {
  const [sx, sy] = start;
  let [gx, gy] = goal;
  if (!walkable(grid, gx, gy)) {
    const snapped = nearestWalkable(grid, gx, gy, 4);
    if (!snapped) return [];
    [gx, gy] = snapped;
  }
  if (sx === gx && sy === gy) return [];

  const startKey = tileKey(sx, sy);
  const goalKey = tileKey(gx, gy);
  const open = new MinHeap();
  open.push({ f: Math.abs(sx - gx) + Math.abs(sy - gy), g: 0, x: sx, y: sy });
  const cameFrom = new Map<string, string | null>([[startKey, null]]);
  const gscore = new Map<string, number>([[startKey, 0]]);

  while (open.size > 0) {
    const current = open.pop()!;
    const currentKey = tileKey(current.x, current.y);
    if (current.x === gx && current.y === gy) break;
    if (current.g > (gscore.get(currentKey) ?? Number.POSITIVE_INFINITY)) continue;
    for (const [nx, ny] of neighbors(current.x, current.y)) {
      if (!walkable(grid, nx, ny)) continue;
      const nextG = current.g + 1;
      const nextKey = tileKey(nx, ny);
      if (nextG < (gscore.get(nextKey) ?? Number.POSITIVE_INFINITY)) {
        gscore.set(nextKey, nextG);
        cameFrom.set(nextKey, currentKey);
        open.push({ f: nextG + Math.abs(nx - gx) + Math.abs(ny - gy), g: nextG, x: nx, y: ny });
      }
    }
  }

  if (!cameFrom.has(goalKey)) return [];
  const path: TilePoint[] = [];
  let cursor: string | null | undefined = goalKey;
  while (cursor && cursor !== startKey) {
    path.push(parsePoint(cursor));
    cursor = cameFrom.get(cursor);
  }
  if (cursor !== startKey) return [];
  path.reverse();
  return path;
};

/** Tìm ô đi được gần nhất quanh (x, y), quét theo bán kính tăng dần. */
export const nearestWalkable = (grid: Grid, x: number, y: number, radius = 5): TilePoint | null => {
  if (walkable(grid, x, y)) return [x, y];
  for (let r = 1; r <= radius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (walkable(grid, nx, ny)) return [nx, ny];
      }
    }
  }
  return null;
};
