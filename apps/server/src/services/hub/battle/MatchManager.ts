import { BATTLE_WORLD_HEIGHT, BATTLE_WORLD_WIDTH } from "@vlg/shared";
import { BattleMapId } from "@vlg/shared";
import { BattleMapLayout, BattleObstacle, BattlePlayerRuntime } from './types/index.js';

export class MatchManager {
  public mapId: BattleMapId = 'fantasy-forest';
  private layout: BattleMapLayout;

  constructor() {
    this.layout = this.buildMapLayout('fantasy-forest');
  }

  public setMap(mapId: BattleMapId): BattleMapLayout {
    this.mapId = mapId;
    this.layout = this.buildMapLayout(mapId);
    return this.layout;
  }

  public getLayout(): BattleMapLayout {
    return this.layout;
  }

  private buildMapLayout(mapId: BattleMapId): BattleMapLayout {
    const width = BATTLE_WORLD_WIDTH;
    const height = BATTLE_WORLD_HEIGHT;
    const centerX = width / 2;
    const centerY = height / 2;
    const padding = 56;

    const obstacles: BattleObstacle[] = [];

    if (mapId === 'fantasy-forest') {
      const ringPositions = [
        { x: 450, y: 450, r: 48 },
        { x: 1950, y: 450, r: 48 },
        { x: 450, y: 1950, r: 48 },
        { x: 1950, y: 1950, r: 48 },
        { x: 820, y: 820, r: 38 },
        { x: 1580, y: 820, r: 38 },
        { x: 820, y: 1580, r: 38 },
        { x: 1580, y: 1580, r: 38 },
        { x: 320, y: 1200, r: 44 },
        { x: 2080, y: 1200, r: 44 },
        { x: 1200, y: 340, r: 42 },
        { x: 1200, y: 2060, r: 42 },
      ];
      ringPositions.forEach((p, idx) => {
        obstacles.push({ id: `ff_obs_${idx}`, shape: 'circle', x: p.x, y: p.y, radius: p.r });
      });
      // Ponds must match MapManager.buildFantasyForest (tileSize 48, scale 3).
      obstacles.push(
        { id: 'ff_pond_1', shape: 'rect', x: 1752, y: 1200, width: 240, height: 192 },
        { id: 'ff_pond_2', shape: 'rect', x: 480, y: 1128, width: 192, height: 144 },
        { id: 'ff_pond_3', shape: 'rect', x: 1200, y: 408, width: 192, height: 144 }
      );
    } else if (mapId === 'village-forest') {
      // Cottage positions must match MapManager.buildVillageForest (houses array).
      const houses = [
        { x: 480, y: 390 },
        { x: 860, y: 470 },
        { x: 1620, y: 360 },
        { x: 2020, y: 640 },
        { x: 310, y: 1220 },
        { x: 1180, y: 860 },
        { x: 1960, y: 1140 },
        { x: 560, y: 1860 },
        { x: 1480, y: 1960 },
      ];
      houses.forEach((h, idx) => {
        obstacles.push({
          id: `vf_house_${idx}`,
          shape: 'rect',
          x: h.x,
          y: h.y + 40,
          width: 140,
          height: 110,
        });
      });
      obstacles.push(
        { id: 'vf_plaza_rock', shape: 'circle', x: 1180, y: 1140, radius: 40 },
        // Water must match MapManager.buildVillageForest (tileSize 64, scale 2).
        { id: 'vf_lake_se_a', shape: 'rect', x: 1856, y: 1568, width: 384, height: 320 },
        { id: 'vf_lake_se_b', shape: 'rect', x: 1984, y: 1696, width: 384, height: 320 },
        { id: 'vf_pond_nw', shape: 'circle', x: 352, y: 736, radius: 120 }
      );
      obstacles.push(
        { id: 'dg_pillar_1', shape: 'rect', x: 640, y: 640, width: 72, height: 72 },
        { id: 'dg_pillar_2', shape: 'rect', x: 1760, y: 640, width: 72, height: 72 },
        { id: 'dg_pillar_3', shape: 'rect', x: 640, y: 1760, width: 72, height: 72 },
        { id: 'dg_pillar_4', shape: 'rect', x: 1760, y: 1760, width: 72, height: 72 },
        { id: 'dg_altar_n', shape: 'rect', x: 1200, y: 520, width: 84, height: 84 },
        { id: 'dg_coffin_w', shape: 'rect', x: 320, y: 1200, width: 64, height: 130 },
        { id: 'dg_coffin_e', shape: 'rect', x: 2080, y: 1200, width: 64, height: 130 }
      );
    } else {
      obstacles.push(
        { id: 'st_castle_w', shape: 'rect', x: 520, y: 1100, width: 140, height: 120 },
        { id: 'st_hall_c', shape: 'rect', x: 1200, y: 780, width: 150, height: 110 },
        { id: 'st_manor_n', shape: 'rect', x: 1640, y: 520, width: 150, height: 120 },
        { id: 'st_wall_e', shape: 'rect', x: 1920, y: 1340, width: 130, height: 100 },
        { id: 'st_well', shape: 'circle', x: 860, y: 1240, radius: 36 }
      );
    }

    return { mapId, width, height, centerX, centerY, padding, obstacles };
  }

  public isPointBlocked(x: number, y: number, entityRadius = 18): boolean {
    const { width, height, padding, obstacles } = this.layout;
    if (x < padding || x > width - padding || y < padding || y > height - padding) {
      return true;
    }

    for (const obs of obstacles) {
      if (obs.shape === 'circle') {
        const r = (obs.radius ?? 24) + entityRadius;
        if (Math.hypot(x - obs.x, y - obs.y) < r) return true;
      } else {
        const halfW = (obs.width ?? 40) / 2 + entityRadius;
        const halfH = (obs.height ?? 40) / 2 + entityRadius;
        if (Math.abs(x - obs.x) < halfW && Math.abs(y - obs.y) < halfH) return true;
      }
    }
    return false;
  }

  public resolveEntityPosition(x: number, y: number, entityRadius = 18): { x: number; y: number } {
    const { width, height, padding, obstacles } = this.layout;
    let rx = Math.max(padding, Math.min(width - padding, x));
    let ry = Math.max(padding, Math.min(height - padding, y));

    for (const obs of obstacles) {
      if (obs.shape === 'circle') {
        const minD = (obs.radius ?? 24) + entityRadius;
        const dx = rx - obs.x;
        const dy = ry - obs.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minD) {
          const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
          rx = obs.x + Math.cos(angle) * minD;
          ry = obs.y + Math.sin(angle) * minD;
        }
      } else {
        const halfW = (obs.width ?? 40) / 2 + entityRadius;
        const halfH = (obs.height ?? 40) / 2 + entityRadius;
        const dx = rx - obs.x;
        const dy = ry - obs.y;
        if (Math.abs(dx) < halfW && Math.abs(dy) < halfH) {
          const overlapX = halfW - Math.abs(dx);
          const overlapY = halfH - Math.abs(dy);
          if (overlapX < overlapY) {
            rx += dx >= 0 ? overlapX : -overlapX;
          } else {
            ry += dy >= 0 ? overlapY : -overlapY;
          }
        }
      }
    }

    rx = Math.max(padding, Math.min(width - padding, rx));
    ry = Math.max(padding, Math.min(height - padding, ry));
    return { x: rx, y: ry };
  }

  public findSafeSpawnPoint(
    existingPlayers: BattlePlayerRuntime[],
    safeRadius: number,
    centerX = this.layout.centerX,
    centerY = this.layout.centerY
  ): { x: number; y: number } {
    const maxR = Math.max(80, safeRadius * 0.82);
    for (let attempt = 0; attempt < 40; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * (maxR - 60);
      const x = centerX + Math.cos(angle) * dist;
      const y = centerY + Math.sin(angle) * dist;
      if (this.isPointBlocked(x, y, 22)) continue;

      let overlaps = false;
      for (const p of existingPlayers) {
        if (p.alive && Math.hypot(p.x - x, p.y - y) < 34) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) return { x, y };
    }

    // Fallback: guaranteed walkable clamp
    return this.resolveEntityPosition(
      centerX + (Math.random() - 0.5) * 140,
      centerY + (Math.random() - 0.5) * 140,
      20
    );
  }
}
