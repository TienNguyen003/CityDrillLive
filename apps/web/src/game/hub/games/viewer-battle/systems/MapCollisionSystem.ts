import { BattleMapId } from "@vlg/shared";
import { BATTLE_WORLD_HEIGHT, BATTLE_WORLD_WIDTH } from '../config/battleConfig';

export class MapCollisionSystem {
  public mapId: BattleMapId = 'fantasy-forest';

  public isInsideBounds(x: number, y: number, padding = 32): boolean {
    return (
      x >= padding &&
      x <= BATTLE_WORLD_WIDTH - padding &&
      y >= padding &&
      y <= BATTLE_WORLD_HEIGHT - padding
    );
  }
}
