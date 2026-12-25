import Phaser from 'phaser';
import { BATTLE_WORLD_HEIGHT, BATTLE_WORLD_WIDTH } from './config/battleConfig';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { SpectatorScene } from './scenes/SpectatorScene';
import { UIScene } from './scenes/UIScene';
import { VictoryScene } from './scenes/VictoryScene';

export function createViewerBattleGame(
  parent: HTMLElement,
  layoutMode: 'desktop' | 'portrait' = 'portrait'
): Phaser.Game {
  const isDesktop = layoutMode === 'desktop';
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: isDesktop ? parent.clientWidth || 1280 : BATTLE_WORLD_WIDTH,
    height: isDesktop ? parent.clientHeight || 720 : BATTLE_WORLD_HEIGHT,
    backgroundColor: '#020617',
    pixelArt: true,
    scale: {
      mode: isDesktop ? Phaser.Scale.RESIZE : Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, PreloadScene, BattleScene, UIScene, VictoryScene, SpectatorScene],
  });

  return game;
}

export { BattleScene, UIScene, VictoryScene };
