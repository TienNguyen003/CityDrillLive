import { astar, nearestWalkable, tileKey } from "./pathfinding.js";
import type { Grid } from "./pathfinding.js";

export interface CitizenRuntime {
  playerId: number;
  username: string;
  displayName: string;
  x: number;
  y: number;
  direction: string;
  state: string;
  houseKey: string | null;
  level: number;
  /** Số giây còn lại có rồng con đồng hành. */
  dragonPet: number;
}

export interface CitizenSnapshot {
  player_id: number;
  username: string;
  display_name: string;
  x: number;
  y: number;
  direction: string;
  state: string;
  house_key: string | null;
  level: number;
  dragon_pet: number;
}

export interface CitizenEngineOptions {
  presenceEnabled: boolean;
  idleSeconds: number;
  tileSize: number;
  widthTiles: number;
  heightTiles: number;
}

const clamp = (min: number, max: number, value: number): number => Math.max(min, Math.min(max, value));

/**
 * Trạng thái runtime của avatar người chơi đang ở trong thành phố.
 * Hồ sơ gốc nằm trong DB; đây là trạng thái render/di chuyển.
 */
export class CitizenEngine {
  private readonly citizens: CitizenRuntime[] = [];
  private readonly paths = new Map<string, Array<[number, number]>>();
  private readonly waits = new Map<string, number>();
  private readonly expiry = new Map<string, number>();
  private readonly options: CitizenEngineOptions;

  constructor(options: CitizenEngineOptions) {
    this.options = options;
  }

  public get all(): readonly CitizenRuntime[] {
    return this.citizens;
  }

  public get(username: string): CitizenRuntime | undefined {
    const key = username.trim().toLowerCase();
    return this.citizens.find((citizen) => citizen.username === key);
  }

  public upsert(citizen: CitizenRuntime): void {
    const normalized: CitizenRuntime = { ...citizen, username: citizen.username.trim().toLowerCase() };
    const existing = this.get(normalized.username);
    if (!existing) {
      this.citizens.push(normalized);
      return;
    }
    existing.x = normalized.x;
    existing.y = normalized.y;
    existing.level = normalized.level;
    existing.displayName = normalized.displayName;
    existing.houseKey = normalized.houseKey;
  }

  public remove(username: string): void {
    const key = username.trim().toLowerCase();
    const index = this.citizens.findIndex((citizen) => citizen.username === key);
    if (index >= 0) this.citizens.splice(index, 1);
    this.paths.delete(key);
    this.waits.delete(key);
    this.expiry.delete(key);
  }

  public count(): number {
    return this.citizens.length;
  }

  public snapshot(): CitizenSnapshot[] {
    return this.citizens.map((citizen) => ({
      player_id: citizen.playerId,
      username: citizen.username,
      display_name: citizen.displayName,
      x: citizen.x,
      y: citizen.y,
      direction: citizen.direction,
      state: citizen.state,
      house_key: citizen.houseKey,
      level: citizen.level,
      dragon_pet: citizen.dragonPet,
    }));
  }

  /** (Re)khởi động đồng hồ lưu trú; quà tặng cộng thêm thời gian. */
  public touchPresence(username: string, extraSeconds = 0, now = performance.now() / 1000): void {
    if (!this.options.presenceEnabled) return;
    const key = username.trim().toLowerCase();
    if (!key) return;
    this.expiry.set(key, now + this.options.idleSeconds + Math.max(0, extraSeconds));
  }

  /** Loại bỏ những citizen hết hạn lưu trú, trả về danh sách đã rời thành phố. */
  public expire(now: number): CitizenRuntime[] {
    const expired = this.citizens.filter((citizen) => {
      const deadline = this.expiry.get(citizen.username);
      return deadline !== undefined && deadline <= now;
    });
    for (const citizen of expired) this.remove(citizen.username);
    return expired;
  }

  /** Di chuyển citizen theo đường A* đã tính, tránh các ô đang bị chiếm. */
  public tick(dt: number, grid: Grid, occupiedInput?: Set<string>): void {
    const { tileSize, widthTiles, heightTiles } = this.options;
    const occupied = occupiedInput ?? new Set<string>();
    for (const citizen of this.citizens) {
      occupied.add(tileKey(Math.floor(citizen.x / tileSize), Math.floor(citizen.y / tileSize)));
    }

    for (const citizen of this.citizens) {
      const curTx = Math.floor(citizen.x / tileSize);
      const curTy = Math.floor(citizen.y / tileSize);
      const curKey = tileKey(curTx, curTy);
      const wait = this.waits.get(citizen.username) ?? 0;
      let path = this.paths.get(citizen.username) ?? [];
      if (wait > 0) {
        this.waits.set(citizen.username, wait - dt);
        citizen.state = "IDLE";
        continue;
      }
      if (path.length === 0) {
        const sx = clamp(0, widthTiles - 1, curTx);
        const sy = clamp(0, heightTiles - 1, curTy);
        const start = nearestWalkable(grid, sx, sy, 4) ?? [sx, sy];
        for (let attempt = 0; attempt < 15; attempt++) {
          const gx = clamp(1, widthTiles - 2, start[0] + Math.floor((Math.random() - 0.5) * 10));
          const gy = clamp(1, heightTiles - 2, start[1] + Math.floor((Math.random() - 0.5) * 10));
          const goal = nearestWalkable(grid, gx, gy, 3);
          if (!goal || occupied.has(tileKey(goal[0], goal[1]))) continue;
          const found = astar(grid, start, goal);
          if (found.length > 0) {
            this.paths.set(citizen.username, found);
            break;
          }
        }
        if ((this.paths.get(citizen.username) ?? []).length === 0) this.waits.set(citizen.username, 1);
        continue;
      }

      const next = path[0]!;
      const nextKey = tileKey(next[0], next[1]);
      if (occupied.has(nextKey) && nextKey !== curKey) {
        citizen.state = "IDLE";
        this.waits.set(citizen.username, 0.3);
        continue;
      }
      const tx = next[0] * tileSize + tileSize / 2;
      const ty = next[1] * tileSize + tileSize / 2;
      const dx = tx - citizen.x;
      const dy = ty - citizen.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 2) {
        occupied.delete(curKey);
        citizen.x = tx;
        citizen.y = ty;
        occupied.add(nextKey);
        path = path.slice(1);
        this.paths.set(citizen.username, path);
        if (path.length === 0) {
          this.waits.set(citizen.username, 1.5 + Math.random() * 2.5);
          citizen.state = Math.random() < 0.2 ? "RESTING" : "IDLE";
        }
        continue;
      }
      const speed = 35;
      const step = Math.min(dist, speed * dt);
      const nx = citizen.x + (dx / dist) * step;
      const ny = citizen.y + (dy / dist) * step;
      const nextTileKey = tileKey(Math.floor(nx / tileSize), Math.floor(ny / tileSize));
      if (nextTileKey !== curKey && occupied.has(nextTileKey)) {
        citizen.state = "IDLE";
        this.waits.set(citizen.username, 0.2);
        continue;
      }
      occupied.delete(curKey);
      citizen.x = nx;
      citizen.y = ny;
      occupied.add(nextTileKey);
      citizen.state = "WALKING";
      if (Math.abs(dx) > Math.abs(dy)) citizen.direction = dx > 0 ? "right" : "left";
      else citizen.direction = dy > 0 ? "down" : "up";
    }
  }
}
