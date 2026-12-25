/**
 * Âm thanh Territory War tổng hợp bằng Web Audio API - không cần tệp âm thanh
 * (tránh tài nguyên bản quyền). Mặc định tắt; người dùng bật bằng nút loa.
 */
export type TerritorySound = "ball" | "bomb" | "lightning" | "boost" | "clear" | "countdown" | "win";

class TerritoryAudio {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private lastPlayed: Partial<Record<TerritorySound, number>> = {};

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(value: boolean): void {
    this.enabled = value;
    if (!value) return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    void this.ctx?.resume();
  }

  play(sound: TerritorySound, detail?: number): void {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    const throttle = sound === "ball" ? 90 : sound === "countdown" ? 120 : 40;
    if (now - (this.lastPlayed[sound] ?? 0) < throttle) return;
    this.lastPlayed[sound] = now;

    switch (sound) {
      case "ball":
        this.tone(520 + Math.random() * 180, 0.055, "triangle", 0.018, 0, 780);
        break;
      case "bomb":
        this.tone(150, 0.32, "sine", 0.14, 0, 38);
        this.tone(70, 0.22, "square", 0.05, 0.02, 30);
        break;
      case "lightning":
        this.tone(1600, 0.16, "sawtooth", 0.05, 0, 220);
        this.tone(90, 0.2, "square", 0.06, 0.01, 40);
        break;
      case "boost":
        this.tone(320, 0.22, "sawtooth", 0.03, 0, 980);
        break;
      case "clear":
        this.tone(880, 0.5, "sine", 0.05, 0, 110);
        break;
      case "countdown": {
        const urgent = (detail ?? 10) <= 3;
        this.tone(urgent ? 980 : 560, urgent ? 0.12 : 0.08, urgent ? "square" : "sine", urgent ? 0.045 : 0.03);
        break;
      }
      case "win":
        [523, 659, 784, 1047].forEach((freq, i) => this.tone(freq, 0.28, "triangle", 0.055, i * 0.11));
        break;
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, volume: number, delay = 0, endFreq?: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }
}

export const territoryAudio = new TerritoryAudio();
