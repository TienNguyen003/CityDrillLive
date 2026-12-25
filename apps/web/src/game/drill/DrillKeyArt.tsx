import { useId } from "react";
import { cx } from "../../lib/cx";

/** Minh hoạ gốc cho Deep Drill - mặt cắt lòng đất theo phong cách game 2D. */
export const DrillKeyArt = ({ className }: { className?: string }) => {
  const uid = useId().replace(/:/g, "");
  const sky = `sky-${uid}`;
  const lava = `lava-${uid}`;
  const beam = `beam-${uid}`;
  const layers = [
    { y: 0, h: 42, fill: "#3b2a1e" },
    { y: 42, h: 38, fill: "#33241a" },
    { y: 80, h: 44, fill: "#2a2f3a" },
    { y: 124, h: 40, fill: "#2c2340" },
    { y: 164, h: 56, fill: "#1d1428" },
  ];
  return (
    <svg viewBox="0 0 400 220" className={cx("h-full w-full", className)} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a1626" />
          <stop offset="30%" stopColor="#241a12" />
          <stop offset="100%" stopColor="#0d0a14" />
        </linearGradient>
        <radialGradient id={lava}>
          <stop offset="0%" stopColor="#fb923c" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#ea580c" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={beam} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="400" height="220" fill={`url(#${sky})`} />
      {/* bề mặt */}
      <path d="M0 26 Q 60 18 120 26 T 260 24 T 400 28 V 0 H 0 Z" fill="#101720" />
      <path d="M0 26 Q 60 18 120 26 T 260 24 T 400 28" stroke="#f5c451" strokeOpacity="0.25" fill="none" />
      {/* các tầng địa chất */}
      {layers.map((layer, i) => (
        <g key={i}>
          <path
            d={`M0 ${layer.y + layer.h} Q 70 ${layer.y + layer.h - 10} 140 ${layer.y + layer.h} T 280 ${layer.y + layer.h - 6} T 400 ${layer.y + layer.h + 2} L 400 ${layer.y} L 0 ${layer.y} Z`}
            fill={layer.fill}
            opacity={0.85}
          />
          <path
            d={`M0 ${layer.y + layer.h} Q 70 ${layer.y + layer.h - 10} 140 ${layer.y + layer.h} T 280 ${layer.y + layer.h - 6} T 400 ${layer.y + layer.h + 2}`}
            stroke="#f5c451"
            strokeOpacity="0.08"
            fill="none"
          />
        </g>
      ))}
      {/* tinh thể */}
      {[
        [50, 100, 6, "#5eead4"],
        [86, 150, 4, "#c4b5fd"],
        [320, 92, 5, "#5eead4"],
        [352, 140, 7, "#f0abfc"],
        [270, 180, 4, "#fbbf24"],
        [120, 190, 5, "#fb7185"],
      ].map(([x, y, r, color], i) => (
        <g key={i} transform={`translate(${x},${y})`} fill={color as string} opacity="0.85">
          <polygon points={`0,${-(r as number) * 2} ${r},0 0,${(r as number) * 2} ${-(r as number)},0`} />
          <circle r={(r as number) * 0.35} fill="#fff" opacity="0.6" />
        </g>
      ))}
      {/* dung nham */}
      <ellipse cx="330" cy="206" rx="90" ry="30" fill={`url(#${lava})`} />
      <path d="M280 206 q 18 -8 36 0 t 36 0 t 36 0" stroke="#fb923c" strokeOpacity="0.7" fill="none" strokeWidth="2" />
      {/* đường hầm */}
      <path d="M170 26 V 200" stroke="#06080f" strokeWidth="30" opacity="0.7" />
      <path d="M170 26 V 200" stroke="#f5c451" strokeOpacity="0.1" strokeWidth="34" />
      {/* máy khoan */}
      <g transform="translate(170, 118)">
        <rect x="-26" y="-34" width="52" height="50" rx="12" fill="#1f2937" stroke="#f5c451" strokeOpacity="0.6" strokeWidth="1.5" />
        <rect x="-16" y="-26" width="20" height="14" rx="4" fill="#7dd3fc" opacity="0.85" />
        <circle cx="14" cy="-19" r="4" fill="#fbbf24" />
        <path d="M-12 16 L 0 42 L 12 16 Z" fill="#94a3b8" />
        <path d="M-6 22 L 0 40 L 6 22" stroke="#e2e8f0" strokeWidth="1.4" fill="none" />
        <rect x="-34" y="6" width="12" height="22" rx="3" fill="#111827" stroke="#f5c451" strokeOpacity="0.4" />
        <rect x="22" y="6" width="12" height="22" rx="3" fill="#111827" stroke="#f5c451" strokeOpacity="0.4" />
        <circle cx="-28" cy="34" r="7" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
        <circle cx="28" cy="34" r="7" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
        <path d="M0 -34 V -70" stroke="#fcd34d" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 4" />
      </g>
      <ellipse cx="170" cy="162" rx="34" ry="6" fill="#f5c451" opacity="0.12" />
      {/* hạt bụi */}
      {Array.from({ length: 22 }).map((_, i) => (
        <circle key={i} cx={(i * 67) % 400} cy={(i * 37) % 210} r={i % 4 === 0 ? 1.2 : 0.7} fill="#f5c451" opacity={0.12 + (i % 5) * 0.06} />
      ))}
    </svg>
  );
};
