import type { CSSProperties, ReactNode } from "react";
import { cx } from "../../../lib/cx";
import type { HudTheme } from "./theme";

export interface HudChipProps {
  theme: HudTheme;
  children: ReactNode;
  icon?: ReactNode;
  /** Màu viền + icon (mặc định theme.accent). */
  color?: string;
  muted?: boolean;
  /** Bản gọn cho khung dọc Marble Rush. */
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Chip nhỏ nền đặc, viền 2px theo chủ đề, chữ condensed đậm nghiêng. */
export const HudChip = ({ theme, children, icon, color, muted, compact, className, style }: HudChipProps) => {
  const accent = color ?? theme.accent;
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center rounded-full leading-none",
        compact ? "gap-1 px-2 py-1" : "gap-1.5 px-3 py-1.5",
        className,
      )}
      style={{
        background: theme.deep,
        border: `2px solid ${accent}`,
        color: muted ? theme.muted : theme.text,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14), 0 2px 0 rgba(0,0,0,0.4)",
        ...style,
      }}
    >
      {icon ? (
        <span className="inline-grid place-items-center" style={{ color: accent }}>
          {icon}
        </span>
      ) : null}
      <span
        className={cx(
          "font-condensed font-bold uppercase italic tabular tracking-[0.03em]",
          compact ? "text-[13px]" : "text-[16px]",
        )}
      >
        {children}
      </span>
    </span>
  );
};
