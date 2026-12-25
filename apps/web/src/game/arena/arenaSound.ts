/**
 * Âm thanh tổng hợp bằng WebAudio - không cần tệp asset, không phụ thuộc mạng.
 * Trình duyệt chỉ cho phát sau một thao tác của người dùng nên hook sẽ resume
 * context ở lần bấm đầu tiên.
 */

let ctx: AudioContext | null = null;

const context = (): AudioContext | null => {
  if (typeof window === "undefined") return null;
  const ctor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctor) return null;
  ctx ??= new ctor();
  return ctx;
};

export const resumeArenaAudio = (): void => {
  const audio = context();
  if (audio && audio.state === "suspended") void audio.resume();
};

const tone = (
  freq: number,
  duration: number,
  options: { type?: OscillatorType; gain?: number; delay?: number } = {},
): void => {
  const audio = context();
  if (!audio || audio.state !== "running") return;
  const { type = "sine", gain = 0.05, delay = 0 } = options;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
};

export const playCaptureSound = (): void => {
  tone(523.25, 0.18, { type: "triangle", gain: 0.06 });
  tone(783.99, 0.3, { type: "triangle", gain: 0.05, delay: 0.12 });
};

export const playGiftSound = (tier: number): void => {
  const notes = tier >= 4 ? [523.25, 659.25, 783.99, 1046.5] : tier >= 3 ? [523.25, 659.25, 783.99] : [659.25, 783.99];
  notes.forEach((note, index) => tone(note, 0.22, { type: "sine", gain: 0.05, delay: index * 0.08 }));
};

export const playCountdownSound = (): void => {
  tone(880, 0.08, { type: "square", gain: 0.025 });
};
