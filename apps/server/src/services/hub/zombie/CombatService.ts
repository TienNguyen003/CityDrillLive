import { GAME_WORLD_HEIGHT, GAME_WORLD_WIDTH } from "@vlg/shared";
import {
  AttackStyle,
  GamePlayerState,
  ToxicZoneState,
  VisualEffectEvent,
  ZombieGameConfig,
  ZombieState,
} from "@vlg/shared";

export class CombatService {
  private readonly cellSize = 180;
  private readonly baseX = GAME_WORLD_WIDTH / 2;
  private readonly baseY = GAME_WORLD_HEIGHT / 2;
  private attackCooldowns = new Map<string, number>();

  public reset(): void {
    this.attackCooldowns.clear();
  }

  public grantExp(
    player: GamePlayerState,
    amount: number,
    config: ZombieGameConfig,
    emitEffect: (fx: VisualEffectEvent) => void
  ): void {
    if (player.level >= config.maxLevel) {
      player.score += Math.floor(amount / 4);
      return;
    }
    player.exp += amount;
    player.score += Math.floor(amount / 2);
    player.contribution = (player.contribution ?? 0) + Math.floor(amount / 2);

    const needed = player.level * 100;
    if (player.exp >= needed) {
      player.exp -= needed;
      player.level = Math.min(config.maxLevel, player.level + 1);
      player.maxHp += 20;
      player.hp = Math.min(player.maxHp, player.hp + 40);
      player.power += 5;
      emitEffect({
        id: `fx-${Date.now()}-${Math.random()}`,
        type: 'level_up',
        x: player.x,
        y: player.y,
        username: player.username,
        timestamp: Date.now(),
      });
    }
  }

  private getAttackRange(style: AttackStyle | undefined): number {
    if (style === 'ranged') return 185;
    if (style === 'magic') return 165;
    return 85;
  }

  public updateSurvivorsCombat(
    dtMs: number,
    players: Map<string, GamePlayerState>,
    zombies: Map<string, ZombieState>,
    toxicZones: ToxicZoneState[],
    config: ZombieGameConfig,
    emitEffect: (fx: VisualEffectEvent) => void
  ): void {
    const dt = dtMs / 1000;
    const now = Date.now();

    // Spatial hash grid for O(1) nearby zombie lookup (scales cleanly to 100 survivors)
    const grid = new Map<string, ZombieState[]>();
    for (const z of zombies.values()) {
      const key = `${Math.floor(z.x / this.cellSize)},${Math.floor(z.y / this.cellSize)}`;
      const bucket = grid.get(key);
      if (bucket) bucket.push(z);
      else grid.set(key, [z]);
    }

    for (const p of players.values()) {
      if (!p.alive) continue;

      for (const tz of toxicZones) {
        if (Math.hypot(p.x - tz.x, p.y - tz.y) <= tz.radius) {
          p.hp -= 12 * dt;
        }
      }
      if (p.hp <= 0) {
        p.hp = 0;
        p.alive = false;
        continue;
      }

      // Query 3x3 cells around survivor first; fallback to full scan only if empty
      const cx = Math.floor(p.x / this.cellSize);
      const cy = Math.floor(p.y / this.cellSize);
      let nearest: ZombieState | null = null;
      let minDist = Infinity;

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = grid.get(`${cx + dx},${cy + dy}`);
          if (!bucket) continue;
          for (const z of bucket) {
            const d = Math.hypot(z.x - p.x, z.y - p.y);
            if (d < minDist) {
              minDist = d;
              nearest = z;
            }
          }
        }
      }

      if (!nearest && zombies.size > 0) {
        for (const z of zombies.values()) {
          const d = Math.hypot(z.x - p.x, z.y - p.y);
          if (d < minDist) {
            minDist = d;
            nearest = z;
          }
        }
      }

      if (nearest) {
        const range = this.getAttackRange(p.attackStyle);
        if (minDist > range) {
          p.x += ((nearest.x - p.x) / minDist) * p.speed * dt;
          p.y += ((nearest.y - p.y) / minDist) * p.speed * dt;
        } else {
          const lastAtk = this.attackCooldowns.get(p.userId) ?? 0;
          if (now - lastAtk >= 550) {
            this.attackCooldowns.set(p.userId, now);
            p.lastAttackAt = now;
            nearest.hp -= p.power;
            p.damageDealt = (p.damageDealt ?? 0) + p.power;
            p.contribution = (p.contribution ?? 0) + Math.round(p.power * 0.4);

            if (nearest.hp <= 0) {
              zombies.delete(nearest.id);
              p.kills += 1;
              p.score += 15;
              p.contribution = (p.contribution ?? 0) + 20;
              this.grantExp(p, 25, config, emitEffect);
              if (nearest.type === 'toxic') {
                toxicZones.push({
                  id: `tz-${now}-${Math.random()}`,
                  x: nearest.x,
                  y: nearest.y,
                  radius: 65,
                  expiresAt: now + 4500,
                });
              }
            }
          }
        }
      } else {
        const dBase = Math.hypot(this.baseX - p.x, this.baseY - p.y);
        if (dBase > 180) {
          p.x += ((this.baseX - p.x) / dBase) * p.speed * dt;
          p.y += ((this.baseY - p.y) / dBase) * p.speed * dt;
        }
      }
    }
  }
}
