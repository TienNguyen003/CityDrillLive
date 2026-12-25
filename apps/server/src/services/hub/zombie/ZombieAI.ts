import { GAME_WORLD_HEIGHT, GAME_WORLD_WIDTH } from "@vlg/shared";
import {
  GamePlayerState,
  ZombieGameConfig,
  ZombieState,
  ZombieType,
} from "@vlg/shared";

export class ZombieAI {
  private readonly baseX = GAME_WORLD_WIDTH / 2;
  private readonly baseY = GAME_WORLD_HEIGHT / 2;
  private attackCooldowns = new Map<string, number>();

  public reset(): void {
    this.attackCooldowns.clear();
  }

  public createZombie(type: ZombieType, wave: number, config: ZombieGameConfig): ZombieState {
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = Math.random() * GAME_WORLD_WIDTH;
      y = 24;
    } else if (edge === 1) {
      x = GAME_WORLD_WIDTH - 24;
      y = Math.random() * GAME_WORLD_HEIGHT;
    } else if (edge === 2) {
      x = Math.random() * GAME_WORLD_WIDTH;
      y = GAME_WORLD_HEIGHT - 24;
    } else {
      x = 24;
      y = Math.random() * GAME_WORLD_HEIGHT;
    }

    // Capped scaling so game stays balanced past wave 15
    const cappedWave = Math.min(wave, 25);
    const scale = 1 + (cappedWave - 1) * 0.14;

    const baseStats: Record<ZombieType, { hp: number; speed: number; damage: number }> = {
      normal: { hp: 60, speed: 55, damage: 12 },
      fast: { hp: 42, speed: 108, damage: 10 },
      tank: { hp: 190, speed: 40, damage: 22 },
      elite: { hp: 240, speed: 58, damage: 26 },
      toxic: { hp: 85, speed: 52, damage: 15 },
      giant: { hp: 280, speed: 36, damage: 30 },
      boss: { hp: 900, speed: 44, damage: 45 },
    };

    const s = baseStats[type];
    const id = `z-${type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const maxHp = Math.round(s.hp * scale * config.zombieHpMult);

    return {
      id,
      type,
      x,
      y,
      hp: maxHp,
      maxHp,
      speed: s.speed * config.zombieSpeedMult,
      damage: s.damage * config.zombieDamageMult,
    };
  }

  public updateZombies(
    dtMs: number,
    zombies: Map<string, ZombieState>,
    players: Map<string, GamePlayerState>,
    onDamageBase: (dmg: number) => void
  ): void {
    const dt = dtMs / 1000;
    const now = Date.now();

    for (const z of zombies.values()) {
      let targetX = this.baseX;
      let targetY = this.baseY;
      let targetPlayer: GamePlayerState | null = null;
      let minDist = Math.hypot(this.baseX - z.x, this.baseY - z.y);

      for (const p of players.values()) {
        if (!p.alive) continue;
        const d = Math.hypot(p.x - z.x, p.y - z.y);
        if (d < minDist) {
          minDist = d;
          targetX = p.x;
          targetY = p.y;
          targetPlayer = p;
        }
      }

      if (minDist > 34) {
        z.x += ((targetX - z.x) / minDist) * z.speed * dt;
        z.y += ((targetY - z.y) / minDist) * z.speed * dt;
      } else {
        const lastAtk = this.attackCooldowns.get(z.id) ?? 0;
        if (now - lastAtk >= 800) {
          this.attackCooldowns.set(z.id, now);
          z.lastAttackAt = now;
          if (targetPlayer) {
            targetPlayer.hp -= z.damage;
            if (targetPlayer.hp <= 0) {
              targetPlayer.hp = 0;
              targetPlayer.alive = false;
            }
          } else {
            onDamageBase(z.damage);
          }
        }
      }
    }

    this.separate(zombies);
  }

  /** Simple boids-style separation so the horde surrounds the base instead of stacking on one pixel. */
  private separate(zombies: Map<string, ZombieState>): void {
    const list = Array.from(zombies.values());
    const minDist = 30;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < minDist) {
          const push = ((minDist - d) / d) * 0.5;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
      a.x = Math.max(16, Math.min(GAME_WORLD_WIDTH - 16, a.x));
      a.y = Math.max(16, Math.min(GAME_WORLD_HEIGHT - 16, a.y));
    }
  }
}
