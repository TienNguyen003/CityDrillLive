import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Crown,
  Crosshair,
  Flame,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Scale,
  Share2,
  ShieldPlus,
  Trophy,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { ARENA_SKILLS, formatNumber } from "@vlg/shared";
import type { ArenaSkillId, ArenaTeamState } from "@vlg/shared";
import type { Province } from "@vlg/province-data";
import { ProvinceCrest } from "../province/ProvinceArt";
import { AnimatedNumber } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";
import { Avatar, RankChip, TeamChip, sideColor } from "./arenaUi";

const SKILL_ICON: Record<ArenaSkillId, typeof Lock> = {
  lockdown: Lock,
  blitz: Zap,
  ambush: Crosshair,
  reinforce: ShieldPlus,
  rally: Flame,
};

export interface ArenaTeamPanelProps {
  team: ArenaTeamState;
  province?: Province;
  share: number;
  leader: boolean;
  winner: boolean;
  hiddenScore: boolean;
  now: number;
}

export const ArenaTeamPanel = ({ team, province, share, leader, winner, hiddenScore, now }: ArenaTeamPanelProps) => {
  const accent = sideColor(team.side);
  const prevScore = useRef(team.score);
  const [delta, setDelta] = useState<number | null>(null);

  useEffect(() => {
    const diff = team.score - prevScore.current;
    prevScore.current = team.score;
    if (diff <= 0) return;
    setDelta(diff);
    const timer = window.setTimeout(() => setDelta(null), 1_500);
    return () => window.clearTimeout(timer);
  }, [team.score]);

  const stats = [
    { icon: Heart, label: "Thích", value: team.stats.likes },
    { icon: MessageCircle, label: "Bình luận", value: team.stats.comments },
    { icon: Gift, label: "Quà", value: team.stats.gifts },
    { icon: UserPlus, label: "Theo dõi", value: team.stats.follows },
    { icon: Share2, label: "Chia sẻ", value: team.stats.shares },
    { icon: Users, label: "Ủng hộ", value: team.stats.supporters },
  ];

  const rallyPct = Math.min(100, Math.round((team.rally.charge / Math.max(1, team.rally.target)) * 100));
  const rallyActive = team.rally.activeUntil !== null && team.rally.activeUntil > now;

  return (
    <aside
      className="relative flex h-full flex-col overflow-hidden rounded-[26px] border bg-ink-900/60 px-5 pb-4 pt-5 backdrop-blur-[2px]"
      style={{
        borderColor: winner || leader ? `${accent}55` : "rgba(255,255,255,0.07)",
        boxShadow: winner || leader
          ? `0 0 60px -24px ${accent}77, inset 0 1px 0 rgba(255,255,255,0.05)`
          : "inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px] opacity-70"
        style={{ background: `radial-gradient(420px 260px at 50% 0%, ${accent}26, transparent 70%)` }}
      />
      <div
        className="pointer-events-none absolute inset-x-8 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${accent}99, transparent)` }}
      />

      <div className="relative flex items-center justify-between">
        <TeamChip side={team.side} />
        <AnimatePresence>
          {winner ? (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-1.5 rounded-full border border-gold-400/50 bg-gold-400/15 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-gold-200"
            >
              <Trophy className="h-3 w-3" /> Chiến thắng
            </motion.span>
          ) : leader && !hiddenScore ? (
            <motion.span
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em]"
              style={{ borderColor: `${accent}55`, background: `${accent}18`, color: accent }}
            >
              <Flame className="h-3 w-3" /> Dẫn đầu
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="relative mt-2 flex items-center gap-4">
        {province ? (
          <ProvinceCrest province={province} className="h-[118px] w-[118px] shrink-0 drop-shadow-[0_16px_36px_rgba(0,0,0,0.65)]" />
        ) : (
          <div
            className="flex h-[118px] w-[118px] shrink-0 items-center justify-center rounded-full border border-dashed"
            style={{ borderColor: `${accent}44`, color: `${accent}88` }}
          >
            <Users className="h-10 w-10" />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="truncate font-display text-[29px] font-semibold leading-tight text-rice">
            {province?.name ?? team.provinceId}
          </h2>
          <p className="mt-1 line-clamp-1 text-[10px] uppercase tracking-[0.22em] text-rice/30">
            {province?.region ?? "Đang chờ dữ liệu tỉnh"}
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-ink-950/45 px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[0.18em] text-rice/35">
            <span className="h-1 w-1 rounded-full" style={{ background: accent }} />
            {team.side === "A" ? "Phe đỏ" : "Phe xanh ngọc"}
          </p>
        </div>
      </div>

      <div className="relative mt-3">
        {hiddenScore ? (
          <div className="flex flex-col items-center rounded-2xl border border-gold-400/20 bg-gold-400/[0.04] px-3 py-3">
            <span className="text-[9px] font-bold uppercase tracking-[0.3em] text-rice/30">Điểm ủng hộ</span>
            <div className="mt-1.5 flex items-center gap-2 font-display text-[30px] font-bold leading-none text-gold-200">
              <Scale className="h-6 w-6" /> CÂN BẰNG
            </div>
            <p className="mt-1 text-[8px] uppercase tracking-[0.2em] text-rice/25">Điểm được ẩn trong NƯỚC RÚT</p>
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between">
              <span className="text-[9px] font-bold uppercase tracking-[0.3em] text-rice/30">Điểm ủng hộ</span>
              <span className="tabular text-[9px] font-semibold" style={{ color: `${accent}cc` }}>
                {share}% tỉ lệ
              </span>
            </div>
            <div className="relative flex items-baseline gap-2">
              <AnimatedNumber
                value={team.score}
                className="text-[58px] font-extrabold leading-none tracking-tight text-rice"
                format={(n) => formatNumber(n)}
              />
              <span className="text-[10px] font-semibold uppercase tracking-widest text-rice/25">điểm</span>
              <AnimatePresence>
                {delta !== null && (
                  <motion.span
                    initial={{ opacity: 0, y: 12, scale: 0.8 }}
                    animate={{ opacity: 1, y: -8, scale: 1 }}
                    exit={{ opacity: 0, y: -28 }}
                    className="tabular absolute -right-2 top-0 translate-x-full rounded-lg px-2 py-0.5 text-xs font-bold"
                    style={{ color: accent, background: `${accent}18`, border: `1px solid ${accent}44` }}
                  >
                    +{formatNumber(delta)}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{ width: `${share}%`, background: `linear-gradient(90deg, ${accent}66, ${accent})` }}
              />
            </div>
          </>
        )}
      </div>

      <div className="relative mt-3 grid grid-cols-3 gap-1.5">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-white/[0.06] bg-ink-950/45 px-1.5 py-1.5 text-center">
            <stat.icon className="mx-auto h-3 w-3" style={{ color: `${accent}bb` }} />
            <p className="tabular mt-0.5 text-[12px] font-bold leading-none text-rice/85">{formatNumber(stat.value)}</p>
            <p className="mt-0.5 text-[7px] uppercase tracking-wider text-rice/25">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="relative mt-3">
        <div className="flex items-center justify-between">
          <span className="text-[8px] font-bold uppercase tracking-[0.24em] text-rice/30">Kỹ năng</span>
          <span className="text-[7px] uppercase tracking-[0.16em] text-rice/20">Hồi chiêu theo giây</span>
        </div>
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {ARENA_SKILLS.filter((skill) => skill.id !== "rally").map((skill) => {
            const state = team.skills.find((item) => item.id === skill.id);
            const remain = state ? Math.max(0, Math.ceil((state.readyAt - now) / 1000)) : 0;
            const ready = remain <= 0;
            const Icon = SKILL_ICON[skill.id];
            return (
              <div
                key={skill.id}
                title={`${skill.name} - ${skill.description}`}
                className={cx(
                  "relative flex h-[44px] flex-col items-center justify-center gap-0.5 overflow-hidden rounded-xl border text-[7px] font-semibold uppercase tracking-wide",
                  ready ? "text-rice/75" : "text-rice/30",
                )}
                style={{
                  borderColor: ready ? `${accent}44` : "rgba(255,255,255,0.06)",
                  background: ready ? `${accent}12` : "rgba(6,8,15,0.45)",
                }}
              >
                <Icon className="h-3.5 w-3.5" style={{ color: ready ? accent : "rgba(244,236,216,0.25)" }} />
                <span className="leading-none">{skill.name}</span>
                {!ready && (
                  <span className="tabular absolute right-1 top-1 rounded bg-ink-950/85 px-1 text-[8px] font-bold leading-tight text-rice/70">
                    {remain}s
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 rounded-xl border border-white/[0.06] bg-ink-950/50 px-2.5 py-1.5">
          <div className="flex items-center justify-between text-[8px] font-bold uppercase tracking-wider">
            <span className={cx("flex items-center gap-1", rallyActive ? "text-gold-200" : "text-rice/35")}>
              <Flame className="h-2.5 w-2.5" /> Tổng lực
            </span>
            <span className="tabular text-rice/40">
              {formatNumber(team.rally.charge)} / {formatNumber(team.rally.target)}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full transition-[width] duration-700"
              style={{ width: `${rallyPct}%`, background: `linear-gradient(90deg, ${accent}88, #f5c451)` }}
            />
          </div>
        </div>
      </div>

      <div className="relative mt-auto pt-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[8px] font-bold uppercase tracking-[0.24em] text-rice/30">Người ủng hộ</span>
          <Crown className="h-3 w-3 text-gold-400/50" />
        </div>
        <div className="space-y-1">
          {team.topSupporters.slice(0, 4).map((fan, index) => (
            <motion.div
              layout
              key={fan.userId}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.04] bg-white/[0.015] px-1.5 py-1"
            >
              <span
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[8px] font-bold"
                style={{ background: `${accent}1f`, color: accent, border: `1px solid ${accent}33` }}
              >
                {index + 1}
              </span>
              <Avatar name={fan.name} src={fan.avatar} size={22} color={accent} />
              <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-rice/65">{fan.name}</span>
              <RankChip rank={fan.rank} compact />
              <span className="tabular w-[44px] shrink-0 text-right text-[9px] font-semibold" style={{ color: `${accent}cc` }}>
                {formatNumber(fan.giftTotal)}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </aside>
  );
};
