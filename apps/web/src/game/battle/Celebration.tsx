import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, Gift, Heart, MessageCircle, Sparkles, Swords, Trophy } from "lucide-react";
import type { BattleFeedEvent, BattleSnapshot } from "@vlg/shared";
import { formatNumber } from "@vlg/shared";
import { getProvince } from "@vlg/province-data";
import { ProvinceCrest } from "../province/ProvinceArt";
import { cx } from "../../lib/cx";

// ---------------------------------------------------------------------------
// Hạt nền
// ---------------------------------------------------------------------------

export const AmbientParticles = ({ intensity = "normal" }: { intensity?: "low" | "normal" | "high" }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const count = intensity === "low" ? 0 : intensity === "normal" ? 26 : 44;
    if (count === 0) return;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.8,
      vy: 0.008 + Math.random() * 0.02,
      vx: (Math.random() - 0.5) * 0.006,
      a: 0.08 + Math.random() * 0.25,
      hue: Math.random() > 0.8 ? 174 : 43,
    }));
    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      w = rect?.width ?? 1920;
      h = rect?.height ?? 1080;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(64, t - last);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.y -= (p.vy * dt) / 1000;
        p.x += (p.vx * dt) / 1000;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 80%, 70%, ${p.a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [intensity]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />;
};

// ---------------------------------------------------------------------------
// Banner quà tặng
// ---------------------------------------------------------------------------

export const GiftBanner = ({
  event,
  teamColor,
  provinceName,
}: {
  event: BattleFeedEvent;
  teamColor: string;
  provinceName?: string;
}) => (
  <motion.div
    initial={{ y: -50, opacity: 0, scale: 0.94 }}
    animate={{ y: 0, opacity: 1, scale: 1 }}
    exit={{ y: -24, opacity: 0, scale: 0.97 }}
    transition={{ type: "spring", stiffness: 260, damping: 24 }}
    className="pointer-events-none absolute left-1/2 top-[112px] z-30 -translate-x-1/2"
  >
    <div
      className="flex items-center gap-4 rounded-2xl border bg-ink-950/90 py-3 pl-3 pr-6 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.9)] backdrop-blur"
      style={{ borderColor: `${teamColor}66`, boxShadow: `0 0 40px -10px ${teamColor}55` }}
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-xl text-ink-950"
        style={{ background: `linear-gradient(135deg, #fde68a, ${teamColor})` }}
      >
        <Gift className="h-6 w-6" />
      </span>
      <div>
        <p className="text-[15px] font-semibold text-rice">
          <span className="text-gold-200">{event.viewerName}</span> đã tặng{" "}
          <span className="text-rice">{event.giftName ?? "quà"}{event.giftCount && event.giftCount > 1 ? ` ×${event.giftCount}` : ""}</span>
        </p>
        <p className="mt-0.5 text-[11px] uppercase tracking-[0.16em] text-rice/40">
          +{event.points} điểm{provinceName ? ` · ${provinceName}` : ""}
        </p>
      </div>
    </div>
  </motion.div>
);

// ---------------------------------------------------------------------------
// Banner dẫn đầu
// ---------------------------------------------------------------------------

export const LeaderBanner = ({ name, color, nonce }: { name: string; color: string; nonce: string }) => (
  <motion.div
    key={nonce}
    initial={{ opacity: 0, scaleX: 0.6 }}
    animate={{ opacity: 1, scaleX: 1 }}
    exit={{ opacity: 0, y: -12 }}
    className="pointer-events-none absolute left-1/2 top-[112px] z-30 -translate-x-1/2"
  >
    <div
      className="flex items-center gap-2.5 rounded-full border bg-ink-950/85 px-6 py-2.5 backdrop-blur"
      style={{ borderColor: `${color}55`, boxShadow: `0 0 34px -12px ${color}` }}
    >
      <Sparkles className="h-4 w-4" style={{ color }} />
      <span className="text-sm font-semibold text-rice">
        <span style={{ color }}>{name}</span> vươn lên dẫn đầu!
      </span>
    </div>
  </motion.div>
);

// ---------------------------------------------------------------------------
// Màn hình chiến thắng
// ---------------------------------------------------------------------------

export const VictoryOverlay = ({ snapshot }: { snapshot: BattleSnapshot }) => {
  const a = snapshot.teamA ? getProvince(snapshot.teamA.provinceId) : undefined;
  const b = snapshot.teamB ? getProvince(snapshot.teamB.provinceId) : undefined;
  const tie = snapshot.winner === "tie";
  const winner = snapshot.winner === "A" ? a : snapshot.winner === "B" ? b : undefined;
  const winnerTeam = snapshot.winner === "A" ? snapshot.teamA : snapshot.teamB;
  if (!a || !b) return null;
  if (!tie && !winner) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-40 flex items-center justify-center bg-ink-950/80 backdrop-blur-md"
    >
      <Confetti />
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex w-[760px] flex-col items-center rounded-[32px] border border-gold-400/25 bg-gradient-to-b from-ink-900 to-ink-950 px-14 py-12 text-center shadow-[0_60px_140px_-40px_rgba(0,0,0,1)]"
      >
        <div className="drum-rings pointer-events-none absolute inset-0 rounded-[32px] opacity-40" />
        <span className="chip-gold relative uppercase tracking-[0.3em]">
          <Trophy className="h-3.5 w-3.5" /> Kết thúc trận đấu
        </span>

        {tie ? (
          <>
            <div className="relative mt-8 flex items-center gap-6">
              <ProvinceCrest province={a} className="h-28 w-28" showName={false} />
              <Swords className="h-9 w-9 text-gold-400/60" />
              <ProvinceCrest province={b} className="h-28 w-28" showName={false} />
            </div>
            <h2 className="heading-display relative mt-6 text-[54px] leading-none text-gradient-gold">BẤT PHÂN THẮNG BẠI</h2>
            <p className="relative mt-3 text-sm text-rice/45">Hai địa phương đã cống hiến một trận đấu cân bằng đến phút cuối.</p>
            <div className="relative mt-5 flex items-center gap-6 text-[28px] font-bold tabular">
              <span className="text-lacquer-300">{snapshot.teamA?.score ?? 0}</span>
              <span className="text-rice/20">:</span>
              <span className="text-jade-300">{snapshot.teamB?.score ?? 0}</span>
            </div>
          </>
        ) : (
          <>
            {winner && <ProvinceCrest province={winner} className="relative mt-6 h-36 w-36" showName={false} />}
            <h2 className="heading-display relative mt-5 text-[58px] leading-none text-gradient-gold">CHIẾN THẮNG</h2>
            <p className="relative mt-2 font-display text-[38px] font-semibold text-rice">{winner?.name}</p>
            <p className="relative mt-1 text-sm tracking-wide" style={{ color: winner?.secondary_color }}>
              {winner?.slogans[0]}
            </p>
            <div className="relative mt-5 flex items-center gap-3">
              <span className="chip-red text-sm">{formatNumber(snapshot.teamA?.score ?? 0)}</span>
              <span className="text-xs text-rice/25">VS</span>
              <span className="chip-jade text-sm">{formatNumber(snapshot.teamB?.score ?? 0)}</span>
            </div>
            {winnerTeam && (
              <div className="relative mt-6 grid w-full grid-cols-4 gap-2">
                {[
                  { icon: Heart, label: "Lượt thích", value: winnerTeam.likes },
                  { icon: MessageCircle, label: "Bình luận", value: winnerTeam.comments },
                  { icon: Gift, label: "Quà tặng", value: winnerTeam.gifts },
                  { icon: Crown, label: "Người ủng hộ", value: winnerTeam.supporters },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-white/[0.07] bg-ink-950/60 px-2 py-2.5">
                    <item.icon className="mx-auto h-3.5 w-3.5 text-gold-300/70" />
                    <p className="mt-1 text-sm font-bold text-rice">{formatNumber(item.value)}</p>
                    <p className="text-[9px] uppercase tracking-wider text-rice/30">{item.label}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        <p className="relative mt-7 text-[11px] uppercase tracking-[0.26em] text-rice/25">Cảm ơn khán giả đã tiếp lửa</p>
      </motion.div>
    </motion.div>
  );
};

const Confetti = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden">
    {Array.from({ length: 26 }).map((_, i) => {
      const colors = ["#f5c451", "#e11d48", "#2dd4bf", "#fde68a", "#a78bfa"];
      const left = (i * 37) % 100;
      const delay = (i % 7) * 0.42;
      const duration = 3.8 + (i % 5) * 0.5;
      return (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${left}%`,
            background: colors[i % colors.length],
            animationDelay: `${delay}s`,
            animationDuration: `${duration}s`,
            width: i % 3 === 0 ? 8 : 5,
            height: i % 3 === 0 ? 14 : 9,
            ["--drift" as string]: `${(i % 2 === 0 ? 1 : -1) * (30 + (i % 5) * 24)}px`,
          }}
        />
      );
    })}
  </div>
);

export const useGiftCelebration = (snapshot: BattleSnapshot): BattleFeedEvent | null => {
  const [event, setEvent] = useState<BattleFeedEvent | null>(null);
  const lastId = useRef<string>("");
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const latest = snapshot.recentEvents[0];
    if (!latest || latest.id === lastId.current) return;
    lastId.current = latest.id;
    if (latest.type === "gift" || latest.points >= 20) {
      setEvent(latest);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setEvent(null), 3600);
    }
  }, [snapshot.recentEvents]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return event;
};

export const celebrationProvinceName = (event: BattleFeedEvent | null, snapshot: BattleSnapshot): string | undefined => {
  if (!event || !event.side) return undefined;
  const team = event.side === "A" ? snapshot.teamA : snapshot.teamB;
  const province = team ? getProvince(team.provinceId) : undefined;
  return province?.name;
};

export const celebrationColor = (event: BattleFeedEvent | null): string => (event?.side === "B" ? "#2dd4bf" : "#f5c451");

export const StageWatermark = ({ className }: { className?: string }) => (
  <div className={cx("flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-rice/25", className)}>
    <span className="h-1 w-1 rounded-full bg-gold-400/60" /> Vietnam Live Games
  </div>
);
