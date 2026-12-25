import {
  Gift,
  Heart,
  MessageCircle,
  Radio,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { ARENA_PHASE_LABEL, ARENA_PHASE_START_SEC, DEFAULT_ARENA_PHASES, formatDuration, formatNumber } from "@vlg/shared";
import type { ArenaFeedEntry, ArenaFeedKind, ArenaSnapshot } from "@vlg/shared";
import { AnimatedNumber } from "../../components/ui/Misc";
import { sideColor } from "./arenaUi";

const FEED_ICON: Record<ArenaFeedKind, typeof Heart> = {
  like: Heart,
  comment: MessageCircle,
  gift: Gift,
  follow: UserPlus,
  share: Share2,
  capture: Trophy,
  skill: Sparkles,
  system: Radio,
};

export const ArenaBottomBar = ({ snapshot }: { snapshot: ArenaSnapshot }) => {
  const elapsed = snapshot.elapsedSec;
  const duration = snapshot.durationSec;

  return (
    <footer className="absolute inset-x-0 bottom-0 flex h-[152px] items-stretch border-t border-white/[0.08] bg-ink-950/85 backdrop-blur-xl">
      <div className="flex w-[430px] shrink-0 flex-col justify-center border-r border-white/[0.06] px-6">
        <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">
          <span>Tiến trình trận đấu</span>
          <span className="tabular text-gold-300/70">{Math.round((elapsed / Math.max(1, duration)) * 100)}%</span>
        </div>
        <div className="mt-2.5 flex h-2.5 gap-1 overflow-hidden rounded-full">
          {DEFAULT_ARENA_PHASES.map((p) => {
            const start = ARENA_PHASE_START_SEC[p.phase];
            const fill = Math.max(0, Math.min(1, (elapsed - start) / p.durationSec));
            const current = snapshot.phase === p.phase;
            return (
              <div key={p.phase} className="relative h-full overflow-hidden rounded-full bg-white/[0.06]" style={{ flex: p.durationSec }}>
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{
                    width: `${fill * 100}%`,
                    background: current ? "linear-gradient(90deg, #eab308, #fde68a)" : "rgba(245,196,81,0.35)",
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-1 flex text-[6px] font-semibold uppercase tracking-normal">
          {DEFAULT_ARENA_PHASES.map((p) => (
            <span
              key={p.phase}
              className={
                snapshot.phase === p.phase
                  ? "truncate text-center text-gold-200"
                  : "truncate text-center text-rice/25"
              }
              style={{ flex: p.durationSec }}
            >
              {ARENA_PHASE_LABEL[p.phase]}
            </span>
          ))}
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-rice/35">
          <span className="tabular">{formatDuration(elapsed)}</span>
          <span className="tabular">{formatDuration(duration)}</span>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center px-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">
            <Radio className="h-3 w-3 text-gold-300/70" /> Sự kiện gần đây
          </span>
          <span className="text-[8px] uppercase tracking-[0.2em] text-rice/20">Bình luận · Quà · Lượt thích · Kỹ năng</span>
        </div>
        <div className="relative overflow-hidden">
          {snapshot.recentEvents.length > 0 ? (
            <div className="flex w-max animate-marquee gap-2" style={{ animationDuration: "46s" }}>
              {[...snapshot.recentEvents, ...snapshot.recentEvents].map((event, index) => (
                <FeedChip key={`${event.id}-${index}`} event={event} />
              ))}
            </div>
          ) : (
            <div className="flex h-[30px] items-center justify-center rounded-lg border border-dashed border-white/[0.07] text-[10px] text-rice/25">
              Chưa có sự kiện - hãy tương tác trong livestream
            </div>
          )}
        </div>
        <div className="mt-2 flex items-center gap-2 overflow-hidden text-[8px] uppercase tracking-[0.16em] text-rice/25">
          <span className="rounded border border-white/10 px-1.5 py-0.5">Cú pháp</span>
          <span className="truncate text-rice/40">HN 3 · SG 1 · chỉ tên tỉnh để chọn phe</span>
        </div>
      </div>

      <div className="flex w-[340px] shrink-0 flex-col justify-center border-l border-white/[0.06] px-6">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">Tổng tương tác</span>
          <Users className="h-3.5 w-3.5 text-gold-400/60" />
        </div>
        <AnimatedNumber value={snapshot.totals.interactions} className="mt-1 text-[30px] font-extrabold leading-none text-rice" />
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[9px] text-rice/35">
          <span className="flex items-center gap-1.5"><Heart className="h-3 w-3 text-lacquer-400/70" /> {formatNumber(snapshot.totals.likes)}</span>
          <span className="flex items-center gap-1.5"><MessageCircle className="h-3 w-3 text-gold-400/70" /> {formatNumber(snapshot.totals.comments)}</span>
          <span className="flex items-center gap-1.5"><Gift className="h-3 w-3 text-jade-400/70" /> {formatNumber(snapshot.totals.gifts)}</span>
          <span className="flex items-center gap-1.5"><Users className="h-3 w-3 text-rice/50" /> {formatNumber(snapshot.totals.viewers)}</span>
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 text-[8px] uppercase tracking-[0.2em] text-rice/25">
          <span className="h-1 w-1 animate-pulse rounded-full bg-jade-400" /> Giá trị quà: {formatNumber(snapshot.totals.giftValue)}
        </div>
      </div>
    </footer>
  );
};

const FeedChip = ({ event }: { event: ArenaFeedEntry }) => {
  const Icon = FEED_ICON[event.kind] ?? Sparkles;
  const color = sideColor(event.side);
  return (
    <div className="flex max-w-[420px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-1">
      <Icon className="h-3 w-3 shrink-0" style={{ color }} />
      <span className="max-w-[110px] truncate text-[9px] font-semibold text-rice/70">{event.viewerName}</span>
      <span className="max-w-[240px] truncate text-[9px] text-rice/40">{event.text}</span>
      {event.points > 0 && (
        <span className="shrink-0 rounded px-1 py-0.5 text-[8px] font-bold" style={{ color, background: `${color}14` }}>
          +{formatNumber(event.points)}
        </span>
      )}
    </div>
  );
};
