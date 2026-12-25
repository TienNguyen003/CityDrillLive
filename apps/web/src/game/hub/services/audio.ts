class SoundManager {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playTone(freq: number, duration = 0.15, type: OscillatorType = 'sine', gainVal = 0.12): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  public playExplosion(): void {
    this.playTone(110, 0.25, 'sawtooth', 0.16);
    setTimeout(() => this.playTone(75, 0.2, 'square', 0.12), 50);
  }

  public playLevelUp(): void {
    this.playTone(523.25, 0.1, 'triangle', 0.12);
    setTimeout(() => this.playTone(659.25, 0.1, 'triangle', 0.12), 80);
    setTimeout(() => this.playTone(783.99, 0.18, 'triangle', 0.14), 160);
  }

  public playGift(): void {
    this.playTone(587.33, 0.1, 'sine', 0.12);
    setTimeout(() => this.playTone(880, 0.18, 'sine', 0.14), 90);
  }

  public playBoss(): void {
    this.playTone(130, 0.35, 'sawtooth', 0.18);
    setTimeout(() => this.playTone(98, 0.45, 'sawtooth', 0.18), 180);
  }
}

export const soundManager = new SoundManager();
