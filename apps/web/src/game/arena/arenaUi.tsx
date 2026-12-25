import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Gem,
  Landmark,
  Palette,
  PartyPopper,
  Shield,
  UtensilsCrossed,
} from "lucide-react";
import { VIEWER_RANKS } from "@vlg/shared";
import type { HeritageCategory, TeamSide, ViewerRank } from "@vlg/shared";
import { cx } from "../../lib/cx";

export const SIDE_COLOR: Record<TeamSide, string> = { A: "#f43f5e", B: "#2dd4bf" };

export const sideColor = (side: TeamSide | null | undefined): string => (side ? SIDE_COLOR[side] : "#f5c451");

export const sideName = (side: TeamSide | null | undefined): string => (side === "A" ? "Đội A" : side === "B" ? "Đội B" : "Trung lập");

export interface CategoryMeta {
  label: string;
  icon: LucideIcon;
  color: string;
  blurb: string;
}

export const CATEGORY_META: Record<HeritageCategory, CategoryMeta> = {
  relic: { label: "Di tích", icon: Landmark, color: "#f5c451", blurb: "Công trình, di tích lịch sử" },
  food: { label: "Món ăn", icon: UtensilsCrossed, color: "#fb923c", blurb: "Hương vị đặc trưng" },
  festival: { label: "Lễ hội", icon: PartyPopper, color: "#f472b6", blurb: "Lễ hội truyền thống" },
  culture: { label: "Văn hoá", icon: Palette, color: "#a78bfa", blurb: "Nghệ thuật, tập tục" },
  specialty: { label: "Đặc sản", icon: Gem, color: "#34d399", blurb: "Sản vật địa phương" },
};

export const rankMeta = (rank: ViewerRank) => VIEWER_RANKS.find((item) => item.id === rank) ?? VIEWER_RANKS[0]!;

export const supportPercent = (scoreA: number, scoreB: number): number => {
  const total = scoreA + scoreB;
  return total <= 0 ? 50 : Math.round((scoreA / total) * 100);
};

export const signed = (value: number): string => `${value >= 0 ? "+" : ""}${Math.round(value)}`;

// ---------------------------------------------------------------------------
// Ảnh an toàn - không vỡ layout khi thiếu ảnh hoặc ảnh 404
// ---------------------------------------------------------------------------

export const SafeImage = ({
  src,
  alt,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return null;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
};

export const Avatar = ({
  src,
  name,
  size = 26,
  color = "#f5c451",
  className,
}: {
  src?: string | null;
  name: string;
  size?: number;
  color?: string;
  className?: string;
}) => (
  <span
    className={cx("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border font-bold uppercase", className)}
    style={{
      width: size,
      height: size,
      borderColor: `${color}66`,
      background: `linear-gradient(135deg, ${color}33, rgba(6,8,15,0.9))`,
      color,
      fontSize: Math.max(8, size * 0.34),
    }}
    title={name}
  >
    <span aria-hidden>{name.trim().slice(0, 1) || "?"}</span>
    <SafeImage src={src} alt={name} className="absolute inset-0 h-full w-full object-cover" />
  </span>
);

// ---------------------------------------------------------------------------
// Chip
// ---------------------------------------------------------------------------

export const RankChip = ({ rank, compact = false }: { rank: ViewerRank; compact?: boolean }) => {
  const meta = rankMeta(rank);
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 rounded-full border font-bold uppercase tracking-wider",
        compact ? "px-1.5 py-[1px] text-[7px]" : "px-2 py-0.5 text-[9px]",
      )}
      style={{ borderColor: `${meta.color}55`, background: `${meta.color}18`, color: meta.color }}
    >
      <Shield className="h-2.5 w-2.5" />
      {meta.label}
    </span>
  );
};

export const TeamChip = ({ side, className }: { side: TeamSide; className?: string }) => {
  const color = sideColor(side);
  return (
    <span
      className={cx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em]", className)}
      style={{ borderColor: `${color}55`, background: `${color}14`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      Đội {side}
    </span>
  );
};

// ---------------------------------------------------------------------------
// Thanh giằng co -100..+100
// ---------------------------------------------------------------------------

export const TugBar = ({ value, height = 9 }: { value: number; height?: number }) => {
  const v = Math.max(-100, Math.min(100, value));
  const pos = 50 + v / 2;
  return (
    <div
      className="relative w-full overflow-hidden rounded-full border border-white/10 bg-ink-950"
      style={{ height }}
      role="img"
      aria-label={`Thanh giằng co ${signed(v)}`}
    >
      <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-lacquer-700/55 to-lacquer-500/55" />
      <div className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-jade-600/55 to-jade-400/55" />
      {v >= 0 ? (
        <div
          className="absolute inset-y-0 left-1/2 bg-gradient-to-r from-lacquer-500 to-lacquer-300"
          style={{ width: `${v / 2}%` }}
        />
      ) : (
        <div
          className="absolute inset-y-0 bg-gradient-to-l from-jade-400 to-jade-200"
          style={{ left: `${pos}%`, width: `${-v / 2}%` }}
        />
      )}
      <div className="absolute inset-y-0 left-1/2 w-px bg-gold-200/70" />
      <div
        className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink-950 bg-gold-200 shadow-[0_0_8px_rgba(245,196,81,0.8)] transition-[left] duration-700"
        style={{ left: `${pos}%` }}
      />
    </div>
  );
};
