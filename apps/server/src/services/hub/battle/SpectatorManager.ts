import { BattleSubMode } from "@vlg/shared";
import { CharacterManager } from './CharacterManager.js';
import { MatchManager } from './MatchManager.js';
import { SafeZoneManager } from './SafeZoneManager.js';
import { BattlePlayerRuntime } from './types/index.js';

export class SpectatorManager {
  public allowRevive = false;

  public setAllowRevive(allow: boolean): void {
    this.allowRevive = allow;
  }

  public canRevive(subMode: BattleSubMode): boolean {
    if (subMode === 'last-man-standing') return this.allowRevive;
    return true;
  }

  public revivePlayer(params: {
    userId: string;
    subMode: BattleSubMode;
    characterManager: CharacterManager;
    matchManager: MatchManager;
    safeZoneManager: SafeZoneManager;
    force?: boolean;
  }): BattlePlayerRuntime | null {
    const { userId, subMode, characterManager, matchManager, safeZoneManager, force = false } = params;
    if (!force && !this.canRevive(subMode)) return null;

    const player = characterManager.get(userId);
    if (!player || player.alive) return null;

    const sz = safeZoneManager.getState();
    const spawn = matchManager.findSafeSpawnPoint(
      characterManager.getAll(),
      sz.radius,
      sz.x,
      sz.y
    );

    player.alive = true;
    player.aiState = 'SEARCH_TARGET';
    player.hp = Math.round(player.maxHp * 0.75);
    player.x = spawn.x;
    player.y = spawn.y;
    player.shieldUntil = Date.now() + 2500;
    player.shieldHp = 40;
    return player;
  }
}
