import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { formatNumber } from "@vlg/shared";
import { cx } from "../../lib/cx";

export const Spinner = ({ className }: { className?: string }) => (
  <Loader2 className={cx("h-4 w-4 animate-spin text-gold-400", className)} />
);

export const LoadingBlock = ({ label = "Đang tải dữ liệu..." }: { label?: string }) => (
  <div className="flex min-h-[120px] flex-col items-center justify-center gap-3 text-rice/40">
    <Spinner className="h-6 w-6" />
    <p className="text-xs">{label}</p>
  </div>
);

export const ErrorBlock = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div className="rounded-xl border border-lacquer-500/25 bg-lacquer-900/15 p-4 text-sm text-lacquer-300">
    <p className="font-semibold">Không tải được dữ liệu</p>
    <p className="mt-1 text-xs leading-relaxed text-lacquer-300/70">{message}</p>
    {onRetry && (
      <button type="button" onClick={onRetry} className="btn-secondary btn-xs mt-3">
        Thử lại
      </button>
    )}
  </div>
);

export const StatusDot = ({
  status,
  label,
  pulse = false,
}: {
  status: "online" | "offline" | "warning" | "error" | "idle" | "live" | "demo";
  label?: string;
  pulse?: boolean;
}) => {
  const colors: Record<string, string> = {
    online: "bg-jade-400 shadow-[0_0_10px_rgba(45,212,191,0.8)]",
    live: "bg-lacquer-500 shadow-[0_0_10px_rgba(244,63,94,0.8)]",
    demo: "bg-gold-400 shadow-[0_0_10px_rgba(245,196,81,0.7)]",
    warning: "bg-gold-400",
    error: "bg-lacquer-500",
    offline: "bg-rice/25",
    idle: "bg-rice/25",
  };
  return (
    <span className="inline-flex items-center gap-2 text-xs text-rice/60">
      <span className={cx("relative flex h-2 w-2 rounded-full", colors[status])}>
        {(pulse || status === "live" || status === "online") && (
          <span className={cx("absolute inline-flex h-full w-full animate-ping rounded-full opacity-50", colors[status])} />
        )}
      </span>
      {label && <span>{label}</span>}
    </span>
  );
};

export const StatCard = ({
  label,
  value,
  hint,
  icon,
  accent = "gold",
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  accent?: "gold" | "red" | "jade" | "plain";
  className?: string;
}) => {
  const accentClass = {
    gold: "text-gold-300 border-gold-400/15 bg-gold-400/[0.06]",
    red: "text-lacquer-300 border-lacquer-500/15 bg-lacquer-600/[0.06]",
    jade: "text-jade-300 border-jade-400/15 bg-jade-500/[0.06]",
    plain: "text-rice/70 border-white/10 bg-white/[0.03]",
  }[accent];
  return (
    <div className={cx("panel p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-rice/40">{label}</p>
        {icon && <span className={cx("rounded-lg border p-1.5", accentClass)}>{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-bold text-rice">{value}</div>
      {hint && <div className="mt-1 text-xs text-rice/40">{hint}</div>}
    </div>
  );
};

export const SectionHeading = ({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) => (
  <div className={cx("flex flex-wrap items-end justify-between gap-4", className)}>
    <div className="max-w-2xl">
      {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
      <h2 className="font-display text-xl font-semibold text-rice md:text-2xl">{title}</h2>
      {description && <p className="mt-1.5 text-sm leading-relaxed text-rice/45">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const EmptyState = ({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 px-6 py-10 text-center">
    {icon && <div className="mb-3 text-rice/25">{icon}</div>}
    <p className="text-sm font-semibold text-rice/70">{title}</p>
    {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-rice/35">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Tabs = <T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: Array<{ id: T; label: ReactNode; badge?: ReactNode }>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) => (
  <div className={cx("inline-flex flex-wrap gap-1 rounded-xl border border-white/10 bg-ink-950/50 p-1", className)}>
    {tabs.map((tab) => (
      <button
        key={tab.id}
        type="button"
        onClick={() => onChange(tab.id)}
        className={cx(
          "relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
          value === tab.id ? "bg-gold-400/15 text-gold-200" : "text-rice/45 hover:text-rice/80",
        )}
      >
        {tab.label}
        {tab.badge !== undefined && <span className="ml-1.5 text-[10px] opacity-70">{tab.badge}</span>}
        {value === tab.id && (
          <motion.span layoutId={`tab-underline-${tabs.map((t) => t.id).join("")}`} className="absolute inset-x-2 -bottom-px h-px bg-gold-400" />
        )}
      </button>
    ))}
  </div>
);

export const AnimatedNumber = ({
  value,
  format = (n: number) => formatNumber(n),
  className,
  duration = 650,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
  duration?: number;
}) => {
  const [display, setDisplay] = useState(value);
  const displayRef = useRef(value);
  displayRef.current = display;

  useEffect(() => {
    const from = displayRef.current;
    const to = value;
    if (from === to) return;
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      // Kẹp cả hai cận: timestamp rAF có thể nhỏ hơn thời điểm bắt đầu (tab ẩn,
      // chế độ headless/virtual time), nếu không sẽ nội suy vọt ra ngoài khoảng.
      const p = Math.min(1, Math.max(0, (t - start) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (to - from) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className={cx("tabular", className)}>{format(display)}</span>;
};

export const ProgressBar = ({
  value,
  max = 100,
  className,
  barClassName,
}: {
  value: number;
  max?: number;
  className?: string;
  barClassName?: string;
}) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className={cx("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]", className)}>
      <div
        className={cx("h-full rounded-full bg-gold-400 transition-[width] duration-500", barClassName)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};
