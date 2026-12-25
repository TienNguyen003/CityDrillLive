/* Procedural WebAudio SFX -- no external sound assets required. */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this._last = {};
    this._gestureBound = false;
    this._tickAt = 0;
  }

  _bindGesture() {
    if (this._gestureBound) return;
    this._gestureBound = true;
    const resume = () => {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    };
    window.addEventListener('pointerdown', resume);
    window.addEventListener('keydown', resume);
    window.addEventListener('touchstart', resume);
  }

  ensure() {
    if (!this.enabled) return false;
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.master = null;
    }
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) {
        this.enabled = false;
        return false;
      }
      try {
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.32;
        this.master.connect(this.ctx.destination);
      } catch (err) {
        console.warn('[audio] could not create AudioContext', err);
        this.enabled = false;
        return false;
      }
      this._bindGesture();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx.state !== 'closed';
  }

  /* Called from the render loop: keeps the context alive across rounds. */
  tick(dt) {
    this._tickAt += dt;
    if (this._tickAt < 1.0) return;
    this._tickAt = 0;
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  _gate(name, minMs) {
    const now = performance.now();
    if (now - (this._last[name] || 0) < minMs) return false;
    this._last[name] = now;
    return true;
  }

  _osc(type, freq, start, duration, gain = 0.4, freqEnd = null) {
    try {
      const t = this.ctx.currentTime + start;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + duration);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(g);
      g.connect(this.master);
      osc.onended = () => {
        try { g.disconnect(); } catch { /* already gone */ }
      };
      osc.start(t);
      osc.stop(t + duration + 0.03);
    } catch (err) {
      console.warn('[audio] osc failed', err);
    }
  }

  _noise(start, duration, gain = 0.3, filterFreq = 1800) {
    try {
      const t = this.ctx.currentTime + start;
      const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.onended = () => {
        try { g.disconnect(); } catch { /* already gone */ }
      };
      src.start(t);
    } catch (err) {
      console.warn('[audio] noise failed', err);
    }
  }

  hit(crit = false) {
    if (!this._gate('hit', 40) || !this.ensure()) return;
    this._noise(0, 0.12, crit ? 0.45 : 0.28, crit ? 3200 : 1800);
    this._osc('triangle', crit ? 520 : 320, 0, 0.1, 0.22, 140);
  }

  knockout() {
    if (!this._gate('knockout', 150) || !this.ensure()) return;
    this._noise(0, 0.4, 0.45, 900);
    this._osc('sawtooth', 180, 0, 0.5, 0.28, 40);
  }

  gift() {
    if (!this._gate('gift', 120) || !this.ensure()) return;
    this._osc('sine', 660, 0, 0.12, 0.18);
    this._osc('sine', 990, 0.08, 0.16, 0.16);
  }

  battle() {
    if (!this.ensure()) return;
    this._osc('sawtooth', 110, 0, 0.5, 0.22, 440);
    this._noise(0, 0.3, 0.22, 2400);
  }

  countdown() {
    if (!this._gate('countdown', 90) || !this.ensure()) return;
    this._osc('square', 440, 0, 0.07, 0.1);
  }

  victory() {
    if (!this.ensure()) return;
    [523, 659, 784, 1046].forEach((freq, i) => this._osc('triangle', freq, i * 0.12, 0.28, 0.2));
  }
}
