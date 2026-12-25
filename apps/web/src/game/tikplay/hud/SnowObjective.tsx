import type { CSSProperties } from "react";
import { Snowflake, Timer, Trophy, Wind } from "lucide-react";
import { formatNumber } from "@vlg/shared";
import type { ShoveTheSnowSnapshot } from "@vlg/shared";
import { useNow } from "../../../lib/hooks";
import { HudPanel } from "./HudPanel";
import type { HudTheme } from "./theme";

export interface SnowObjectiveProps {
  snapshot: ShoveTheSnowSnapshot;
  theme: HudTheme;
  className?: string;
  style?: CSSProperties;
}

/** Mục tiêu dọn tuyết của Shove the Snow: gọn để không che nhà/cảnh phía sau. */
export const SnowObjective = ({ snapshot, theme, className, style }: SnowObjectiveProps) => {
  const now = useNow(400);
  const data = snapshot.data;
  const pct = Math.max(0, Math.min(100, data.clearedPct));
  const resetLeft = data.resetAt !== null ? Math.max(0, Math.ceil((data.resetAt - now) / 1000)) : null;
  const winResetLeft = data.winResetAt !== null ? Math.max(0, Math.ceil((data.winResetAt - now) / 1000)) : null;
  const blizzardLeft = data.blizzardUntil > now ? Math.ceil((data.blizzardUntil - now) / 1000) : null;
  const frozen = data.frozenUntil > now;

  return (
    <HudPanel
      theme={theme}
      title="MỤC TIÊU TUYẾT"
      right={`${data.clearedPct}% ĐÃ DỌN`}
      borderWidth={3}
      radius={14}
      className={className}
      style={style}
      bodyClassName="px-3 py-1.5"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex shrink-0 items-baseline gap-1 whitespace-nowrap">
          <span className="font-condensed text-[10px] font-bold uppercase italic tracking-[0.08em]" style={{ color: theme.muted }}>
            Còn
          </span>
          <span className="font-condensed text-[24px] font-bold italic leading-none tabular" style={{ color: theme.accent }}>
            {formatNumber(data.totalSnow)}
          </span>
          <span className="font-condensed text-[13px] font-bold italic leading-none tabular" style={{ color: theme.muted }}>
            / {formatNumber(data.targetSnow)}
          </span>
        </div>
        <div
          className="h-[14px] min-w-0 flex-1 overflow-hidden rounded-full"
          style={{ background: theme.deep, border: `2px solid ${theme.border}`, boxShadow: "inset 0 2px 0 rgba(0,0,0,0.45)" }}
        >
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${pct}%`,
              background: "linear-gradient(90deg, #0284c7 0%, #38bdf8 55%, #f0f9ff 100%)",
              boxShadow: "inset 0 2px 0 rgba(255,255,255,0.45)",
            }}
          />
        </div>
        <div className="flex shrink-0 items-center gap-2 text-[11px] font-semibold whitespace-nowrap" style={{ color: theme.text }}>
          <span className="inline-flex items-center gap-1">
            <Trophy className="h-3 w-3" style={{ color: "#fbbf24" }} />
            <b className="font-condensed text-[14px] font-bold italic leading-none tabular" style={{ color: "#fde047" }}>{data.wins}</b>
          </span>
          {resetLeft !== null && (
            <span className="inline-flex items-center gap-1" style={{ color: "#fecaca" }}>
              <Timer className="h-3 w-3" style={{ color: theme.accent2 }} />
              <b className="font-condensed text-[13px] italic tabular">{resetLeft}s</b>
            </span>
          )}
          {winResetLeft !== null && (
            <span className="inline-flex items-center gap-1" style={{ color: "#fecaca" }}>
              <Timer className="h-3 w-3" style={{ color: theme.accent2 }} />
              <b className="font-condensed text-[13px] italic tabular">thắng {winResetLeft}s</b>
            </span>
          )}
          {blizzardLeft !== null && (
            <span className="inline-flex items-center gap-1" style={{ color: "#bae6fd" }}>
              <Wind className="h-3 w-3" style={{ color: theme.accent }} />
              <b className="font-condensed text-[13px] italic tabular">{blizzardLeft}s</b>
            </span>
          )}
          {frozen && (
            <span className="inline-flex items-center gap-1" style={{ color: "#bae6fd" }}>
              <Snowflake className="h-3 w-3" style={{ color: theme.accent }} />
              <b className="font-condensed text-[12px] italic">đóng băng</b>
            </span>
          )}
        </div>
      </div>
    </HudPanel>
  );
};
