import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Crown,
  Flame,
  FlaskConical,
  Gavel,
  Gift,
  MessageCircle,
  Scale,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  ARENA_PHASE_HINT,
  ARENA_PHASE_LABEL,
  formatDuration,
  formatNumber,
} from "@vlg/shared";
import type { ArenaFeedEntry, ArenaPhase, ArenaSnapshot, ArenaTeamState, TeamSide } from "@vlg/shared";
import { getProvince } from "@vlg/province-data";
import { ProvinceCrest } from "../province/ProvinceArt";
import { resolveHeritageMedia, useProvinceMedia } from "../province/useProvinceMedia";
import { cx } from "../../lib/cx";
import { useNow } from "../../lib/hooks";
import { ArenaBottomBar } from "./ArenaBottomBar";
import { ArenaTeamPanel } from "./ArenaTeamPanel";
import { HeritageGrid } from "./HeritageGrid";
import { Avatar, RankChip, SafeImage, sideColor, supportPercent } from "./arenaUi";

export interface ArenaStageProps {
  snapshot: ArenaSnapshot;
  mock?: boolean;
  soundOn?: boolean;
  onToggleSound?: () => void;
  onRestart?: () => void;
  /** Overlay OBS: bỏ nền đặc, chỉ giữ ánh sáng màu để chồng lên video. */
  transparent?: boolean;
  /** Ghi đè trạng thái kết nối livestream (LIVE / DEMO / mất kết nối). */
  connection?: ArenaSnapshot["connection"];
}

export const ArenaStage = ({
  snapshot,
  mock = false,
  soundOn = true,
  onToggleSound,
  onRestart,
  transparent = false,
  connection,
}: ArenaStageProps) => {
  const phase = snapshot.phase;
  const hiddenScore = phase === "endgame";
  const scoreA = snapshot.teamA?.score ?? 0;
  const scoreB = snapshot.teamB?.score ?? 0;
  const shareA = supportPercent(scoreA, scoreB);
  const now = snapshot.serverTime;
  const lobby = snapshot.matchId === null || snapshot.tiles.length === 0;
  const latestCapture =
    snapshot.recentEvents.find((event) => event.kind === "capture" && now - event.ts < 5_000) ?? null;
  const latestGift =
    snapshot.recentEvents.find((event) => event.kind === "gift" && event.giftTier && now - event.ts < 4_500) ?? null;
  const shaking = !!latestCapture && now - latestCapture.ts < 1_200;

  return (
    <div className={cx("relative overflow-hidden font-sans", shaking && "animate-shake")} style={{ width: 1920, height: 1080, color: "#f4ecd8" }}>
      <Backdrop phase={phase} transparent={transparent} />

      <header className="absolute inset-x-[40px] top-0 flex h-[100px] items-center justify-between">
        <div className="flex min-w-[400px] items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold-400/25 bg-ink-950/60">
            <Swords className="h-5 w-5 text-gold-300" />
          </span>
          <div>
            <p className="text-[15px] font-bold uppercase tracking-[0.26em] text-rice/85">Vietnam Battle</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.3em] text-rice/30">Đấu trường di sản · 63 tỉnh thành</p>
          </div>
        </div>

        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-4">
          <div className="relative flex h-[58px] w-[58px] items-center justify-center rounded-full border border-gold-400/30 bg-ink-950" style={{ boxShadow: "0 0 40px -10px rgba(245,196,81,0.55)" }}>
            <span className="absolute inset-1.5 animate-spin-slow rounded-full border border-dashed border-gold-400/25" />
            <span className="font-display text-[18px] font-bold text-gradient-gold">VS</span>
          </div>
          <div>
            <div className="flex items-center gap-3">
              <span className={cx("tabular text-[52px] font-extrabold leading-none tracking-[0.03em]", phase === "finished" || lobby ? "text-gold-300" : "text-rice")}>
                {lobby ? "SẴN SÀNG" : phase === "finished" ? "KẾT THÚC" : formatDuration(snapshot.remainingSec)}
              </span>
              <span className="rounded-md border border-gold-400/25 bg-gold-400/[0.08] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-gold-200">
                {lobby ? "PHÒNG CHỜ" : ARENA_PHASE_LABEL[phase]}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[9px] uppercase tracking-[0.28em] text-rice/30">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lacquer-500" />
              {lobby
                ? "Chờ trận đấu bắt đầu"
                : snapshot.status === "paused"
                  ? "Tạm dừng"
                  : snapshot.status === "finished"
                    ? "Chờ trận mới"
                    : "Trận đấu đang diễn ra"}
            </div>
          </div>
        </div>

        <div className="flex min-w-[400px] items-center justify-end gap-2">
          <ConnectionPill connection={connection ?? snapshot.connection} />
          {mock && (
            <span className="flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-400/10 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-gold-200">
              <FlaskConical className="h-3 w-3" /> Mô phỏng
            </span>
          )}
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              title={soundOn ? "Tắt âm thanh" : "Bật âm thanh"}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-ink-950/50 text-rice/50 transition hover:border-gold-400/30 hover:text-gold-200"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
          )}
          <span className="rounded-full border border-white/10 bg-ink-950/50 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-rice/40">
            1920×1080
          </span>
        </div>
      </header>

      <main className="absolute inset-x-[40px] bottom-[168px] top-[100px] grid grid-cols-[400px_1fr_400px] gap-6">
        {snapshot.teamA ? (
          <ArenaTeamPanel
            team={snapshot.teamA}
            province={getProvince(snapshot.teamA.provinceId)}
            share={shareA}
            leader={snapshot.leader === "A"}
            winner={phase === "finished" && snapshot.winner === "A"}
            hiddenScore={hiddenScore}
            now={now}
          />
        ) : (
          <TeamPlaceholder side="A" />
        )}

        <section className="flex min-w-0 flex-col gap-3">
          {lobby ? (
            <ArenaLobby />
          ) : (
            <>
              <PunishmentBox text={snapshot.punishment} />
              <HeritageGrid tiles={snapshot.tiles} now={now} />
              <SupportMeter snapshot={snapshot} hidden={hiddenScore} shareA={shareA} />
            </>
          )}
        </section>

        {snapshot.teamB ? (
          <ArenaTeamPanel
            team={snapshot.teamB}
            province={getProvince(snapshot.teamB.provinceId)}
            share={100 - shareA}
            leader={snapshot.leader === "B"}
            winner={phase === "finished" && snapshot.winner === "B"}
            hiddenScore={hiddenScore}
            now={now}
          />
        ) : (
          <TeamPlaceholder side="B" />
        )}
      </main>

      <ArenaBottomBar snapshot={snapshot} />

      <PhaseEffects phase={phase} />
      {!lobby && <PhaseBanner phase={phase} />}
      {!lobby && latestCapture && <CaptureBanner event={latestCapture} />}
      {!lobby && latestGift && <GiftFlash event={latestGift} snapshot={snapshot} />}
      {!lobby && snapshot.status === "running" && snapshot.remainingSec > 0 && snapshot.remainingSec <= 10 && (
        <LastTen seconds={snapshot.remainingSec} />
      )}
      {!lobby && phase === "finished" && <ArenaVictoryOverlay snapshot={snapshot} onRestart={onRestart} />}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Nền
// ---------------------------------------------------------------------------

const Backdrop = ({ phase, transparent }: { phase: ArenaPhase; transparent: boolean }) => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden">
    <div
      className="absolute inset-0"
      style={{
        background:
          "radial-gradient(1100px 560px at 50% -8%, rgba(245,196,81,0.12), transparent 62%)," +
          "radial-gradient(900px 620px at 2% 48%, rgba(225,29,72,0.16), transparent 60%)," +
          "radial-gradient(900px 620px at 98% 48%, rgba(45,212,191,0.13), transparent 60%)" +
          (transparent ? "" : ", linear-gradient(180deg, #090d17 0%, #070a12 60%, #05070d 100%)"),
      }}
    />
    <div className="drum-rings absolute left-1/2 top-1/2 h-[900px] w-[900px] -translate-x-1/2 -translate-y-1/2 opacity-30" />
    <div className="absolute left-1/2 top-1/2 h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full border border-dashed border-gold-400/15" />
    <div className="absolute inset-x-0 top-0 h-[100px] bg-gradient-to-b from-ink-950/80 to-transparent" />
    <div className="absolute inset-x-0 bottom-0 h-[152px] bg-gradient-to-t from-ink-950/90 to-transparent" />
    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-400/50 to-transparent" />
    {phase === "golden" && (
      <div className="absolute inset-0 animate-pulse-slow" style={{ background: "radial-gradient(1200px 700px at 50% 50%, rgba(245,196,81,0.08), transparent 70%)" }} />
    )}
  </div>
);

// ---------------------------------------------------------------------------
// Header phụ
// ---------------------------------------------------------------------------

const ConnectionPill = ({ connection }: { connection: ArenaSnapshot["connection"] }) => {
  const live = connection === "live";
  const reconnecting = connection === "reconnecting";
  return (
    <span
      className={cx(
        "flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em]",
        live && "border-lacquer-500/40 bg-lacquer-600/15 text-lacquer-300",
        reconnecting && "animate-pulse border-gold-400/40 bg-gold-400/10 text-gold-200",
        connection === "demo" && "border-white/10 bg-ink-950/50 text-rice/40",
      )}
    >
      {reconnecting ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
      {live ? "Live" : reconnecting ? "Mất kết nối" : "Demo"}
    </span>
  );
};

const TeamPlaceholder = ({ side }: { side: TeamSide }) => (
  <div className="flex h-full items-center justify-center rounded-[26px] border border-dashed border-white/10 text-sm text-rice/25">
    Đang chờ dữ liệu đội {side}
  </div>
);

const ArenaLobby = () => (
  <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-[26px] border border-gold-400/20 bg-ink-900/55 px-12 text-center">
    <div className="drum-rings absolute inset-0 opacity-50" />
    <div className="pointer-events-none absolute -top-24 h-72 w-72 rounded-full bg-radial-gold blur-2xl" />
    <span className="relative flex h-24 w-24 items-center justify-center rounded-full border border-gold-400/30 bg-ink-950/70">
      <Swords className="h-9 w-9 text-gold-300" />
      <span className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-gold-400/25" />
    </span>
    <h2 className="relative mt-6 font-display text-[48px] font-semibold leading-none text-gradient-gold">Vietnam Battle</h2>
    <p className="relative mt-3 max-w-[620px] text-[14px] leading-relaxed text-rice/45">
      Hai tỉnh thành tranh nhau 5 ô di sản: Di tích, Món ăn, Lễ hội, Văn hoá, Đặc sản. Đẩy thanh kéo co về phía đội mình để chiếm ô.
    </p>
    <div className="relative mt-7 grid w-full max-w-[760px] grid-cols-3 gap-3 text-left">
      {[
        { icon: MessageCircle, title: "Bình luận", text: '"HN 3" chọn đội A ô 3 · "SG 1" chọn đội B ô 1 · chỉ tên tỉnh để chọn phe.' },
        { icon: Gift, title: "Quà tặng", text: "Quà chia 4 bậc theo kim cương; quà cực lớn kích hoạt kỹ năng." },
        { icon: Flame, title: "Tổng lực", text: "Cả đội góp đủ thanh cộng đồng: x2 lực 15 giây, mỗi đội 1 lần." },
      ].map((item) => (
        <div key={item.title} className="rounded-xl border border-white/10 bg-ink-950/55 px-3 py-2.5">
          <item.icon className="h-4 w-4 text-gold-300/80" />
          <p className="mt-1.5 text-[11px] font-semibold text-rice/75">{item.title}</p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-rice/35">{item.text}</p>
        </div>
      ))}
    </div>
    <p className="relative mt-6 text-[10px] uppercase tracking-[0.3em] text-gold-300/50">Chờ quản trị viên bắt đầu trận</p>
  </div>
);

// ---------------------------------------------------------------------------
// Hình phạt
// ---------------------------------------------------------------------------

const PunishmentBox = ({ text }: { text: string }) => (
  <div className="flex h-[58px] shrink-0 items-center gap-3 rounded-2xl border border-gold-400/20 bg-gradient-to-r from-lacquer-900/30 via-ink-900/80 to-jade-900/20 px-4">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gold-400/30 bg-gold-400/10">
      <Gavel className="h-4 w-4 text-gold-300" />
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-[8px] font-bold uppercase tracking-[0.26em] text-gold-300/70">Hình phạt phe thua</p>
      <p className="truncate text-[12px] font-medium text-rice/70">{text || "Chưa cấu hình hình phạt."}</p>
    </div>
    <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[8px] uppercase tracking-wider text-rice/30">Cuối trận</span>
  </div>
);

// ---------------------------------------------------------------------------
// Thanh tỉ lệ ủng hộ
// ---------------------------------------------------------------------------

const SupportMeter = ({ snapshot, hidden, shareA }: { snapshot: ArenaSnapshot; hidden: boolean; shareA: number }) => {
  if (hidden) {
    return (
      <div className="flex h-[90px] shrink-0 items-center justify-center rounded-2xl border border-gold-400/25 bg-gold-400/[0.04]">
        <Scale className="mr-2 h-5 w-5 text-gold-300" />
        <span className="font-display text-[28px] font-semibold text-gradient-gold">CÂN BẰNG</span>
        <span className="ml-3 text-[8px] uppercase tracking-[0.24em] text-rice/25">Điểm và tỉ lệ tạm ẩn</span>
      </div>
    );
  }
  const close = Math.abs(shareA - 50) <= 5;
  const nameA = snapshot.teamA ? getProvince(snapshot.teamA.provinceId)?.name ?? "Đội A" : "Đội A";
  const nameB = snapshot.teamB ? getProvince(snapshot.teamB.provinceId)?.name ?? "Đội B" : "Đội B";
  return (
    <div className="h-[90px] shrink-0 rounded-2xl border border-white/[0.07] bg-ink-900/55 px-5 py-2.5 backdrop-blur-[2px]">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-lacquer-400" />
          <span className="max-w-[150px] truncate text-[9px] font-bold uppercase tracking-[0.18em] text-rice/45">{nameA}</span>
          <span className="tabular text-[24px] font-extrabold leading-none text-lacquer-300">{shareA}%</span>
        </div>
        <div className="shrink-0 text-center">
          {close ? (
            <span className="animate-pulse rounded-full border border-gold-400/45 bg-gold-400/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.24em] text-gold-200">
              ⚡ Lật kèo
            </span>
          ) : (
            <span className="text-[8px] font-bold uppercase tracking-[0.28em] text-rice/25">Tỉ lệ ủng hộ</span>
          )}
        </div>
        <div className="flex min-w-0 items-center justify-end gap-2">
          <span className="tabular text-[24px] font-extrabold leading-none text-jade-300">{100 - shareA}%</span>
          <span className="max-w-[150px] truncate text-right text-[9px] font-bold uppercase tracking-[0.18em] text-rice/45">{nameB}</span>
          <span className="h-2 w-2 shrink-0 rounded-full bg-jade-400" />
        </div>
      </div>
      <div className="mt-2.5 flex h-4 overflow-hidden rounded-full border border-white/[0.06] bg-ink-950">
        <div className="h-full bg-gradient-to-r from-lacquer-700 to-lacquer-400 transition-[width] duration-700" style={{ width: `${shareA}%` }} />
        <div className="h-full flex-1 bg-gradient-to-r from-jade-500 to-jade-300" />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Hiệu ứng giai đoạn
// ---------------------------------------------------------------------------

const PhaseEffects = ({ phase }: { phase: ArenaPhase }) => {
  if (phase === "golden") {
    return (
      <div
        className="pointer-events-none absolute inset-0 z-20 animate-pulse-slow"
        style={{ border: "2px solid rgba(245,196,81,0.35)", boxShadow: "inset 0 0 140px rgba(245,196,81,0.16)" }}
      />
    );
  }
  if (phase === "endgame") {
    return (
      <div
        className="pointer-events-none absolute inset-0 z-20 animate-pulse"
        style={{
          border: "2px solid rgba(244,63,94,0.35)",
          boxShadow: "inset 0 0 120px rgba(244,63,94,0.14), inset 0 0 120px rgba(45,212,191,0.12)",
        }}
      />
    );
  }
  return null;
};

const PhaseBanner = ({ phase }: { phase: ArenaPhase }) => {
  const [banner, setBanner] = useState<ArenaPhase | null>(null);
  const previous = useRef<ArenaPhase>(phase);

  useEffect(() => {
    if (previous.current === phase) return;
    previous.current = phase;
    if (phase === "lobby" || phase === "finished") return;
    setBanner(phase);
    const timer = window.setTimeout(() => setBanner(null), 2_400);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const golden = banner === "golden";
  const endgame = banner === "endgame";
  return (
    <AnimatePresence>
      {banner && (
        <motion.div
          key={banner}
          initial={{ opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, y: -18 }}
          className="pointer-events-none absolute left-1/2 top-[286px] z-30 -translate-x-1/2"
        >
          <div
            className="flex items-center gap-4 rounded-2xl border bg-ink-950/90 px-8 py-4 backdrop-blur"
            style={{
              borderColor: endgame ? "rgba(244,63,94,0.5)" : "rgba(245,196,81,0.5)",
              boxShadow: endgame ? "0 0 60px -12px rgba(244,63,94,0.6)" : "0 0 60px -12px rgba(245,196,81,0.6)",
            }}
          >
            <span className={cx("flex h-12 w-12 items-center justify-center rounded-full border", golden ? "border-gold-400/50 bg-gold-400/15" : endgame ? "border-lacquer-500/50 bg-lacquer-600/15" : "border-jade-400/40 bg-jade-500/10")}>
              {endgame ? <Swords className="h-5 w-5 text-lacquer-300" /> : <Sparkles className="h-5 w-5 text-gold-300" />}
            </span>
            <div>
              <p className="font-display text-[26px] font-semibold leading-none text-gradient-gold">{ARENA_PHASE_LABEL[banner]}</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-rice/40">{ARENA_PHASE_HINT[banner]}</p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const CaptureBanner = ({ event }: { event: ArenaFeedEntry }) => {
  const color = sideColor(event.side);
  return (
    <div className="pointer-events-none absolute left-1/2 top-[108px] z-30 -translate-x-1/2">
      <div
        className="flex items-center gap-3 rounded-full border bg-ink-950/90 px-5 py-2 backdrop-blur"
        style={{ borderColor: `${color}66`, boxShadow: `0 0 40px -12px ${color}` }}
      >
        <Trophy className="h-4 w-4" style={{ color }} />
        <span className="text-[12px] font-semibold text-rice">
          <span style={{ color }}>{event.viewerName}</span> {event.text}
        </span>
        {event.points > 0 && (
          <span className="rounded-full px-1.5 py-0.5 text-[8px] font-bold" style={{ background: `${color}1f`, color }}>
            +{event.points} lực
          </span>
        )}
      </div>
    </div>
  );
};

const GiftFlash = ({ event, snapshot }: { event: ArenaFeedEntry; snapshot: ArenaSnapshot }) => {
  const tier = event.giftTier ?? 1;
  const color = sideColor(event.side);
  const team = event.side === "A" ? snapshot.teamA : snapshot.teamB;
  const provinceName = team ? getProvince(team.provinceId)?.name : undefined;
  const big = tier >= 3;
  const label = tier === 4 ? "Kỹ năng đặc biệt" : tier === 3 ? "Di tích" : tier === 2 ? "Lễ hội / Văn hoá" : "Món ăn";
  return (
    <div
      className={cx(
        "pointer-events-none absolute z-30",
        big ? "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" : "bottom-[176px] left-[468px]",
      )}
    >
      <div
        className={cx(
          "relative overflow-hidden rounded-2xl border bg-ink-950/95 backdrop-blur",
          big ? "w-[560px] px-6 py-5 text-center" : "w-[300px] px-3 py-2",
        )}
        style={{ borderColor: `${color}66`, boxShadow: `0 0 60px -14px ${color}` }}
      >
        {big && <Fireworks color={color} />}
        <div className={cx("relative flex items-center gap-3", big && "flex-col gap-1.5")}>
          <span
            className={cx("flex shrink-0 items-center justify-center rounded-xl", big ? "h-14 w-14" : "h-9 w-9")}
            style={{ background: `${color}22`, color }}
          >
            <Gift className={big ? "h-7 w-7" : "h-4 w-4"} />
          </span>
          <div className={cx(big ? "text-center" : "min-w-0 flex-1")}>
            <p className={cx("font-bold uppercase tracking-[0.2em]", big ? "text-[9px]" : "text-[7px]")} style={{ color }}>
              {label}
            </p>
            <p className={cx("truncate font-semibold text-rice", big ? "text-[20px]" : "text-[11px]")}>{event.viewerName}</p>
            <p className={cx("truncate text-rice/45", big ? "text-[11px]" : "text-[9px]")}>
              tặng {event.giftName ?? "quà"}
              {provinceName ? ` cho ${provinceName}` : ""} · +{event.points} lực
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const Fireworks = ({ color }: { color: string }) => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden">
    {Array.from({ length: 14 }).map((_, index) => {
      const angle = (index / 14) * Math.PI * 2;
      const distance = 60 + (index % 4) * 22;
      return (
        <span
          key={index}
          className="absolute left-1/2 top-1/2 h-1.5 w-1.5 animate-ping rounded-full"
          style={{
            background: index % 3 === 0 ? "#f5c451" : color,
            transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px)`,
            animationDelay: `${(index % 5) * 0.12}s`,
            animationDuration: "1.4s",
          }}
        />
      );
    })}
  </div>
);

const LastTen = ({ seconds }: { seconds: number }) => (
  <div className="pointer-events-none absolute inset-x-0 top-[180px] z-30 flex justify-center">
    <span className="tabular animate-pulse font-display text-[72px] font-bold leading-none text-gold-200 drop-shadow-[0_0_30px_rgba(245,196,81,0.8)]">
      {seconds}
    </span>
  </div>
);

// ---------------------------------------------------------------------------
// Màn kết thúc
// ---------------------------------------------------------------------------

const ArenaVictoryOverlay = ({ snapshot, onRestart }: { snapshot: ArenaSnapshot; onRestart?: () => void }) => {
  const now = useNow(500);
  const provinceMedia = useProvinceMedia();
  const nextIn =
    snapshot.autoNext.nextAt !== null
      ? Math.max(0, Math.ceil((snapshot.autoNext.nextAt - now) / 1000))
      : null;
  const winnerSide = snapshot.winner === "A" ? "A" : snapshot.winner === "B" ? "B" : null;
  const winnerTeam = winnerSide === "A" ? snapshot.teamA : winnerSide === "B" ? snapshot.teamB : null;
  const winnerProvince = winnerTeam ? getProvince(winnerTeam.provinceId) : undefined;
  const tie = !winnerSide;
  const countA = snapshot.tiles.filter((tile) => tile.owner === "A").length;
  const countB = snapshot.tiles.filter((tile) => tile.owner === "B").length;
  const captured = snapshot.tiles.filter((tile) => tile.owner && tile.heritage);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink-950/85 backdrop-blur-md">
      <ArenaConfetti />
      <div className="relative w-[930px] rounded-[32px] border border-gold-400/25 bg-gradient-to-b from-ink-900 to-ink-950 px-10 py-8 text-center shadow-[0_60px_140px_-40px_rgba(0,0,0,1)]">
        <div className="drum-rings pointer-events-none absolute inset-0 rounded-[32px] opacity-40" />
        <span className="chip-gold relative uppercase tracking-[0.3em]">
          <Trophy className="h-3.5 w-3.5" /> Kết thúc trận đấu
        </span>

        {tie ? (
          <>
            <div className="relative mt-5 flex items-center justify-center gap-5">
              <TinyCrest provinceId={snapshot.teamA?.provinceId} />
              <Swords className="h-8 w-8 text-gold-400/60" />
              <TinyCrest provinceId={snapshot.teamB?.provinceId} />
            </div>
            <h2 className="relative mt-4 font-display text-[46px] font-semibold leading-none text-gradient-gold">BẤT PHÂN THẮNG BẠI</h2>
          </>
        ) : (
          <>
            {winnerProvince && <ProvinceCrest province={winnerProvince} className="relative mx-auto mt-3 h-28 w-28" showName={false} />}
            <h2 className="relative mt-2 font-display text-[48px] font-semibold leading-none text-gradient-gold">CHIẾN THẮNG</h2>
            <p className="relative mt-1 font-display text-[32px] font-semibold text-rice">{winnerProvince?.name}</p>
          </>
        )}

        <div className="relative mt-3 flex items-center justify-center gap-3 text-[12px]">
          <span className="rounded-full border border-lacquer-500/30 bg-lacquer-600/10 px-3 py-1 font-semibold text-lacquer-300">Ô: {countA}</span>
          <span className="text-rice/20">·</span>
          <span className="rounded-full border border-jade-400/30 bg-jade-500/10 px-3 py-1 font-semibold text-jade-300">Ô: {countB}</span>
          <span className="text-rice/20">·</span>
          <span className="tabular text-rice/45">{formatNumber(snapshot.teamA?.score ?? 0)} : {formatNumber(snapshot.teamB?.score ?? 0)} điểm</span>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-4 text-left">
          {[snapshot.teamA, snapshot.teamB].map((team) =>
            team ? <WinnerColumn key={team.side} team={team} /> : null,
          )}
        </div>

        {captured.length > 0 && (
          <div className="relative mt-4">
            <p className="text-[8px] font-bold uppercase tracking-[0.26em] text-rice/30">Di sản đã chiếm</p>
            <div className="mt-1.5 flex justify-center gap-2">
              {captured.slice(0, 5).map((tile) => {
                const media = tile.heritage ? resolveHeritageMedia(tile.heritage, provinceMedia) : null;
                return (
                  <div key={tile.id} className="relative h-[46px] w-[150px] overflow-hidden rounded-lg border border-white/10 bg-ink-950">
                    {media?.image && <SafeImage src={media.image} alt={tile.heritage?.name ?? ""} className="h-full w-full object-cover opacity-70" />}
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-950 to-transparent" />
                    <span className="absolute inset-x-1 bottom-1 truncate text-[8px] font-semibold text-rice/80">{tile.heritage?.name}</span>
                    <span className="absolute right-1 top-1 h-2 w-2 rounded-full" style={{ background: sideColor(tile.owner) }} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="relative mt-4 flex items-center justify-center gap-2 rounded-xl border border-gold-400/20 bg-gold-400/[0.05] px-4 py-2 text-[11px] text-rice/55">
          <Gavel className="h-3.5 w-3.5 text-gold-300" /> Hình phạt phe thua: <span className="text-rice/75">{snapshot.punishment}</span>
        </div>

        {nextIn !== null && (
          <p className="relative mt-4 text-[10px] uppercase tracking-[0.24em] text-rice/35">
            Trận mới tự bắt đầu sau <span className="tabular text-gold-200">{nextIn}s</span> · tỉnh thành ngẫu nhiên
          </p>
        )}
        {onRestart && (
          <button
            type="button"
            onClick={onRestart}
            className="btn-primary relative mx-auto mt-4 px-8 py-3 text-sm uppercase tracking-[0.18em]"
          >
            {nextIn !== null ? "Bắt đầu ngay" : "Bắt đầu trận mới"}
          </button>
        )}
      </div>
    </div>
  );
};

const TinyCrest = ({ provinceId }: { provinceId?: string }) => {
  const province = provinceId ? getProvince(provinceId) : undefined;
  if (!province) {
    return <span className="flex h-24 w-24 items-center justify-center rounded-full border border-white/10"><Users className="h-8 w-8 text-rice/25" /></span>;
  }
  return <ProvinceCrest province={province} className="h-24 w-24" showName={false} />;
};

const WinnerColumn = ({ team }: { team: ArenaTeamState }) => {
  const province = getProvince(team.provinceId);
  const color = sideColor(team.side);
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-ink-950/55 p-3">
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color }}>{province?.name ?? team.provinceId}</span>
        <Crown className="h-3.5 w-3.5 text-gold-400/60" />
      </div>
      <div className="mt-2 space-y-1">
        {team.topSupporters.slice(0, 3).map((fan, index) => (
          <div key={fan.userId} className="flex items-center gap-1.5">
            <span className="w-3 text-[8px] font-bold text-rice/30">{index + 1}</span>
            <Avatar name={fan.name} src={fan.avatar} size={20} color={color} />
            <span className="min-w-0 flex-1 truncate text-[10px] text-rice/65">{fan.name}</span>
            <RankChip rank={fan.rank} compact />
            <span className="tabular text-[9px] font-semibold" style={{ color }}>{formatNumber(fan.giftTotal)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const ArenaConfetti = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden">
    {Array.from({ length: 24 }).map((_, i) => {
      const colors = ["#f5c451", "#e11d48", "#2dd4bf", "#fde68a", "#a78bfa"];
      const left = (i * 41) % 100;
      return (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${left}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i % 7) * 0.42}s`,
            animationDuration: `${3.8 + (i % 5) * 0.5}s`,
            width: i % 3 === 0 ? 8 : 5,
            height: i % 3 === 0 ? 14 : 9,
            ["--drift" as string]: `${(i % 2 === 0 ? 1 : -1) * (30 + (i % 5) * 24)}px`,
          }}
        />
      );
    })}
  </div>
);
