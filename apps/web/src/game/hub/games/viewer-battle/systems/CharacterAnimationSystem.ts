import Phaser from 'phaser';
import { BattleAssetManager } from '../managers/BattleAssetManager';

export class CharacterAnimationSystem {
  public registerAll(scene: Phaser.Scene): void {
    BattleAssetManager.createAnimations(scene);
  }
}
