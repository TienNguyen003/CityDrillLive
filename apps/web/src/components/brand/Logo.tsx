import { useId } from "react";
import { cx } from "../../lib/cx";

export const LogoMark = ({ className }: { className?: string }) => {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={cx("h-10 w-10", className)} aria-hidden="true">
      <defs>
        <radialGradient id={`bg${id}`} cx="50%" cy="38%" r="72%">
          <stop offset="0%" stopColor="#1b2436" />
          <stop offset="100%" stopColor="#070a12" />
        </radialGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="55%" stopColor="#f5c451" />
          <stop offset="100%" stopColor="#b8860b" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30.5" fill={`url(#bg${id})`} stroke="#f5c451" strokeOpacity="0.8" strokeWidth="1.4" />
      <circle cx="32" cy="32" r="24.5" fill="none" stroke="#f5c451" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="1 4" strokeLinecap="round" />
      <path d="M32 13 L49 32 L32 51 L15 32 Z" fill="none" stroke={`url(#g${id})`} strokeWidth="1.4" strokeOpacity="0.7" />
      <path
        d="M32 17 C 28 25, 20 27, 18 32 C 24 33, 28 31, 32 26 C 36 31, 40 33, 46 32 C 44 27, 36 25, 32 17 Z"
        fill={`url(#g${id})`}
      />
      <circle cx="32" cy="32" r="2.6" fill="#f5c451" />
      <path d="M32 27 C 33.8 31, 33.8 36, 32 41 C 30.2 36, 30.2 31, 32 27 Z" fill="#f5c451" fillOpacity="0.7" />
    </svg>
  );
};

export const Logo = ({ className, compact = false }: { className?: string; compact?: boolean }) => (
  <span className={cx("inline-flex items-center gap-3", className)}>
    <LogoMark />
    {!compact && (
      <span className="flex flex-col leading-none">
        <span className="font-display text-[17px] font-semibold tracking-[0.18em] text-rice">VIETNAM</span>
        <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.42em] text-gold-400">Live Games</span>
      </span>
    )}
  </span>
);
