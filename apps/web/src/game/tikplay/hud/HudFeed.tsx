import type { CSSProperties } from "react";
import { Crosshair, Gift, Heart, MessageSquare, Share2, Sparkles, Trophy, UserPlus, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { TikplayFeedEntry, TikplaySnapshot } from "@vlg/shared";
import { cx } from "../../../lib/cx";
import { HudAvatar } from "./HudAvatar";
import { HudPanel } from "./HudPanel";
import type { HudTheme } from "./theme";

const FEED_ICON: Record<string, LucideIcon> = {
  join: UserPlus,
  action: Zap,
  gift: Gift,
  like: Heart,
  comment: MessageSquare,
  follow: UserPlus,
  share: Share2,
  elimination: Crosshair,
  winner: Trophy,
  milestone: Sparkles,
  system: Zap,
};

interface SenderInfo {
  avatar: string | null;
  color: string;
}

const senderKey = (name: string): string => name.trim().toLowerCase();

/** Danh bạ avatar/màu theo tên: ưu tiên viewers, bổ sung từ leaderboard. */
const buildDirectory = (snapshot: TikplaySnapshot): Map<string, SenderInfo> => {
  const map = new Map<string, SenderInfo>();
  const add = (name: string, avatar: string | null, color: string) => {
    const key = senderKey(name);
    if (!key || map.has(key)) return;
    map.set(key, { avatar, color });
  };
  for (const viewer of snapshot.viewers) add(viewer.name, viewer.avatar, viewer.color);
  for (const entry of snapshot.leaderboard) add(entry.name, entry.avatar, entry.color);
  return map;
};

const FeedRow = ({
  entry,
  theme,
  directory,
  compact,
}: {
  entry: FeedDisplayEntry;
  theme: HudTheme;
  directory: Map<string, SenderInfo>;
  compact: boolean;
}) => {
  const Icon = FEED_ICON[entry.kind] ?? Zap;
  const sender = directory.get(senderKey(entry.viewerName));
  const color = entry.color ?? sender?.color ?? theme.accent;
  const isElim = entry.kind === "elimination";
  const isWinner = entry.kind === "winner";
  const special = isElim || isWinner;
  const background = isElim ? "#2b0b10" : isWinner ? "linear-gradient(90deg, #3b2a06 0%, #2a1e05 100%)" : theme.deep;
  const borderColor = isElim ? "#ef4444" : isWinner ? "#fbbf24" : theme.deep;
  const iconColor = isElim ? "#fca5a5" : isWinner ? "#fde047" : color;
  const nameColor = isWinner ? "#fde047" : isElim ? "#fecaca" : color;
  const textColor = isWinner ? "#fde68a" : isElim ? "#fecaca" : theme.muted;

  return (
    <div
      className={cx(
        "relative flex items-center overflow-hidden rounded-xl",
        compact ? "gap-1.5 py-1 pl-2.5 pr-2" : "gap-2 py-1 pl-3 pr-2",
      )}
      style={{
        background,
        border: `2px solid ${special ? borderColor : "transparent"}`,
        boxShadow: isWinner
          ? "0 0 18px rgba(251,191,36,0.35), 0 3px 0 rgba(0,0,0,0.4)"
          : isElim
            ? "0 0 14px rgba(239,68,68,0.3), 0 2px 0 rgba(0,0,0,0.4)"
            : undefined,
      }}
    >
      <span className="absolute inset-y-0 left-0 w-[5px]" style={{ background: color }} />
      <span className="relative shrink-0">
        <HudAvatar
          name={entry.viewerName}
          avatar={sender?.avatar ?? null}
          color={color}
          size={compact ? 24 : 26}
          ringColor={isWinner ? "#fde68a" : isElim ? "#fca5a5" : color}
          ringWidth={2}
        />
        <span
          className="absolute -bottom-1 -right-1 grid h-[17px] w-[17px] place-items-center rounded-full"
          style={{ background: theme.panel, border: `1.5px solid ${iconColor}`, color: iconColor }}
        >
          <Icon className="h-[10px] w-[10px]" strokeWidth={3} />
        </span>
      </span>
      <p className={cx("min-w-0 flex-1 leading-tight", compact ? "text-[11.5px]" : "text-[12.5px]")} style={{ color: theme.text }}>
        <span className="font-bold" style={{ color: nameColor }}>
          {entry.viewerName}
        </span>{" "}
        <span style={{ color: textColor, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } as any}>{entry.text}</span>
        {entry.count && entry.count > 1 ? <span style={{ color: theme.accent, fontWeight: 800 }}> x{entry.count}</span> : null}
      </p>
      {entry.giftName ? (
        <span
          className={cx(
            "shrink-0 max-w-[110px] rounded-md px-1.5 py-0.5 font-condensed font-bold uppercase italic leading-tight text-center",
            compact ? "text-[10px]" : "text-[11px]",
          )}
          style={{ background: theme.panelAlt, border: `1px solid ${theme.border}`, color: theme.accent, whiteSpace: "normal", lineHeight: 1.1 }}
        >
          {entry.giftName}
        </span>
      ) : null}
    </div>
  );
};

type FeedDisplayEntry = TikplayFeedEntry & { count?: number };

const dedupeFeed = (entries: TikplayFeedEntry[]): FeedDisplayEntry[] => {
  const out: FeedDisplayEntry[] = [];
  for (const entry of entries) {
    const prev = out[out.length - 1];
    const sameCore = prev && prev.text === entry.text && prev.giftName === entry.giftName && prev.kind === entry.kind;
    // Gộp dòng lặp của cùng người, hoặc dòng hệ thống/kết quả lặp lại giống hệt nhau.
    if (prev && sameCore && (prev.viewerName === entry.viewerName || entry.kind === "system" || entry.kind === "elimination")) {
      prev.count = (prev.count ?? 1) + 1;
      if (prev.viewerName !== entry.viewerName) prev.viewerName = entry.viewerName;
    } else {
      out.push({ ...entry });
    }
  }
  return out;
};

export interface HudFeedProps {
  snapshot: TikplaySnapshot;
  theme: HudTheme;
  limit?: number;
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Dòng diễn biến trực tiếp: avatar + thanh màu người gửi, elimination/winner style riêng. */
export const HudFeed = ({ snapshot, theme, limit = 6, compact = false, className, style }: HudFeedProps) => {
  const directory = buildDirectory(snapshot);
  const entries = dedupeFeed([...snapshot.feed.slice(0, limit)].reverse());
  return (
    <HudPanel
      theme={theme}
      title={compact ? "DIỄN BIẾN" : "DIỄN BIẾN TRỰC TIẾP"}
      right={
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: "#ef4444" }} />
          LIVE
        </span>
      }
      className={className}
      style={style}
      radius={compact ? 14 : 16}
      borderWidth={3}
      bodyClassName={compact ? "p-2" : "p-2.5"}
    >
      {entries.length === 0 ? (
        <div
          className={cx(
            "rounded-xl px-3 font-semibold",
            compact ? "py-2 text-[11px]" : "py-2.5 text-[12px]",
          )}
          style={{ background: theme.deep, color: theme.muted }}
        >
          Chờ tương tác đầu tiên...
        </div>
      ) : (
        <div className={compact ? "space-y-1" : "space-y-1.5"}>
          {entries.map((entry) => (
            <FeedRow key={entry.id} entry={entry} theme={theme} directory={directory} compact={compact} />
          ))}
        </div>
      )}
    </HudPanel>
  );
};
