import { ZombieGameConfig, ZombieType } from "@vlg/shared";

export class WaveService {
  public wave = 1;
  public remainingToSpawn = 10;
  public spawnCooldownMs = 0;
  public betweenWaveTimerMs = 0;

  public reset(): void {
    this.wave = 1;
    this.remainingToSpawn = 10;
    this.spawnCooldownMs = 0;
    this.betweenWaveTimerMs = 0;
  }

  public setWave(wave: number): void {
    this.wave = Math.max(1, wave);
    this.remainingToSpawn = Math.min(90, 10 + this.wave * 4);
    this.betweenWaveTimerMs = 0;
  }

  public pickZombieTypeForWave(): ZombieType {
    const roll = Math.random();
    if (this.wave >= 3 && roll < 0.25) return 'fast';
    if (this.wave >= 4 && roll < 0.38) return 'toxic';
    if (this.wave >= 5 && roll < 0.5) return 'tank';
    if (this.wave >= 7 && roll < 0.6) return 'elite';
    if (this.wave >= 8 && roll < 0.68) return 'giant';
    return 'normal';
  }

  public tickSpawning(
    dtMs: number,
    activeZombies: number,
    maxZombies: number,
    config: ZombieGameConfig,
    spawnOne: (type: ZombieType) => void,
    onWaveAdvance: (newWave: number) => void,
    onVictory: () => void
  ): void {
    if (this.betweenWaveTimerMs > 0) {
      this.betweenWaveTimerMs -= dtMs;
      return;
    }

    this.spawnCooldownMs -= dtMs;
    if (this.remainingToSpawn > 0 && this.spawnCooldownMs <= 0 && activeZombies < maxZombies) {
      spawnOne(this.pickZombieTypeForWave());
      this.remainingToSpawn -= 1;
      const baseInterval = Math.max(220, 1200 - this.wave * 65);
      this.spawnCooldownMs = baseInterval / Math.max(0.25, config.spawnRateMult);
    }

    if (this.remainingToSpawn <= 0 && activeZombies === 0) {
      if (this.wave >= config.targetWaves) {
        onVictory();
        return;
      }
      this.wave += 1;
      this.remainingToSpawn = Math.min(90, 10 + this.wave * 4);
      this.betweenWaveTimerMs = config.waveIntervalMs;
      if (this.wave % 5 === 0) {
        spawnOne('boss');
      }
      onWaveAdvance(this.wave);
    }
  }
}
