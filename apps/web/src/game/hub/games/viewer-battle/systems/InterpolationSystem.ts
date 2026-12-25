import { GamePlayerState } from "@vlg/shared";
import { BattleCharacter } from '../entities/BattleCharacter';

export class InterpolationSystem {
  private targets = new Map<string, { x: number; y: number; state: GamePlayerState }>();

  public setTargets(players: GamePlayerState[]): void {
    const activeIds = new Set<string>();
    for (const p of players) {
      activeIds.add(p.userId);
      this.targets.set(p.userId, { x: p.x, y: p.y, state: p });
    }
    for (const id of this.targets.keys()) {
      if (!activeIds.has(id)) {
        this.targets.delete(id);
      }
    }
  }

  public step(entities: Map<string, BattleCharacter>, lerpFactor = 0.28): void {
    for (const [id, ent] of entities.entries()) {
      const t = this.targets.get(id);
      if (!t) continue;
      ent.container.x += (t.x - ent.container.x) * lerpFactor;
      ent.container.y += (t.y - ent.container.y) * lerpFactor;
      ent.container.setDepth(Math.round(ent.container.y));
    }
  }
}
