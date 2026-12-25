import { soundManager } from '../../../services/audio';

export class BattleAudioManager {
  public masterVolume = 0.8;
  public sfxEnabled = true;
  private lastPlayedAt = new Map<string, number>();

  public play(sound: 'attack' | 'skill' | 'explosion' | 'levelup' | 'boss' | 'gift' | 'victory'): void {
    if (!this.sfxEnabled || !soundManager.enabled) return;

    // Throttle concurrent identical sounds (min 90ms gap)
    const now = performance.now();
    const prev = this.lastPlayedAt.get(sound) ?? 0;
    if (now - prev < 90) return;
    this.lastPlayedAt.set(sound, now);

    switch (sound) {
      case 'explosion':
        soundManager.playExplosion();
        break;
      case 'levelup':
        soundManager.playLevelUp();
        break;
      case 'boss':
        soundManager.playBoss();
        break;
      case 'gift':
      case 'victory':
        soundManager.playGift();
        break;
      default:
        soundManager.playGift();
        break;
    }
  }
}

export const battleAudioManager = new BattleAudioManager();
