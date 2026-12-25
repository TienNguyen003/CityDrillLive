import { useId } from "react";
import type { Province, ProvinceMotif } from "@vlg/province-data";
import { cx } from "../../lib/cx";

export const provinceInitials = (name: string): string => {
  const words = name
    .replace(/[.,]/g, " ")
    .split(/\s+/)
    .filter((w) => w && w !== "-")
    .filter((w) => !/^(tp|tỉnh|thành|phố)$/i.test(w));
  const letters = words.map((w) => w[0]?.toUpperCase() ?? "").join("");
  if (letters.length >= 2) return letters.slice(0, 3);
  return name.slice(0, 2).toUpperCase();
};

// ---------------------------------------------------------------------------
// Biểu tượng theo motif
// ---------------------------------------------------------------------------

const MotifGlyph = ({ motif }: { motif: ProvinceMotif }) => {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (motif) {
    case "lake":
      return (
        <g {...common}>
          <path d="M4 27c4-3 8-3 12 0s8 3 12 0 8-3 12 0" />
          <path d="M4 33c4-3 8-3 12 0s8 3 12 0 8-3 12 0" opacity=".5" />
          <path d="M22 24c0-5 3-9 6-11-1 5 1 8 0 11" />
          <path d="M22 24c0-3-3-6-5-8 0 4-1 6 0 8" />
        </g>
      );
    case "mountain":
      return (
        <g {...common}>
          <path d="M4 34 16 14l8 12 5-7 11 15" />
          <path d="m13 19 3-5 3 5" opacity=".6" />
          <path d="M4 34h36" opacity=".5" />
        </g>
      );
    case "beach":
      return (
        <g {...common}>
          <circle cx="30" cy="12" r="5" />
          <path d="M4 29c5-4 10-4 15 0s10 4 15 0" />
          <path d="M4 35c5-4 10-4 15 0s10 4 15 0" opacity=".5" />
          <path d="M10 27V15m0 4c-4-3-7-3-7-3m7 6c4-3 7-4 8-4" />
        </g>
      );
    case "delta":
      return (
        <g {...common}>
          <path d="M4 34c8-2 12-8 14-18m0 18c-2-8 2-15 6-18m-6 18c3-5 8-8 14-8" />
          <path d="M16 20c-3-1-5-3-6-6m12 10c1-4 4-6 7-7" opacity=".65" />
          <path d="M4 36h36" opacity=".5" />
        </g>
      );
    case "temple":
      return (
        <g {...common}>
          <path d="M6 18h32M10 18l4-7h20l4 7M12 18v14M32 18v14M8 32h28M16 32v-7h12v7" />
          <path d="M14 11h16" opacity=".5" />
        </g>
      );
    case "cave":
      return (
        <g {...common}>
          <path d="M5 34V22C5 12 12 6 22 6s17 6 17 16v12" />
          <path d="M11 34V23c0-6 5-11 11-11s11 5 11 11v11" opacity=".5" />
          <path d="M14 12l-2 6m8-9v6m8-4 2 6" />
        </g>
      );
    case "forest":
      return (
        <g {...common}>
          <path d="M14 34V20m0 0-7-1 7-9 7 9-7 1Z" />
          <path d="M27 34V24m0 0-6-1 6-8 6 8-6 1Z" opacity=".65" />
          <path d="M4 35h36" opacity=".5" />
        </g>
      );
    case "city":
      return (
        <g {...common}>
          <path d="M5 34V22h8v12M13 34V14h9v20M22 34V26h7v8M29 34V18h8v16" />
          <path d="M5 34h36" opacity=".5" />
          <path d="M16 18h3m-3 4h3m10 0h3m-3 4h3" opacity=".7" />
        </g>
      );
    case "river":
      return (
        <g {...common}>
          <path d="M14 4c-6 8 6 10 0 18s4 10 0 14" />
          <path d="M24 4c-6 8 6 10 0 18s4 10 0 14" opacity=".5" />
          <path d="M6 30l8-2 4 2 4-2 8 2" />
        </g>
      );
    case "island":
      return (
        <g {...common}>
          <path d="M8 34c4-6 10-8 16-8s12 2 16 8" />
          <path d="M22 26V12m0 4c-5-4-8-4-10-4 2 4 5 6 10 6m0-2c5-4 8-5 10-5-2 4-5 6-10 7" />
          <path d="M4 37c5-3 10-3 15 0s10 3 15 0" opacity=".5" />
        </g>
      );
    case "port":
      return (
        <g {...common}>
          <path d="M22 6v26m0-20h8l-4 6h-4" />
          <circle cx="22" cy="10" r="2.5" />
          <path d="M10 22c0 8 5 12 12 12s12-4 12-12M4 34c6-3 12-3 18 0s12 3 18 0" />
        </g>
      );
    case "waterfall":
      return (
        <g {...common}>
          <path d="M6 6h10v8h6V6h10" />
          <path d="M16 10v14m4-14v18m4-18v14" opacity=".6" />
          <path d="M6 36c6-4 12-4 18 0s12 4 18 0" />
        </g>
      );
    case "highland":
      return (
        <g {...common}>
          <path d="M4 32c6 0 6-6 12-6s6 6 12 6 6-6 12-6" />
          <path d="M4 24c6 0 6-6 12-6s6 6 12 6 6-6 12-6" opacity=".6" />
          <path d="M4 16c6 0 6-6 12-6s6 6 12 6 6-6 12-6" opacity=".35" />
        </g>
      );
    case "pagoda":
      return (
        <g {...common}>
          <path d="M11 16h26M14 16l3-5h18l3 5M17 23h20M19 23l2-4h10l2 4M21 30h12M22 30v-4h8v4" />
          <path d="M8 34h32" opacity=".5" />
        </g>
      );
    default:
      return (
        <g {...common}>
          <path d="M4 30c6-4 12-4 18 0s12 4 18 0" />
          <circle cx="30" cy="12" r="5" />
        </g>
      );
  }
};

// ---------------------------------------------------------------------------
// Huy hiệu (crest)
// ---------------------------------------------------------------------------

export const ProvinceCrest = ({
  province,
  className,
  showName = true,
}: {
  province: Province;
  className?: string;
  showName?: boolean;
}) => {
  const uid = useId().replace(/:/g, "");
  const arcId = `arc-${uid}`;
  const bgId = `pbg-${uid}`;
  const goldId = `pgold-${uid}`;
  const initials = provinceInitials(province.name);
  return (
    <svg viewBox="0 0 120 120" className={cx("h-24 w-24", className)} role="img" aria-label={`Huy hiệu ${province.name}`}>
      <defs>
        <radialGradient id={bgId} cx="50%" cy="35%" r="75%">
          <stop offset="0%" stopColor={province.primary_color} stopOpacity="0.35" />
          <stop offset="55%" stopColor="#0d1320" />
          <stop offset="100%" stopColor="#06080f" />
        </radialGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={province.secondary_color} />
          <stop offset="100%" stopColor={province.primary_color} />
        </linearGradient>
        <path id={arcId} d="M60,60 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0" fill="none" />
      </defs>
      <circle cx="60" cy="60" r="58" fill={`url(#${bgId})`} stroke={province.secondary_color} strokeOpacity="0.55" strokeWidth="1.2" />
      <circle cx="60" cy="60" r="51" fill="none" stroke={province.primary_color} strokeOpacity="0.5" strokeWidth="0.8" />
      <circle cx="60" cy="60" r="36" fill="none" stroke={province.secondary_color} strokeOpacity="0.25" strokeWidth="0.6" strokeDasharray="1 3" />
      {Array.from({ length: 24 }).map((_, i) => {
        const angle = (i / 24) * Math.PI * 2;
        const r1 = 53.5;
        const r2 = i % 3 === 0 ? 57 : 55.5;
        return (
          <line
            key={i}
            x1={60 + Math.cos(angle) * r1}
            y1={60 + Math.sin(angle) * r1}
            x2={60 + Math.cos(angle) * r2}
            y2={60 + Math.sin(angle) * r2}
            stroke={province.secondary_color}
            strokeOpacity={i % 3 === 0 ? 0.7 : 0.3}
            strokeWidth="0.8"
          />
        );
      })}
      {showName && (
        <text fill={province.secondary_color} fillOpacity="0.85" fontSize="5.6" fontWeight="700" letterSpacing="1.6">
          <textPath href={`#${arcId}`} startOffset="2%">
            {province.name.toUpperCase()} · VIỆT NAM ·
          </textPath>
        </text>
      )}
      <g transform="translate(38, 44) scale(0.75)" opacity="0.5" color={province.secondary_color}>
        <MotifGlyph motif={province.motif} />
      </g>
      <text
        x="60"
        y="66"
        textAnchor="middle"
        fill={`url(#${goldId})`}
        fontSize={initials.length > 2 ? 20 : 25}
        fontWeight="800"
        fontFamily="Be Vietnam Pro, sans-serif"
        letterSpacing="1"
      >
        {initials}
      </text>
      <path d="M60 72l2.2 4.6L67 78l-4.8 1.4L60 84l-2.2-4.6L53 78l4.8-1.4Z" fill={province.secondary_color} fillOpacity="0.9" />
    </svg>
  );
};

// ---------------------------------------------------------------------------
// Phong cảnh (scene card)
// ---------------------------------------------------------------------------

const Hills = ({ color, opacity = 0.5, y = 120 }: { color: string; opacity?: number; y?: number }) => (
  <path
    d={`M0 ${y + 30} C 40 ${y - 10}, 70 ${y + 18}, 110 ${y} C 150 ${y - 18}, 180 ${y + 12}, 220 ${y - 4} C 260 ${y - 20}, 290 ${y + 8}, 320 ${y + 20} L 320 180 L 0 180 Z`}
    fill={color}
    opacity={opacity}
  />
);

const Waves = ({ color, y, opacity = 0.5 }: { color: string; y: number; opacity?: number }) => (
  <g stroke={color} strokeOpacity={opacity} fill="none" strokeWidth="1.4">
    {[0, 8, 16].map((offset, i) => (
      <path
        key={offset}
        d={`M-10 ${y + offset} q 20 -8 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0`}
        opacity={1 - i * 0.25}
      />
    ))}
  </g>
);

const Palm = ({ x, y, scale = 1, color }: { x: number; y: number; scale?: number; color: string }) => (
  <g transform={`translate(${x},${y}) scale(${scale})`} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
    <path d="M0 0 C -2 -14, 1 -26, 4 -34" />
    <path d="M4 -34 C -6 -38, -14 -34, -16 -28 M4 -34 C 12 -40, 20 -36, 22 -30 M4 -34 C -2 -44, 2 -50, 8 -52 M4 -34 C 8 -44, 14 -46, 18 -44" />
  </g>
);

const PagodaSilhouette = ({ x, y, scale = 1, color, opacity = 0.9 }: { x: number; y: number; scale?: number; color: string; opacity?: number }) => (
  <g transform={`translate(${x},${y}) scale(${scale})`} fill={color} opacity={opacity}>
    <path d="M-22 0 h44 v-3 h-44 Z" />
    <path d="M-15 -3 h30 v-8 h-30 Z" />
    <path d="M-22 -11 h44 l-6 -5 h-32 Z" />
    <path d="M-9 -16 h18 v-8 h-18 Z" />
    <path d="M-15 -24 h30 l-5 -5 h-20 Z" />
    <path d="M-2 -29 h4 v-8 h-4 Z" />
    <path d="M0 -37 l2 4 h-4 Z" />
  </g>
);

const Boat = ({ x, y, scale = 1, color }: { x: number; y: number; scale?: number; color: string }) => (
  <g transform={`translate(${x},${y}) scale(${scale})`} fill={color}>
    <path d="M-16 0 q 16 8 32 0 l -4 6 q -12 5 -24 0 Z" opacity="0.9" />
    <path d="M2 -2 v-14 l10 12 Z" opacity="0.7" />
  </g>
);

export const ProvinceScene = ({ province, className }: { province: Province; className?: string }) => {
  const uid = useId().replace(/:/g, "");
  const skyId = `sky-${uid}`;
  const glowId = `glow-${uid}`;
  const { primary_color: primary, secondary_color: secondary, motif } = province;
  return (
    <svg viewBox="0 0 320 180" className={cx("h-full w-full", className)} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#070a12" />
          <stop offset="45%" stopColor={primary} stopOpacity="0.5" />
          <stop offset="100%" stopColor="#0a0e18" />
        </linearGradient>
        <radialGradient id={glowId}>
          <stop offset="0%" stopColor={secondary} stopOpacity="0.9" />
          <stop offset="60%" stopColor={secondary} stopOpacity="0.2" />
          <stop offset="100%" stopColor={secondary} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#${skyId})`} />
      <circle cx="236" cy="58" r="52" fill={`url(#${glowId})`} opacity="0.5" />
      <circle cx="236" cy="58" r="22" fill={secondary} opacity="0.8" />
      {Array.from({ length: 16 }).map((_, i) => (
        <circle
          key={i}
          cx={(i * 53 + 17) % 320}
          cy={(i * 29 + 12) % 100}
          r={i % 4 === 0 ? 1.1 : 0.7}
          fill="#fff7e0"
          opacity={0.2 + (i % 5) * 0.1}
        />
      ))}

      {motif === "mountain" && (
        <>
          <path d="M0 150 L60 62 L120 150 Z" fill={primary} opacity="0.55" />
          <path d="M80 150 L150 40 L230 150 Z" fill={primary} opacity="0.8" />
          <path d="M180 150 L250 70 L320 150 Z" fill={primary} opacity="0.45" />
          <path d="M150 40 l-14 22 h10 l-8 14 18 -20 h-10 Z" fill="#f8fafc" opacity="0.65" />
        </>
      )}
      {motif === "lake" && (
        <>
          <Hills color={primary} opacity={0.55} y={110} />
          <rect y="126" width="320" height="54" fill="#061019" opacity="0.7" />
          <Waves color={secondary} y={132} opacity={0.35} />
          <ellipse cx="160" cy="128" rx="70" ry="4" fill={secondary} opacity="0.18" />
          <g fill={secondary} opacity="0.9">
            {[[70, 138], [250, 142], [150, 150]].map(([x, y], i) => (
              <g key={i} transform={`translate(${x},${y})`}>
                <ellipse cx="0" cy="0" rx="7" ry="2.4" />
                <path d="M0 0 c -2 -5, -1 -8, 0 -10 c 1 2, 2 5, 0 10 Z" />
              </g>
            ))}
          </g>
        </>
      )}
      {motif === "beach" && (
        <>
          <circle cx="80" cy="56" r="26" fill={secondary} opacity="0.75" />
          <rect y="118" width="320" height="62" fill="#05202a" opacity="0.8" />
          <Waves color={secondary} y={124} opacity={0.4} />
          <path d="M0 150 q 60 -12 120 0 t 120 0 t 120 0 v 30 h -320 Z" fill="#0b2e2a" opacity="0.8" />
          <Palm x={262} y={132} scale={1.1} color={primary} />
        </>
      )}
      {motif === "delta" && (
        <>
          <Hills color={primary} opacity={0.4} y={118} />
          <rect y="128" width="320" height="52" fill="#04120f" opacity="0.75" />
          {[40, 100, 160, 220, 280].map((x, i) => (
            <g key={x} stroke={secondary} strokeOpacity={0.5 + i * 0.06} fill="none" strokeWidth="1.4">
              <path d={`M${x} 150 q -6 -20 4 -34 M${x} 150 q 6 -16 -2 -30 M${x} 150 q 14 -14 8 -28`} />
            </g>
          ))}
          <Boat x={160} y={142} scale={0.9} color={primary} />
        </>
      )}
      {motif === "temple" && (
        <>
          <Hills color={primary} opacity={0.35} y={120} />
          <PagodaSilhouette x={160} y={148} scale={1.7} color={primary} opacity={0.95} />
          <g stroke={secondary} strokeOpacity="0.4" fill="none">
            <path d="M40 150 h240 M60 150 v-18 M260 150 v-18" />
          </g>
        </>
      )}
      {motif === "cave" && (
        <>
          <path d="M0 0 h320 v70 C 260 40 220 86 160 70 C 100 54 60 96 0 64 Z" fill="#050810" />
          <g fill={primary} opacity="0.7">
            {[30, 70, 110, 190, 240, 285].map((x, i) => (
              <path key={x} d={`M${x} 0 l 7 ${20 + (i % 3) * 14} l 7 ${-(20 + (i % 3) * 14)} Z`} />
            ))}
          </g>
          <g fill={secondary} opacity="0.75">
            {[{ x: 90, y: 96, r: 5 }, { x: 130, y: 84, r: 3 }, { x: 205, y: 92, r: 4 }, { x: 250, y: 80, r: 3 }].map(({ x, y, r }) => (
              <polygon key={`${x}-${y}`} points={`${x},${y - r * 2} ${x + r},${y} ${x},${y + r * 2} ${x - r},${y}`} />
            ))}
          </g>
          <path d="M0 180 V160 C 60 140 120 168 180 154 C 240 140 280 162 320 150 V180 Z" fill="#04070d" />
        </>
      )}
      {motif === "forest" && (
        <>
          <Hills color={primary} opacity={0.35} y={112} />
          {[20, 54, 90, 126, 262, 296].map((x, i) => (
            <path
              key={x}
              d={`M${x} 156 l -12 -34 h8 l -10 -28 h8 l -6 -24 l 6 -24 h -8 l 10 -28 h -8 l 12 -34`}
              fill={primary}
              opacity={0.55 + (i % 3) * 0.12}
            />
          ))}
          <g fill={secondary} opacity="0.7">
            {[36, 84, 142, 214, 274].map((x, i) => (
              <circle key={x} cx={x} cy={120 + (i % 3) * 14} r="1.4" />
            ))}
          </g>
        </>
      )}
      {motif === "city" && (
        <>
          <g fill={primary} opacity="0.85">
            <rect x="16" y="104" width="30" height="76" />
            <rect x="54" y="82" width="24" height="98" />
            <rect x="86" y="116" width="34" height="64" />
            <rect x="128" y="70" width="28" height="110" />
            <rect x="164" y="98" width="36" height="82" />
            <rect x="208" y="60" width="26" height="120" />
            <rect x="242" y="108" width="30" height="72" />
            <rect x="280" y="88" width="24" height="92" />
          </g>
          <g fill={secondary} opacity="0.75">
            {Array.from({ length: 42 }).map((_, i) => (
              <rect key={i} x={22 + (i % 7) * 40} y={90 + Math.floor(i / 7) * 10} width="3" height="3" />
            ))}
          </g>
          <rect y="170" width="320" height="10" fill="#050810" />
        </>
      )}
      {motif === "river" && (
        <>
          <Hills color={primary} opacity={0.45} y={112} />
          <path d="M0 138 C 80 120 120 170 200 150 C 260 134 290 158 320 146 V180 H0 Z" fill="#06202a" opacity="0.9" />
          <Waves color={secondary} y={152} opacity={0.35} />
          <Boat x={120} y={148} color={secondary} />
        </>
      )}
      {motif === "island" && (
        <>
          <rect y="120" width="320" height="60" fill="#041723" />
          <Waves color={secondary} y={128} opacity={0.4} />
          <path d="M90 130 C 110 96 150 92 170 110 C 190 100 220 108 232 130 Z" fill={primary} opacity="0.9" />
          <Palm x={150} y={116} scale={1.2} color={secondary} />
          <path d="M0 160 q 80 -8 160 0 t 160 0 v 20 h -320 Z" fill="#03110c" opacity="0.8" />
        </>
      )}
      {motif === "port" && (
        <>
          <rect y="132" width="320" height="48" fill="#041019" />
          <Waves color={secondary} y={140} opacity={0.3} />
          <g stroke={primary} strokeWidth="4" fill="none" opacity="0.9">
            <path d="M40 150 v-80 h60 M100 70 v-12 h4 v12 M100 74 h28" />
            <path d="M70 150 v-60 M70 96 h22" />
          </g>
          <g fill={primary} opacity="0.85">
            <rect x="120" y="112" width="70" height="22" rx="3" />
            <rect x="132" y="96" width="30" height="16" rx="2" />
            <rect x="210" y="124" width="56" height="14" rx="2" />
          </g>
          <path d="M0 158 q 50 -6 100 0 t 100 0 t 100 0 v 22 h -300 Z" fill="#020b12" />
        </>
      )}
      {motif === "waterfall" && (
        <>
          <path d="M0 0 h120 v70 h-30 v40 h-40 V70 H0 Z" fill={primary} opacity="0.7" />
          <path d="M200 0 h120 v90 h-40 V60 h-40 v50 h-40 Z" fill={primary} opacity="0.55" />
          <g stroke={secondary} strokeOpacity="0.55" strokeWidth="1.6" fill="none">
            <path d="M124 42 v90 M136 36 v100 M148 46 v84 M160 38 v96 M172 46 v86" />
          </g>
          <ellipse cx="150" cy="146" rx="52" ry="10" fill={secondary} opacity="0.25" />
          <Waves color={secondary} y={142} opacity={0.45} />
          <path d="M0 168 q 60 -10 120 0 t 120 0 t 120 0 v 20 h -320 Z" fill="#04120f" opacity="0.9" />
        </>
      )}
      {motif === "highland" && (
        <>
          <Hills color={primary} opacity={0.4} y={100} />
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M-10 ${132 + i * 14} q 80 ${-18 + i * 2} 170 0 t 170 0`}
              stroke={secondary}
              strokeOpacity={0.2 + i * 0.1}
              strokeWidth="1.4"
              fill="none"
            />
          ))}
          <path d="M0 180 v-18 q 80 -12 160 0 t 160 0 v 18 Z" fill="#04120f" opacity="0.85" />
        </>
      )}
      {motif === "pagoda" && (
        <>
          <Hills color={primary} opacity={0.35} y={118} />
          <PagodaSilhouette x={160} y={152} scale={1.5} color={primary} />
          <PagodaSilhouette x={80} y={156} scale={0.9} color={primary} opacity={0.6} />
          <PagodaSilhouette x={248} y={154} scale={1} color={primary} opacity={0.65} />
          <g fill={secondary} opacity="0.6">
            {[50, 130, 200, 280].map((x, i) => (
              <circle key={x} cx={x} cy={60 + (i % 3) * 20} r="1.3" />
            ))}
          </g>
        </>
      )}
    </svg>
  );
};
