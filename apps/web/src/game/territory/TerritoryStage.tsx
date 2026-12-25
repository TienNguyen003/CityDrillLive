import { useEffect, useRef } from "react";
import { Crown, Flame, MessageSquareHeart, Pause, Radio, Sparkles, Trophy, Users, Zap } from "lucide-react";
import { formatDuration, formatNumber } from "@vlg/shared";
import type { TerritoryFrame, TerritoryInit, TerritorySnapshot, TerritoryTeamRuntime } from "@vlg/shared";
import { cx } from "../../lib/cx";
import { AmbientParticles } from "../battle/Celebration";
import { TerritoryCanvas, TeamBadge, ViewerAvatar } from "./TerritoryCanvas";

const ROW_HEIGHT = 49;

export const TerritoryStage = ({
  snapshot,
  init,
  subscribe,
}: {
  snapshot: TerritorySnapshot;
  init: TerritoryInit | null;
  subscribe: (listener: (frame: TerritoryFrame) => void) => () => void;
}) => {
  const teams = [...snapshot.teams].sort((a, b) => a.rank - b.rank);
  const running = snapshot.status === "running";
  const paintedPct = snapshot.totals.paintedPct;
  const holdTeam = snapshot.teams.find((t) => t.id === snapshot.holdTeamId) ?? null;
  const winnerTeam = snapshot.teams.find((t) => t.id === snapshot.winnerTeamId) ?? null;
  const holdSeconds = Math.ceil(snapshot.holdRemainingMs / 1000);
  const nextRoundSeconds = Math.ceil(snapshot.nextRoundInMs / 1000);

  return (
    <div className="relative h-[1080px] w-[1920px] overflow-hidden bg-ink-950 font-sans text-rice">
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.022) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.022) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
        <AmbientParticles intensity="normal" />
        <div className="absolute -left-40 top-0 h-[520px] w-[520px] animate-pulse-slow rounded-full bg-radial-red blur-3xl" />
        <div className="absolute -right-32 top-40 h-[560px] w-[560px] animate-float rounded-full bg-radial-gold blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[420px] w-[720px] animate-pulse-slow rounded-full bg-radial-jade blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_25%,rgba(6,8,15,0.88)_100%)]" />
      </div>

      {/* ---------------- Header ---------------- */}
      <header className="relative flex h-[120px] items-center justify-between px-10">
        <div className="flex items-center gap-4">
          <div className="relative flex h-[62px] w-[62px] items-center justify-center rounded-2xl border border-gold-400/40 bg-ink-900 shadow-glow-gold">
            <Flame className="h-7 w-7 text-gold-300" />
            <span className="absolute -bottom-2 rounded-full border border-gold-400/40 bg-ink-950 px-2 py-0.5 text-[8px] font-bold tracking-[0.2em] text-gold-300">
              TW
            </span>
          </div>
          <div>
            <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight text-gradient-gold">
              TERRITORY WAR
            </h1>
            <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.42em] text-rice/40">
              Việt Nam · Tranh lãnh thổ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-5 rounded-2xl border border-white/[0.07] bg-ink-900/60 px-6 py-2.5 backdrop-blur">
          <span
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${
              running
                ? "border-lacquer-500/40 bg-lacquer-600/15 text-lacquer-300"
                : "border-gold-400/30 bg-gold-400/10 text-gold-200"
            }`}
          >
            {running ? <Radio className="h-3.5 w-3.5 animate-pulse" /> : <Pause className="h-3.5 w-3.5" />}
            {running ? "Live" : snapshot.status === "paused" ? "Tạm dừng" : "Chờ"}
          </span>
          <div className="text-center">
            <p className="text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">Thời gian ván</p>
            <p className="tabular text-[26px] font-extrabold leading-tight text-rice/90">
              {formatDuration(snapshot.elapsedSec)}
            </p>
          </div>
          <div className="h-10 w-px bg-white/10" />
          <div className="text-center">
            <p className="text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">Diện tích đã tô</p>
            <p className="tabular text-[26px] font-extrabold leading-tight text-jade-300">{paintedPct.toFixed(1)}%</p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <span className="chip-gold text-[10px] uppercase tracking-[0.16em]">
              {snapshot.edition === "provinces" ? "Tỉnh thành" : "Quốc gia"}
            </span>
            <span className="chip-jade text-[10px] uppercase tracking-[0.16em]">
              {snapshot.spawnMode === "tactical" ? "Tactical" : "Chaos"}
            </span>
            <span className="chip text-[10px] uppercase tracking-[0.16em]">Ván {snapshot.roundNo || 1}</span>
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-rice/35">
            <Users className="h-3.5 w-3.5" />
            {snapshot.teams.length} đội · {formatNumber(snapshot.totals.viewers)} khán giả ·{" "}
            {formatNumber(snapshot.totals.ballsSpawned)} bóng
          </p>
        </div>
      </header>

      {/* ---------------- Sân + bảng xếp hạng ---------------- */}
      <main className="relative flex gap-6 px-10">
        <div className="relative h-[729px] w-[1296px] overflow-hidden rounded-2xl border border-gold-400/15 bg-ink-900 shadow-panel">
          <TerritoryCanvas
            init={init}
            teams={snapshot.teams}
            config={snapshot.config}
            edition={snapshot.edition}
            subscribe={subscribe}
          />
          {teams.map((team) =>
            team.labelX !== null && team.labelY !== null ? (
              <div
                key={team.id}
                className="pointer-events-none absolute z-[3] -translate-x-1/2 -translate-y-1/2 select-none font-display text-[42px] font-black tracking-[0.08em] transition-all duration-700 ease-out"
                style={{
                  left: `${team.labelX * 100}%`,
                  top: `${team.labelY * 100}%`,
                  color: team.color,
                  opacity: 0.35,
                  textShadow: "0 2px 18px rgba(0,0,0,0.55)",
                }}
              >
                {team.code}
              </div>
            ) : null,
          )}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4">
            <span className="flex items-center gap-2 rounded-full border border-white/10 bg-ink-950/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-rice/50 backdrop-blur">
              <Zap className="h-3 w-3 text-gold-300" /> Sân tranh lãnh thổ
            </span>
            <span className="rounded-full border border-white/10 bg-ink-950/70 px-3 py-1.5 text-[10px] font-semibold text-rice/45 backdrop-blur">
              Lưới {snapshot.config?.gridWidth ?? 192}×{snapshot.config?.gridHeight ?? 108}
            </span>
          </div>
          {running && !init && (
            <div className="absolute inset-0 flex items-center justify-center bg-ink-950/70">
              <p className="animate-pulse text-xs uppercase tracking-[0.2em] text-rice/40">Đang nhận dữ liệu sân...</p>
            </div>
          )}

          {holdTeam && running && (
            <>
              <div
                className="pointer-events-none absolute inset-0 z-10 animate-pulse rounded-2xl border-[3px]"
                style={{ borderColor: `${holdTeam.color}cc` }}
              />
              <div
                className="pointer-events-none absolute left-1/2 top-[70px] z-10 -translate-x-1/2 rounded-2xl border px-7 py-3 text-center backdrop-blur"
                style={{
                  borderColor: `${holdTeam.color}88`,
                  background: `linear-gradient(180deg, ${holdTeam.color}33, rgba(6,8,15,0.88))`,
                  boxShadow: `0 0 40px ${holdTeam.color}44`,
                }}
              >
                <p className="text-[10px] font-black uppercase tracking-[0.42em]" style={{ color: holdTeam.color }}>
                  Sắp thắng
                </p>
                <div className="mt-1 flex items-center justify-center gap-3">
                  <TeamBadge team={holdTeam} size={32} />
                  <span className="font-display text-xl font-semibold text-rice">{holdTeam.name}</span>
                  <span className="tabular text-4xl font-black" style={{ color: holdTeam.color }}>
                    {holdSeconds}
                  </span>
                  <span className="text-xs text-rice/40">giây</span>
                </div>
                <p className="mt-0.5 text-[10px] text-rice/45">Các đội khác phản công ngay!</p>
              </div>
            </>
          )}

          {snapshot.topViewers.length > 0 && snapshot.status !== "finished" && (
            <div className="pointer-events-none absolute bottom-4 right-4 z-[5] w-[336px] rounded-xl border border-white/10 bg-ink-950/80 p-3 backdrop-blur">
              <p className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.22em] text-rice/35">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3 w-3" /> Top đóng góp
                </span>
                <span>ô đã tô</span>
              </p>
              <ul className="mt-2 space-y-1.5">
                {snapshot.topViewers.slice(0, 5).map((viewer, i) => (
                  <li key={`${viewer.name}-${i}`} className="flex items-center gap-2">
                    <span className="w-3 text-[10px] font-bold text-gold-300">{i + 1}</span>
                    <ViewerAvatar name={viewer.name} avatar={viewer.avatar} color={viewer.teamColor} size={20} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] leading-tight text-rice/70">{viewer.name}</span>
                      <span className="block truncate text-[8px] uppercase leading-tight tracking-[0.12em] text-rice/30">
                        {viewer.title}
                      </span>
                    </span>
                    <span
                      className="rounded px-1 py-0.5 text-[8.5px] font-bold"
                      style={{ background: `${viewer.teamColor}22`, color: viewer.teamColor }}
                    >
                      {viewer.teamCode}
                    </span>
                    <span className="tabular w-12 text-right text-[10px] text-rice/45">{formatNumber(viewer.cells)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {snapshot.status === "paused" && (
            <div className="absolute inset-0 flex items-center justify-center bg-ink-950/55 backdrop-blur-[2px]">
              <div className="rounded-2xl border border-gold-400/25 bg-ink-900/90 px-10 py-7 text-center shadow-panel">
                <Pause className="mx-auto h-7 w-7 text-gold-300" />
                <p className="mt-3 font-display text-2xl font-semibold text-rice">Tạm dừng</p>
                <p className="mt-1 text-xs text-rice/40">Điều khiển ở bảng phía dưới sân khấu.</p>
              </div>
            </div>
          )}

          {snapshot.status === "finished" && winnerTeam && (
            <div className="absolute inset-0 z-20 flex items-center justify-center overflow-hidden bg-ink-950/75 backdrop-blur-sm">
              <VictoryConfetti />
              <div
                className="w-[600px] animate-rise-in rounded-3xl border-2 p-7 text-center shadow-panel"
                style={{
                  borderColor: `${winnerTeam.color}77`,
                  background: `radial-gradient(circle at 50% 0%, ${winnerTeam.color}33, rgba(10,14,24,0.97) 62%)`,
                }}
              >
                <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
                  <span
                    className="absolute inset-0 animate-pulse rounded-full border"
                    style={{ borderColor: `${winnerTeam.color}66`, boxShadow: `0 0 30px ${winnerTeam.color}55` }}
                  />
                  <Trophy className="h-8 w-8" style={{ color: winnerTeam.color }} />
                </div>
                <p className="mt-2 text-[10px] font-black uppercase tracking-[0.4em] text-rice/40">
                  Chiến thắng ván {snapshot.roundNo}
                </p>
                <div className="mt-3 flex items-center justify-center gap-4">
                  <TeamBadge team={winnerTeam} size={52} />
                  <div className="text-left">
                    <p className="font-display text-3xl font-semibold text-rice">{winnerTeam.name}</p>
                    <p className="text-xs" style={{ color: winnerTeam.color }}>
                      {winnerTeam.pct.toFixed(1)}% lãnh thổ · {winnerTeam.roundWins} ván thắng
                    </p>
                  </div>
                </div>
                <div className="mt-5 rounded-xl border border-white/10 bg-ink-950/60 p-3 text-left">
                  <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-rice/35">Top đóng góp ván này</p>
                  {snapshot.roundTopViewers.length === 0 ? (
                    <p className="mt-1.5 text-[11px] text-rice/30">Không có dữ liệu viewer.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {snapshot.roundTopViewers.map((viewer, i) => (
                        <li key={`${viewer.name}-${i}`} className="flex items-center gap-2 text-[12px]">
                          <span className="w-4 text-center font-bold text-gold-300">{i + 1}</span>
                          <ViewerAvatar name={viewer.name} avatar={viewer.avatar} color={viewer.teamColor} size={18} />
                          <span className="min-w-0 flex-1 truncate text-rice/70">{viewer.name}</span>
                          <span className="shrink-0 rounded border border-gold-400/20 bg-gold-400/5 px-1.5 py-0.5 text-[8.5px] uppercase tracking-wider text-gold-200/70">
                            {viewer.title}
                          </span>
                          <span className="rounded border border-white/10 px-1.5 py-0.5 text-[9px] text-rice/45">
                            {viewer.teamCode}
                          </span>
                          <span className="tabular w-16 text-right text-rice/45">{viewer.cells} ô</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-3 rounded-xl border border-white/10 bg-ink-950/50 p-3 text-left">
                  <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-rice/35">Diện tích cuối ván</p>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
                    {[...snapshot.teams]
                      .sort((a, b) => b.pct - a.pct)
                      .map((team) => (
                        <div key={team.id} className="flex items-center gap-1.5 text-[10.5px]">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: team.color }} />
                          <span className="w-9 shrink-0 font-bold" style={{ color: team.color }}>
                            {team.code}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-rice/40">{team.name}</span>
                          <span className="tabular shrink-0 text-rice/65">{team.pct.toFixed(1)}%</span>
                        </div>
                      ))}
                  </div>
                </div>
                <p className="mt-3 text-xs text-rice/45">
                  Ván tiếp theo sau <b className="tabular text-rice/80">{nextRoundSeconds}</b> giây…
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  {snapshot.teams
                    .filter((t) => t.roundWins > 0)
                    .map((t) => (
                      <span
                        key={t.id}
                        className="rounded-full border px-2 py-0.5 text-[10px]"
                        style={{ borderColor: `${t.color}55`, color: t.color }}
                      >
                        {t.code} · {t.roundWins} 🏆
                      </span>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="flex h-[729px] w-[520px] flex-col rounded-2xl border border-white/[0.07] bg-ink-900/70 p-5 shadow-panel backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-gold-300" />
              <h2 className="text-[13px] font-bold uppercase tracking-[0.2em] text-rice/70">Bảng lãnh thổ</h2>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-bold text-rice/45">
              {teams.length} đội
            </span>
          </div>
          {/* Thanh kiểm soát tổng hợp - mỗi đội một đoạn màu, vạch 51% */}
          <div className="relative mt-3 flex h-[8px] overflow-hidden rounded-full bg-white/[0.06]">
            {teams.map((team) => (
              <span
                key={team.id}
                className="h-full transition-[width] duration-300"
                style={{ width: `${team.pct}%`, background: team.color }}
              />
            ))}
            <span
              className="absolute inset-y-0 w-[2px] bg-gold-200/80 shadow-[0_0_4px_rgba(253,230,138,0.9)]"
              style={{ left: `${snapshot.config?.win.thresholdPct ?? 51}%` }}
            />
          </div>
          <div className="mt-3 flex-1">
            {teams.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-xs text-rice/30">
                Chưa có đội trong trận.
              </p>
            ) : (
              <div className="relative h-full" style={{ minHeight: teams.length * ROW_HEIGHT }}>
                {teams.map((team) => (
                  <div
                    key={team.id}
                    className="absolute inset-x-0 top-0 transition-transform duration-200 ease-out"
                    style={{ transform: `translateY(${(team.rank - 1) * ROW_HEIGHT}px)` }}
                  >
                    <TeamRow
                      team={team}
                      holdRemainingMs={snapshot.holdTeamId === team.id ? snapshot.holdRemainingMs : 0}
                      holdTotalMs={(snapshot.config?.win.holdSec ?? 10) * 1000}
                      thresholdPct={snapshot.config?.win.thresholdPct ?? 51}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="mt-2 flex items-center gap-2 rounded-xl border border-gold-400/15 bg-gold-400/[0.05] px-3 py-2 text-[10.5px] leading-snug text-gold-200/70">
            <MessageSquareHeart className="h-4 w-4 shrink-0" />
            Comment mã đội (ví dụ <b className="text-gold-200">{snapshot.teams[0]?.code ?? "HN"}</b>) để chọn phe và thả bóng.
          </p>
        </aside>
      </main>

      {/* ---------------- Dòng sự kiện ---------------- */}
      <section className="relative mx-10 mt-4 flex h-[96px] items-center gap-4 rounded-2xl border border-white/[0.06] bg-ink-900/60 px-5 backdrop-blur-sm">
        <div className="flex h-full w-[132px] shrink-0 flex-col justify-center border-r border-white/[0.07] pr-4">
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-300/80">
            <Radio className="h-3 w-3" /> Sự kiện
          </span>
          <span className="mt-1 text-[9px] uppercase tracking-[0.16em] text-rice/25">Trực tiếp</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          {snapshot.feed.length === 0 ? (
            <p className="text-xs text-rice/30">Chưa có sự kiện - bắt đầu thả bóng từ bảng điều khiển.</p>
          ) : (
            snapshot.feed
              .slice(-3)
              .reverse()
              .map((item) => (
                <div key={item.id} className="flex items-center gap-2.5 text-[12px]">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: item.color ?? "#f5c451" }}
                  />
                  <span className="min-w-0 flex-1 truncate text-rice/65">{item.text}</span>
                  {item.teamCode && (
                    <span
                      className="shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold"
                      style={{ borderColor: `${item.color ?? "#f5c451"}55`, color: item.color ?? "#f5c451" }}
                    >
                      {item.teamCode}
                    </span>
                  )}
                </div>
              ))
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[10px] text-rice/40">
          <Sparkles className="h-3.5 w-3.5 text-gold-300/70" />
          Quà lớn được ưu tiên hiển thị
        </div>
      </section>

      {/* ---------------- Footer ---------------- */}
      <footer className="relative mx-10 mt-2 flex h-[64px] items-center justify-between text-[11px] text-rice/35">
        <p className="flex items-center gap-2">
          <span className="rounded-full border border-gold-400/25 bg-gold-400/10 px-2.5 py-1 font-bold text-gold-200">
            GỢI Ý
          </span>
          Comment mã tỉnh để chọn phe - mỗi like thả bóng, quà lớn mở bom/sét.
        </p>
        <p className="tabular flex items-center gap-5">
          <span className="flex items-center gap-1.5">
            <Crown className="h-3.5 w-3.5 text-gold-300" />
            Dẫn đầu: <b className="text-rice/70">{teams[0]?.name ?? "-"}</b>
          </span>
          <span>Ván #{snapshot.roundNo || 1}</span>
          <span>1920×1080 · 60fps</span>
        </p>
      </footer>
    </div>
  );
};

const VictoryConfetti = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden">
    {Array.from({ length: 22 }).map((_, i) => (
      <span
        key={i}
        className="confetti-piece"
        style={{
          left: `${(i * 41) % 100}%`,
          background: ["#f5c451", "#e0685e", "#5a8dda", "#6fbf6b", "#a567cf"][i % 5],
          animationDelay: `${(i % 6) * 0.35}s`,
          animationDuration: `${3.6 + (i % 4) * 0.5}s`,
          width: i % 3 === 0 ? 7 : 4,
          height: i % 3 === 0 ? 12 : 8,
          ["--drift" as string]: `${(i % 2 === 0 ? 1 : -1) * (24 + (i % 5) * 20)}px`,
        }}
      />
    ))}
  </div>
);

const MEDAL_STYLES = [
  "bg-gradient-to-br from-gold-200 to-gold-500 text-ink-950 shadow-[0_0_10px_rgba(245,196,81,0.45)]",
  "bg-gradient-to-br from-slate-100 to-slate-400 text-ink-950",
  "bg-gradient-to-br from-amber-300 to-amber-600 text-ink-950",
];

/** Số % tự chạy mượt giữa hai lần cập nhật - không re-render React mỗi frame. */
const PercentText = ({ value, color }: { value: number; color: string }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const fromRef = useRef(value);
  const rafRef = useRef(0);
  useEffect(() => {
    const from = fromRef.current;
    const to = value;
    if (Math.abs(to - from) < 0.05) {
      fromRef.current = to;
      if (ref.current) ref.current.textContent = `${to.toFixed(1)}%`;
      return;
    }
    const started = performance.now();
    const duration = 320;
    cancelAnimationFrame(rafRef.current);
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (to - from) * eased;
      if (ref.current) ref.current.textContent = `${current.toFixed(1)}%`;
      if (t < 1) rafRef.current = requestAnimationFrame(step);
      else fromRef.current = to;
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [value]);
  return (
    <span ref={ref} className="tabular shrink-0 text-[12.5px] font-extrabold" style={{ color }}>
      {value.toFixed(1)}%
    </span>
  );
};

const TeamRow = ({
  team,
  holdRemainingMs,
  holdTotalMs,
  thresholdPct,
}: {
  team: TerritoryTeamRuntime;
  holdRemainingMs: number;
  holdTotalMs: number;
  thresholdPct: number;
}) => {
  const holding = holdRemainingMs > 0;
  const fraction = holdTotalMs > 0 ? Math.max(0, Math.min(1, holdRemainingMs / holdTotalMs)) : 0;
  const ring = 2 * Math.PI * 17;
  const isLeader = team.rank === 1;
  return (
    <div
      className="flex h-[46px] items-center gap-2.5 overflow-hidden rounded-lg border px-2.5"
      style={{
        borderColor: holding ? `${team.color}cc` : isLeader ? `${team.color}88` : `${team.color}38`,
        background: isLeader
          ? `linear-gradient(90deg, ${team.color}33, rgba(255,255,255,0.03))`
          : `linear-gradient(90deg, ${team.color}1e, rgba(255,255,255,0.015))`,
        boxShadow: holding ? `0 0 22px ${team.color}55` : isLeader ? `0 0 18px ${team.color}2e` : undefined,
      }}
    >
      <span
        className={cx(
          "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md text-[10px] font-black",
          team.rank <= 3 ? MEDAL_STYLES[team.rank - 1] : "bg-white/[0.04] text-rice/35",
        )}
      >
        {team.rank}
      </span>
      <span className="relative inline-flex shrink-0">
        <span className={cx("inline-flex", isLeader && "territory-float")}>
          <TeamBadge team={team} size={26} />
        </span>
        {holding && (
          <svg className="pointer-events-none absolute -inset-[6px]" width={38} height={38} viewBox="0 0 40 40">
            <circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2.5" />
            <circle
              cx="20"
              cy="20"
              r="17"
              fill="none"
              stroke={team.color}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={ring}
              strokeDashoffset={ring * (1 - fraction)}
              transform="rotate(-90 20 20)"
            />
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-1 text-[11.5px] font-semibold text-rice/85">
            {isLeader && <Crown className="h-3 w-3 shrink-0 text-gold-300" />}
            <span className="shrink-0">{team.code}</span>
            <span className="truncate font-normal text-rice/40">{team.name}</span>
          </p>
          <PercentText value={team.pct} color={team.color} />
        </div>
        <div className="relative mt-1 h-[5px] overflow-hidden rounded-full bg-white/[0.07]">
          {/* Vùng sau mốc 51% - ngưỡng thắng */}
          <span className="absolute inset-y-0 right-0 bg-gold-400/[0.09]" style={{ left: `${thresholdPct}%` }} />
          <div
            className="relative h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${Math.min(100, team.pct)}%`,
              background: `linear-gradient(90deg, ${team.color}aa, ${team.color})`,
            }}
          />
          <span
            className="absolute inset-y-[-1px] w-[2px] bg-gold-200 shadow-[0_0_5px_rgba(253,230,138,0.9)]"
            style={{ left: `${thresholdPct}%` }}
            title={`Ngưỡng thắng ${thresholdPct}%`}
          />
        </div>
      </div>
      {holding ? (
        <span
          className="tabular shrink-0 animate-pulse rounded border px-1.5 py-0.5 text-[9px] font-bold"
          style={{ borderColor: `${team.color}66`, color: team.color, background: `${team.color}18` }}
        >
          {Math.ceil(holdRemainingMs / 1000)}s
        </span>
      ) : (
        team.roundWins > 0 && (
          <span className="shrink-0 rounded border border-gold-400/30 bg-gold-400/10 px-1.5 py-0.5 text-[9px] font-bold text-gold-200">
            🏆 {team.roundWins}
          </span>
        )
      )}
    </div>
  );
};
