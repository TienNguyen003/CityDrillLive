import type { ReactNode } from "react";
import { cx } from "../../lib/cx";

export const AdminPageHeader = ({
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
  <div className={cx("mb-6 flex flex-wrap items-end justify-between gap-4", className)}>
    <div className="max-w-2xl">
      {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
      <h1 className="font-display text-2xl font-semibold text-rice md:text-[28px]">{title}</h1>
      {description && <p className="mt-1.5 text-sm leading-relaxed text-rice/40">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const AdminPanel = ({
  title,
  subtitle,
  icon,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) => (
  <section className={cx("panel overflow-hidden", className)}>
    {(title || actions) && (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && <span className="text-gold-300/80">{icon}</span>}
          <div className="min-w-0">
            {title && <h2 className="truncate text-sm font-semibold text-rice/85">{title}</h2>}
            {subtitle && <p className="mt-0.5 truncate text-[11px] text-rice/30">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    )}
    <div className={cx("p-5", bodyClassName)}>{children}</div>
  </section>
);

export const MiniGauge = ({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
}) => (
  <div>
    <div className="flex justify-between text-[10px] text-rice/40">
      <span>{label}</span>
      <span className="tabular">
        {Math.round(value)}/{Math.round(max)}
      </span>
    </div>
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%`, background: color }}
      />
    </div>
  </div>
);
