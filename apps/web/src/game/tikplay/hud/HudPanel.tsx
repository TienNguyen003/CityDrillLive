import type { CSSProperties, ReactNode } from "react";
import { cx } from "../../../lib/cx";
import type { HudTheme } from "./theme";

export interface HudPanelProps {
  theme: HudTheme;
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  bodyClassName?: string;
  /** Ghi đè màu viền (vd: vàng cho bảng kết quả). */
  borderColor?: string;
  radius?: number;
  borderWidth?: number;
}

/**
 * Panel HUD đặc hoàn toàn: nền đặc (không alpha, không backdrop-blur),
 * viền dày 3-4px theo chủ đề, bevel sáng phía trên, góc bo 12-16px, đổ bóng sâu.
 */
export const HudPanel = ({
  theme,
  title,
  right,
  children,
  className,
  style,
  bodyClassName,
  borderColor,
  radius = 16,
  borderWidth = 3,
}: HudPanelProps) => {
  const border = borderColor ?? theme.border;
  return (
    <div
      className={cx("overflow-hidden", className)}
      style={{
        background: theme.panel,
        border: `${borderWidth}px solid ${border}`,
        borderRadius: radius,
        boxShadow: `0 6px 0 rgba(0,0,0,0.55), 0 22px 44px -16px rgba(0,0,0,0.85), inset 0 2px 0 ${theme.bevel}, inset 0 -3px 0 rgba(0,0,0,0.35)`,
        ...style,
      }}
    >
      {title !== undefined && title !== null && (
        <div
          className="flex items-center justify-between gap-3 px-3.5 py-2"
          style={{ background: theme.panelAlt, borderBottom: `2px solid ${border}` }}
        >
          <span
            className="font-condensed text-[18px] font-bold uppercase italic leading-none tracking-[0.05em]"
            style={{ color: theme.accent }}
          >
            {title}
          </span>
          {right !== undefined && right !== null ? (
            <span
              className="font-condensed text-[15px] font-bold uppercase italic leading-none tracking-[0.06em]"
              style={{ color: theme.muted }}
            >
              {right}
            </span>
          ) : null}
        </div>
      )}
      <div className={bodyClassName ?? "p-2.5"}>{children}</div>
    </div>
  );
};
