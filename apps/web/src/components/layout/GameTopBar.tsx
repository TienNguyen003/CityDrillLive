import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "../brand/Logo";
import { cx } from "../../lib/cx";

export const GameTopBar = ({
  title,
  subtitle,
  accent = "gold",
  backTo = "/",
  right,
}: {
  title: string;
  subtitle: string;
  accent?: "gold" | "jade";
  backTo?: string;
  right?: ReactNode;
}) => (
  <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/85 backdrop-blur-xl">
    <div className="mx-auto flex h-[64px] max-w-[1720px] items-center justify-between gap-4 px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Link to={backTo} className="btn-ghost btn-xs shrink-0" aria-label="Quay lại">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <LogoMark className="hidden h-8 w-8 sm:block" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold uppercase tracking-[0.22em] text-rice/85">{title}</p>
          <p className={cx("truncate text-[10px] uppercase tracking-[0.24em]", accent === "jade" ? "text-jade-300/60" : "text-gold-400/60")}>
            {subtitle}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">{right}</div>
    </div>
  </header>
);
