import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Crown,
  Flame,
  Gift,
  Heart,
  MessageCircle,
  Radio,
  Share2,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { formatDuration, formatNumber } from "@vlg/shared";
import type { BattleFeedEvent, BattleSnapshot, BattleTeamState, BattleTheme, OverlayConfig } from "@vlg/shared";
import { getProvince } from "@vlg/province-data";
import type { Province } from "@vlg/province-data";
import { ProvinceCrest } from "../province/ProvinceArt";
import { AnimatedNumber } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";
import { Spotlight } from "./Spotlight";
import {
  AmbientParticles,
  celebrationColor,
  celebrationProvinceName,
  GiftBanner,
  LeaderBanner,
  useGiftCelebration,
  VictoryOverlay,
} from "./Celebration";

export type BattleStageVariant = "stage" | "overlay";

export interface BattleStageProps {
  snapshot: BattleSnapshot;
  variant?: BattleStageVariant;
  options?: Partial<OverlayConfig> & { countdown?: boolean };
}

const SIDE_COLOR = { A: "#f43f5e", B: "#2dd4bf" } as const;

const THEME_ACCENT: Record<BattleTheme, { accent: string; glow: string }> = {
  heritage: { accent: "#f5c451", glow: "rgba(245,196,81,0.32)" },
  royal: { accent: "#c4b5fd", glow: "rgba(196,181,253,0.3)" },
  neon: { accent: "#22d3ee", glow: "rgba(34,211,238,0.3)" },
};

const teamColor = (side: "A" | "B"): string => SIDE_COLOR[side];

const provinceOfTeam = (team: BattleTeamState | null): Province | undefined =>
  team ? getProvince(team.provinceId) : undefined;

const FEED_ICON: Record<string, typeof Heart> = {
  like: Heart,
  comment: MessageCircle,
  gift: Gift,
  follow: UserPlus,
  share: Share2,
};

export const BattleStage = ({ snapshot, variant = "stage", options }: BattleStageProps) => {
  const theme: BattleTheme = options?.theme ?? snapshot.config?.theme ?? "heritage";
  const accent = THEME_ACCENT[theme];
  const overlay = variant === "overlay";
  const transparent = overlay && (options?.transparent ?? true);
  const showScore = options?.showScore ?? true;
  const showFeed = options?.showFeed ?? true;
  const showSpotlight = options?.showSpotlight ?? true;
  const intensity = options?.animationIntensity ?? "normal";
  const celebration = useGiftCelebration(snapshot);
  const [leaderBanner, setLeaderBanner] = useState<{ name: string; color: string; nonce: string } | null>(null);
  const lastLeaderNonce = useRef<string>("");

  useEffect(() => {
    const spot = snapshot.spotlight;
    if (!spot || spot.reason !== "leader" || spot.nonce === lastLeaderNonce.current) return;
    lastLeaderNonce.current = spot.nonce;
    const p = getProvince(spot.provinceId);
    if (!p) return;
    setLeaderBanner({ name: p.name, color: p.secondary_color, nonce: spot.nonce });
    const timer = window.setTimeout(() => setLeaderBanner(null), 2800);
    return () => window.clearTimeout(timer);
  }, [snapshot.spotlight]);

  const a = provinceOfTeam(snapshot.teamA);
  const b = provinceOfTeam(snapshot.teamB);
  const totalScore = (snapshot.teamA?.score ?? 0) + (snapshot.teamB?.score ?? 0);
  const shareA = sharePercent(snapshot.teamA?.score ?? 0, totalScore);

  return (
    <div
      className="relative overflow-hidden font-sans"
      style={{ width: 1920, height: 1080, color: "#f4ecd8" }}
    >
      <Backdrop transparent={transparent} accent={accent.accent} theme={theme} />
      <AmbientParticles intensity={intensity} />

      <TopBar snapshot={snapshot} accent={accent.accent} overlay={overlay} />

      <main className="absolute inset-x-[52px] bottom-[198px] top-[116px] grid grid-cols-[462px_1fr_462px] gap-7 mb-[20px]">
        <TeamPanel side="A" team={snapshot.teamA} province={a} leader={snapshot.leader === "A"} showScore={showScore} winner={snapshot.winner === "A"} finished={snapshot.status === "finished"} share={shareA} />
        <div className="flex min-w-0 flex-col">
          <VersusHeader snapshot={snapshot} accent={accent.accent} />
          <div className="mt-1 flex-1">
            {showSpotlight ? <Spotlight snapshot={snapshot} /> : <div className="h-[452px]" />}
          </div>
          <SupportMeter snapshot={snapshot} />
        </div>
        <TeamPanel side="B" team={snapshot.teamB} province={b} leader={snapshot.leader === "B"} showScore={showScore} winner={snapshot.winner === "B"} finished={snapshot.status === "finished"} share={100 - shareA} />
      </main>

      <BottomBar snapshot={snapshot} showFeed={showFeed} accent={accent.accent} />

      <AnimatePresence>
        {celebration && (
          <GiftBanner
            key={celebration.id}
            event={celebration}
            teamColor={celebrationColor(celebration)}
            provinceName={celebrationProvinceName(celebration, snapshot)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {leaderBanner && !celebration && (
          <LeaderBanner key={leaderBanner.nonce} name={leaderBanner.name} color={leaderBanner.color} nonce={leaderBanner.nonce} />
        )}
      </AnimatePresence>

      <AnimatePresence>{snapshot.status === "finished" && <VictoryOverlay snapshot={snapshot} />}</AnimatePresence>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Nền sân khấu
// ---------------------------------------------------------------------------

const Backdrop = ({
  transparent,
  accent,
  theme,
}: {
  transparent: boolean;
  accent: string;
  theme: BattleTheme;
}) => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden">
    {!transparent && (
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(1100px 560px at 50% -8%, rgba(245,196,81,0.12), transparent 62%)," +
            "radial-gradient(900px 600px at 4% 48%, rgba(225,29,72,0.14), transparent 60%)," +
            "radial-gradient(900px 600px at 96% 48%, rgba(45,212,191,0.12), transparent 60%)," +
            "linear-gradient(180deg, #090d17 0%, #070a12 60%, #05070d 100%)",
        }}
      />
    )}
    {transparent && (
      <div
        className="absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(900px 480px at 50% 0%, rgba(245,196,81,0.10), transparent 65%)," +
            "radial-gradient(700px 500px at 4% 50%, rgba(225,29,72,0.10), transparent 65%)," +
            "radial-gradient(700px 500px at 96% 50%, rgba(45,212,191,0.09), transparent 65%)",
        }}
      />
    )}
    <div className="drum-rings absolute left-1/2 top-1/2 h-[900px] w-[900px] -translate-x-1/2 -translate-y-1/2 opacity-30" />
    <div
      className="absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full border opacity-20 animate-spin-slow"
      style={{ borderColor: accent, borderStyle: "dashed" }}
    />
    <div className="absolute inset-x-0 top-0 h-[116px] bg-gradient-to-b from-ink-950/80 to-transparent" />
    <div className="absolute inset-x-0 bottom-0 h-[198px] bg-gradient-to-t from-ink-950/90 to-transparent" />
    <div
      className="absolute inset-x-0 top-0 h-px opacity-60"
      style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
    />
    {theme !== "heritage" && (
      <div
        className="absolute inset-0 opacity-[0.05]"
        style={{ background: `repeating-linear-gradient(90deg, ${accent} 0 1px, transparent 1px 120px)` }}
      />
    )}
  </div>
);

// ---------------------------------------------------------------------------
// Thanh trên
// ---------------------------------------------------------------------------

const TopBar = ({
  snapshot,
  accent,
  overlay,
}: {
  snapshot: BattleSnapshot;
  accent: string;
  overlay: boolean;
}) => {
  const running = snapshot.status === "running";
  const finished = snapshot.status === "finished";
  const paused = snapshot.status === "paused";
  return (
    <header className="absolute inset-x-[52px] top-0 flex h-[116px] items-center justify-between">
      <div className="flex min-w-[340px] items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold-400/25 bg-ink-950/60">
          <Swords className="h-5 w-5 text-gold-300" />
        </span>
        <div>
          <p className="text-[15px] font-bold uppercase tracking-[0.26em] text-rice/85">Vietnam Battle</p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.3em] text-rice/30">Đấu trường 63 đơn vị hành chính</p>
        </div>
      </div>

      <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
        <div className="flex items-center gap-3">
          <Timer className="h-4 w-4 text-rice/30" />
          <span
            className={cx(
              "tabular text-[52px] font-extrabold leading-none tracking-[0.04em]",
              running ? "text-rice" : finished ? "text-gold-300" : "text-rice/60",
            )}
          >
            {snapshot.status === "idle" ? "SẴN SÀNG" : finished ? "KẾT THÚC" : formatDuration(snapshot.remainingSec)}
          </span>
          {snapshot.overtime && (
            <span className="rounded-md border border-lacquer-500/40 bg-lacquer-600/15 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-lacquer-300">
              Hiệp phụ
            </span>
          )}
        </div>
        <div className="mt-1.5 flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-rice/30">
          <span style={{ color: accent }}>●</span>
          {running ? "Trận đấu đang diễn ra" : paused ? "Tạm dừng" : finished ? "Chờ trận mới" : "Chưa bắt đầu"}
        </div>
      </div>

      <div className="flex min-w-[340px] items-center justify-end gap-2">
        {running && (
          <span className="flex items-center gap-1.5 rounded-full border border-lacquer-500/40 bg-lacquer-600/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-lacquer-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lacquer-400" /> Live
          </span>
        )}
        <span className="rounded-full border border-white/10 bg-ink-950/50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-rice/45">
          {overlay ? "Overlay" : "Sân khấu"}
        </span>
        <span className="rounded-full border border-white/10 bg-ink-950/50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-rice/45">
          1920×1080
        </span>
      </div>
    </header>
  );
};

// ---------------------------------------------------------------------------
// Panel đội
// ---------------------------------------------------------------------------

const TeamPanel = ({
  side,
  team,
  province,
  leader,
  showScore,
  winner,
  finished,
  share,
}: {
  side: "A" | "B";
  team: BattleTeamState | null;
  province?: Province;
  leader: boolean;
  showScore: boolean;
  winner: boolean;
  finished: boolean;
  share: number;
}) => {
  const accent = teamColor(side);
  const prevScore = useRef(team?.score ?? 0);
  const [delta, setDelta] = useState<number | null>(null);

  useEffect(() => {
    if (!team) return;
    const diff = team.score - prevScore.current;
    prevScore.current = team.score;
    if (diff > 0) {
      setDelta(diff);
      const timer = window.setTimeout(() => setDelta(null), 1700);
      return () => window.clearTimeout(timer);
    }
  }, [team?.score, team]);

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden rounded-[26px] border bg-ink-900/55 px-7 pb-5 pt-6 backdrop-blur-[2px]"
      style={{
        borderColor: leader || winner ? `${accent}55` : "rgba(255,255,255,0.07)",
        boxShadow: leader ? `0 0 60px -24px ${accent}66, inset 0 1px 0 rgba(255,255,255,0.05)` : "inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[300px] opacity-60"
        style={{ background: `radial-gradient(420px 260px at 50% 0%, ${accent}26, transparent 70%)` }}
      />
      <div
        className="pointer-events-none absolute inset-x-8 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${accent}88, transparent)` }}
      />

      <div className="relative flex items-center justify-between">
        <span
          className="rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em]"
          style={{ borderColor: `${accent}44`, color: accent, background: `${accent}10` }}
        >
          Đội {side}
        </span>
        <AnimatePresence>
          {leader && !finished && (
            <motion.span
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em]"
              style={{ borderColor: `${accent}55`, background: `${accent}18`, color: accent }}
            >
              <Flame className="h-3 w-3" /> Dẫn đầu
            </motion.span>
          )}
          {winner && finished && (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-1.5 rounded-full border border-gold-400/50 bg-gold-400/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-200"
            >
              <Trophy className="h-3 w-3" /> Chiến thắng
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="relative mt-4 flex flex-col items-center text-center">
        {province ? (
          <ProvinceCrest province={province} className="h-[172px] w-[172px] drop-shadow-[0_18px_40px_rgba(0,0,0,0.6)]" />
        ) : (
          <EmptyCrest accent={accent} />
        )}
        <h2 className="mt-2 w-full truncate font-display text-[34px] font-semibold leading-tight text-rice">
          {province?.name ?? "Chưa chọn tỉnh"}
        </h2>
        <p className="mt-1 line-clamp-1 text-[11px] uppercase tracking-[0.22em] text-rice/30">
          {province ? province.region : "Chờ quản trị viên"}
        </p>
      </div>

      {showScore && (
        <div className="relative mt-4 flex flex-col items-center">
          <span className="text-[10px] font-bold uppercase tracking-[0.34em] text-rice/30">Điểm</span>
          <div className="relative flex items-baseline gap-2">
            <AnimatedNumber
              value={team?.score ?? 0}
              className="text-[86px] font-extrabold leading-none tracking-tight"
              format={(n) => formatNumber(n)}
            />
            <AnimatePresence>
              {delta !== null && (
                <motion.span
                  initial={{ opacity: 0, y: 10, scale: 0.8 }}
                  animate={{ opacity: 1, y: -6, scale: 1 }}
                  exit={{ opacity: 0, y: -24 }}
                  className="tabular absolute -right-4 top-0 translate-x-full rounded-lg px-2 py-1 text-sm font-bold"
                  style={{ color: accent, background: `${accent}18`, border: `1px solid ${accent}44` }}
                >
                  +{formatNumber(delta)}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full transition-[width] duration-700"
              style={{
                width: `${share}%`,
                background: `linear-gradient(90deg, ${accent}66, ${accent})`,
              }}
            />
          </div>
        </div>
      )}

      <div className="relative mt-5 grid grid-cols-3 gap-2">
        {[
          { icon: Heart, label: "Thích", value: team?.likes ?? 0 },
          { icon: MessageCircle, label: "Bình luận", value: team?.comments ?? 0 },
          { icon: Gift, label: "Quà", value: team?.gifts ?? 0 },
          { icon: UserPlus, label: "Theo dõi", value: team?.follows ?? 0 },
          { icon: Share2, label: "Chia sẻ", value: team?.shares ?? 0 },
          { icon: Users, label: "Ủng hộ", value: team?.supporters ?? 0 },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-white/[0.06] bg-ink-950/45 px-2 py-2 text-center">
            <stat.icon className="mx-auto h-3.5 w-3.5" style={{ color: `${accent}bb` }} />
            <p className="tabular mt-1 text-[13px] font-bold text-rice/85">{formatNumber(stat.value)}</p>
            <p className="text-[8px] uppercase tracking-wider text-rice/25">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="relative mt-auto pt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-[0.24em] text-rice/30">Người ủng hộ</span>
          <Crown className="h-3 w-3 text-gold-400/50" />
        </div>
        <div className="space-y-1.5">
          {team && team.topSupporters.length > 0 ? (
            team.topSupporters.slice(0, 3).map((fan, i) => (
              <div key={`${fan.name}-${i}`} className="flex items-center gap-2">
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold"
                  style={{ background: `${accent}1f`, color: accent, border: `1px solid ${accent}33` }}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-[11px] text-rice/60">{fan.name}</span>
                <span className="tabular text-[10px] font-semibold" style={{ color: `${accent}cc` }}>
                  {formatNumber(fan.points)}
                </span>
              </div>
            ))
          ) : (
            <p className="text-[11px] text-rice/25">Chưa có tương tác nào.</p>
          )}
        </div>
      </div>
    </div>
  );
};

const EmptyCrest = ({ accent }: { accent: string }) => (
  <div className="relative flex h-[172px] w-[172px] items-center justify-center">
    <span className="absolute inset-2 rounded-full border border-dashed" style={{ borderColor: `${accent}44` }} />
    <span className="absolute inset-8 rounded-full border" style={{ borderColor: `${accent}22` }} />
    <Swords className="h-12 w-12" style={{ color: `${accent}66` }} />
  </div>
);

const sharePercent = (score: number, total: number): number => (total <= 0 ? 50 : Math.round((score / total) * 100));

// ---------------------------------------------------------------------------
// Khối VS
// ---------------------------------------------------------------------------

const VersusHeader = ({ snapshot, accent }: { snapshot: BattleSnapshot; accent: string }) => {
  const a = provinceOfTeam(snapshot.teamA);
  const b = provinceOfTeam(snapshot.teamB);
  const leader = snapshot.leader;
  const leaderText =
    snapshot.status === "idle"
      ? "Chờ trận đấu bắt đầu"
      : leader === "tie"
        ? "Hai địa phương đang cân bằng"
        : `${leader === "A" ? a?.name : b?.name} đang dẫn đầu`;
  const leaderColor = leader === "tie" ? accent : leader === "A" ? SIDE_COLOR.A : SIDE_COLOR.B;
  return (
    <div className="relative flex h-[96px] shrink-0 items-center justify-center">
      <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center gap-6">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent via-lacquer-500/40 to-lacquer-500/50" />
        <span className="h-px w-[118px]" />
        <span className="h-px flex-1 bg-gradient-to-l from-transparent via-jade-400/40 to-jade-400/50" />
      </div>
      <div className="relative z-10 flex flex-col items-center">
        <div className="relative flex h-[82px] w-[82px] items-center justify-center rounded-full border border-gold-400/30 bg-ink-950" style={{ boxShadow: `0 0 40px -8px ${accent}55` }}>
          <span className="absolute inset-1.5 animate-spin-slow rounded-full border border-dashed border-gold-400/25" />
          <span className="absolute -inset-2 rounded-full border border-gold-400/10" />
          <span className="font-display text-[26px] font-bold text-gradient-gold">VS</span>
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={leaderText}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-2 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.26em]"
            style={{ color: leaderColor }}
          >
            {leaderText}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Thanh ủng hộ
// ---------------------------------------------------------------------------

const SupportMeter = ({ snapshot }: { snapshot: BattleSnapshot }) => {
  const a = snapshot.teamA?.score ?? 0;
  const b = snapshot.teamB?.score ?? 0;
  const total = a + b;
  const pctA = sharePercent(a, total);
  return (
    <div className="mt-4 shrink-0 rounded-2xl border border-white/[0.07] bg-ink-900/55 px-5 py-3.5 backdrop-blur-[2px]">
      <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-lacquer-400" /> {snapshot.teamA ? getProvince(snapshot.teamA.provinceId)?.name : "Đội A"}
        </span>
        <span className="flex items-center gap-2 text-rice/20">
          <Sparkles className="h-3 w-3" /> Tỉ lệ ủng hộ
        </span>
        <span className="flex items-center gap-1.5">
          {snapshot.teamB ? getProvince(snapshot.teamB.provinceId)?.name : "Đội B"} <span className="h-1.5 w-1.5 rounded-full bg-jade-400" />
        </span>
      </div>
      <div className="mt-2.5 flex h-3 overflow-hidden rounded-full border border-white/[0.06] bg-ink-950">
        <div
          className="h-full bg-gradient-to-r from-lacquer-700 to-lacquer-400 transition-[width] duration-700"
          style={{ width: `${total > 0 ? pctA : 50}%` }}
        />
        <div className="h-full flex-1 bg-gradient-to-r from-jade-500 to-jade-300" />
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-rice/35">
        <span className="tabular">{total > 0 ? `${pctA}%` : "50%"}</span>
        <span className="tabular">{formatNumber(total)} điểm tổng</span>
        <span className="tabular">{total > 0 ? `${100 - pctA}%` : "50%"}</span>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Thanh dưới
// ---------------------------------------------------------------------------

const BottomBar = ({
  snapshot,
  showFeed,
  accent,
}: {
  snapshot: BattleSnapshot;
  showFeed: boolean;
  accent: string;
}) => {
  const total = (snapshot.teamA?.score ?? 0) + (snapshot.teamB?.score ?? 0);
  const pctA = sharePercent(snapshot.teamA?.score ?? 0, total);
  const elapsed = snapshot.elapsedSec;
  const duration = snapshot.config?.durationSec ?? 0;
  const elapsedPct = duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;

  return (
    <footer className="absolute inset-x-0 bottom-0 flex h-[198px] items-stretch border-t border-white/[0.08] bg-ink-950/80 backdrop-blur-xl">
      <div className="flex w-[430px] shrink-0 flex-col justify-center border-r border-white/[0.06] px-7">
        <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">
          <span>Tiến trình trận đấu</span>
          <span className="tabular text-gold-300/70">{Math.round(elapsedPct)}%</span>
        </div>
        <div className="relative mt-3 h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
          <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gold-600 to-gold-300" style={{ width: `${elapsedPct}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] text-rice/35">
          <span className="tabular">{formatDuration(elapsed)}</span>
          <span className="tabular">{formatDuration(duration)}</span>
        </div>
        <div className="mt-3 flex h-2 overflow-hidden rounded-full border border-white/[0.05]">
          <div className="h-full bg-lacquer-500/80 transition-[width] duration-700" style={{ width: `${pctA}%` }} />
          <div className="h-full flex-1 bg-jade-400/80" />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px]">
          <span className="tabular font-semibold text-lacquer-300">{formatNumber(snapshot.teamA?.score ?? 0)}</span>
          <span className="tabular font-semibold text-jade-300">{formatNumber(snapshot.teamB?.score ?? 0)}</span>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center px-6">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">
            <Radio className="h-3 w-3" style={{ color: accent }} /> Sự kiện gần đây
          </span>
          <span className="text-[9px] uppercase tracking-[0.2em] text-rice/20">Bình luận · Quà · Lượt thích</span>
        </div>
        {showFeed ? (
          <div className="flex h-[112px] flex-col gap-1 overflow-hidden">
            <AnimatePresence initial={false}>
              {snapshot.recentEvents.slice(0, 4).map((event) => (
                <FeedRow key={event.id} event={event} />
              ))}
            </AnimatePresence>
            {snapshot.recentEvents.length === 0 && (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-white/[0.07] text-[11px] text-rice/25">
                Chưa có sự kiện - hãy tương tác trong livestream
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-[112px] items-center justify-center text-[11px] text-rice/25">Đã ẩn dòng sự kiện</div>
        )}
      </div>

      <div className="flex w-[340px] shrink-0 flex-col justify-center border-l border-white/[0.06] px-6">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">Tổng tương tác</span>
          <Users className="h-3.5 w-3.5 text-gold-400/60" />
        </div>
        <AnimatedNumber
          value={snapshot.totals.interactions}
          className="mt-1 text-[34px] font-extrabold leading-none text-rice"
        />
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px] text-rice/35">
          <span className="flex items-center gap-1.5"><Heart className="h-3 w-3 text-lacquer-400/70" /> {formatNumber(snapshot.totals.likes)}</span>
          <span className="flex items-center gap-1.5"><MessageCircle className="h-3 w-3 text-gold-400/70" /> {formatNumber(snapshot.totals.comments)}</span>
          <span className="flex items-center gap-1.5"><Gift className="h-3 w-3 text-jade-400/70" /> {formatNumber(snapshot.totals.gifts)}</span>
          <span className="flex items-center gap-1.5"><Users className="h-3 w-3 text-rice/50" /> {formatNumber(snapshot.totals.viewers)}</span>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-[9px] uppercase tracking-[0.2em] text-rice/25">
          <span className="h-1 w-1 animate-pulse rounded-full bg-jade-400" /> Giá trị quà: {formatNumber(snapshot.totals.giftValue)}
        </div>
      </div>
    </footer>
  );
};

const FeedRow = ({ event }: { event: BattleFeedEvent }) => {
  const Icon = FEED_ICON[event.type] ?? Sparkles;
  const color = event.side === "A" ? SIDE_COLOR.A : event.side === "B" ? SIDE_COLOR.B : "#f5c451";
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="flex items-center gap-2.5 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-1.5"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" style={{ color }} />
      <span className="w-[132px] shrink-0 truncate text-[11px] font-semibold text-rice/75">{event.viewerName}</span>
      <span className="min-w-0 flex-1 truncate text-[11px] text-rice/40">
        {event.text ?? (event.giftName ? `tặng ${event.giftName}${event.giftCount && event.giftCount > 1 ? ` ×${event.giftCount}` : ""}` : "")}
      </span>
      {event.points > 0 && (
        <span className="tabular shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ color, background: `${color}14` }}>
          +{formatNumber(event.points)}
        </span>
      )}
    </motion.div>
  );
};
