import type { CSSProperties } from "react";
import { Crown } from "lucide-react";
import type { TikplaySnapshot } from "@vlg/shared";
import { cx } from "../../../lib/cx";
import { HudAvatar } from "./HudAvatar";
import { HudPanel } from "./HudPanel";
import type { HudTheme } from "./theme";

export interface HudLeaderboardProps {
  snapshot: TikplaySnapshot;
  theme: HudTheme;
  limit?: number;
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
}

const GOLD_BORDER = "#fbbf24";
const GOLD_BG = "linear-gradient(90deg, #3b2a06 0%, #2a1e05 100%)";

/** Bảng xếp hạng HUD: top 1 nổi bật màu vàng, avatar tròn dùng chung với feed. */
export const HudLeaderboard = ({ snapshot, theme, limit = 8, compact = false, className, style }: HudLeaderboardProps) => {
  const entries = snapshot.leaderboard.slice(0, limit);
  return (
    <HudPanel
      theme={theme}
      title={compact ? "LEADERS" : "BẢNG XẾP HẠNG"}
      right={`TOP ${limit}`}
      className={className}
      style={style}
      radius={compact ? 12 : 16}
      borderWidth={compact ? 2 : 3}
      bodyClassName={compact ? "p-1.5" : "p-2.5"}
    >
      {entries.length === 0 ? (
        <p
          className={cx("px-2 text-center font-semibold", compact ? "py-4 text-[11px]" : "py-6 text-[12px]")}
          style={{ color: theme.muted }}
        >
          Chưa có người chơi — gửi quà hoặc bình luận để tham gia!
        </p>
      ) : (
        <div className={compact ? "space-y-1" : "space-y-1.5"}>
          {entries.map((entry) => {
            const top1 = entry.rank === 1;
            return (
              <div
                key={`${entry.id}-${entry.rank}`}
                className={cx("flex items-center rounded-lg", compact ? "gap-1.5 px-1.5 py-1" : "gap-2.5 px-2.5 py-1.5")}
                style={
                  top1
                    ? { background: GOLD_BG, border: `2px solid ${GOLD_BORDER}`, boxShadow: "0 2px 0 rgba(0,0,0,0.45), inset 0 1px 0 rgba(253,230,138,0.55)" }
                    : { background: entry.rank % 2 === 0 ? theme.panelAlt : theme.deep, border: "2px solid transparent" }
                }
              >
                <span className={cx("grid shrink-0 place-items-center font-condensed font-bold italic leading-none", compact ? "w-5 text-[15px]" : "w-7 text-[20px]")} style={{ color: top1 ? "#fde047" : entry.rank <= 3 ? theme.text : theme.muted }}>
                  {top1 ? <Crown className={compact ? "h-4 w-4" : "h-6 w-6"} strokeWidth={2.6} /> : entry.rank}
                </span>
                <HudAvatar name={entry.name} avatar={entry.avatar} color={entry.color} size={compact ? 24 : 36} ringColor={top1 ? "#fde68a" : entry.color} ringWidth={top1 ? 2 : 2} />
                <div className="min-w-0 flex-1">
                  <p className={cx("truncate font-bold leading-tight", compact ? "text-[11px]" : "text-[13.5px]")} style={{ color: top1 ? "#fef3c7" : theme.text }}>{entry.name}</p>
                  <p className={cx("truncate leading-tight", compact ? "text-[9px]" : "text-[11px]")} style={{ color: top1 ? "#fcd34d" : theme.muted }}>{entry.detail}</p>
                </div>
                <span className={cx("shrink-0 font-condensed font-bold italic tabular leading-none", compact ? "text-[16px]" : "text-[21px]")} style={{ color: top1 ? "#fde047" : theme.accent }}>{entry.score}</span>
              </div>
            );
          })}
        </div>
      )}
    </HudPanel>
  );
};
