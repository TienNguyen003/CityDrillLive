import type { SpinPhase, SpinRoundPublic, SpinTopPublic } from "@vlg/shared";

export const Phase = {
  WAITING: "waiting",
  COUNTDOWN: "countdown",
  BATTLE: "battle",
  FINAL_BATTLE: "final_battle",
  VICTORY: "victory",
  RESULTS: "results",
  RESET: "reset",
} as const satisfies Record<string, SpinPhase>;

export const PHASE_LABELS: Record<SpinPhase, string> = {
  waiting: "Đang chờ người chơi",
  countdown: "Chuẩn bị chiến đấu",
  battle: "ĐẤU TRƯỜNG BÙNG NỔ",
  final_battle: "TRẬN CHIẾN CUỐI",
  victory: "Nhà vô địch",
  results: "Kết quả",
  reset: "Làm mới đấu trường",
};

export const VICTORY_SECONDS = 6.0;

export class RoundManager {
  public cfg: Record<string, unknown>;
  public phase: SpinPhase = "waiting";
  public phaseStarted: number;
  public roundNo = 1;
  public isFinal = false;
  public winner: SpinTopPublic | null = null;

  constructor(cfg: Record<string, unknown>, now: number) {
    this.cfg = cfg;
    this.phaseStarted = now;
  }

  public applyConfig(cfg: Record<string, unknown>): void {
    this.cfg = cfg;
  }

  public setPhase(phase: SpinPhase, now: number): void {
    this.phase = phase;
    this.phaseStarted = now;
    if (phase === "final_battle") this.isFinal = true;
    if (phase === "reset") this.isFinal = false;
  }

  public elapsed(now: number): number {
    return Math.max(0, now - this.phaseStarted);
  }

  public duration(): number | null {
    const cfg = this.cfg;
    const num = (key: string, fallback: number) => Number(cfg[key] ?? fallback);
    switch (this.phase) {
      case "waiting":
        return num("wait_seconds", 25);
      case "countdown":
        return num("countdown_seconds", 5);
      case "battle":
        return num("battle_max_seconds", 90);
      case "final_battle":
        return num("final_battle_seconds", 45);
      case "victory":
        return VICTORY_SECONDS;
      case "results":
        return num("results_seconds", 12);
      case "reset":
        return num("break_seconds", 8);
      default:
        return null;
    }
  }

  public timeLeft(now: number): number | null {
    const duration = this.duration();
    if (duration === null) return null;
    return Math.max(0, duration - this.elapsed(now));
  }

  public inBattle(): boolean {
    return this.phase === "battle" || this.phase === "final_battle";
  }

  public countdownValue(now: number): number | null {
    if (this.phase !== "countdown") return null;
    const left = this.timeLeft(now) ?? 0;
    if (left <= 0) return null;
    return Math.max(1, Math.trunc(left + 0.999));
  }

  public toPublic(now: number): SpinRoundPublic {
    const timeLeft = this.timeLeft(now);
    return {
      number: this.roundNo,
      phase: this.phase,
      label: PHASE_LABELS[this.phase] ?? this.phase,
      is_final: this.isFinal,
      time_left: timeLeft === null ? null : Math.round(timeLeft * 10) / 10,
      countdown: this.countdownValue(now),
      winner: this.winner,
    };
  }
}
