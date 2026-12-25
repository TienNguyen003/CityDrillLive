import {
  Crosshair,
  Flame,
  Lock,
  ShieldPlus,
  Zap,
} from "lucide-react";
import type { ArenaSkillId, ArenaTile } from "@vlg/shared";
import { resolveHeritageMedia, useProvinceMedia } from "../province/useProvinceMedia";
import type { ResolvedHeritageMedia } from "../province/useProvinceMedia";
import { CATEGORY_META, Avatar, RankChip, SafeImage, TugBar, sideColor, signed } from "./arenaUi";

const EFFECT_ICON: Record<ArenaSkillId, typeof Lock> = {
  lockdown: Lock,
  blitz: Zap,
  ambush: Crosshair,
  reinforce: ShieldPlus,
  rally: Flame,
};

export interface HeritageGridProps {
  tiles: ArenaTile[];
  now: number;
}

export const HeritageGrid = ({ tiles, now }: HeritageGridProps) => {
  const provinceMedia = useProvinceMedia();
  return (
    <div className="grid min-h-0 flex-1 grid-cols-6 grid-rows-2 gap-3">
      {[...tiles]
        .sort((a, b) => a.slot - b.slot)
        .map((tile) => (
          <div
            key={tile.id}
            className="min-h-0"
            style={{ gridColumn: tile.slot < 3 ? "span 2" : tile.slot === 3 ? "2 / span 2" : "4 / span 2" }}
          >
            <HeritageTileCard
              tile={tile}
              now={now}
              media={tile.heritage ? resolveHeritageMedia(tile.heritage, provinceMedia) : null}
            />
          </div>
        ))}
    </div>
  );
};

const HeritageTileCard = ({ tile, now, media }: { tile: ArenaTile; now: number; media: ResolvedHeritageMedia | null }) => {
  const meta = CATEGORY_META[tile.category];
  const ownerColor = sideColor(tile.owner);
  const accent = tile.owner ? ownerColor : meta.color;
  const lockedSec = tile.lockedUntil ? Math.max(0, Math.ceil((tile.lockedUntil - now) / 1000)) : 0;
  const isLocked = lockedSec > 0;
  const pA = Math.max(0, Math.min(100, Math.round(50 + tile.tug / 2)));
  const pB = 100 - pA;
  const heritage = tile.heritage;
  const image = media?.image ?? heritage?.image ?? null;
  const credit = media?.credit || heritage?.credit || "";
  const license = media?.license || heritage?.license || "";
  const Icon = meta.icon;

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden rounded-2xl border bg-ink-900/70"
      style={{
        borderColor: tile.owner ? `${ownerColor}66` : `${meta.color}30`,
        boxShadow: tile.owner
          ? `0 0 46px -18px ${ownerColor}aa, inset 0 1px 0 rgba(255,255,255,0.05)`
          : "inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-70"
        style={{ background: `radial-gradient(300px 130px at 50% 0%, ${accent}26, transparent 75%)` }}
      />

      <header className="relative flex h-[30px] shrink-0 items-center justify-between px-3">
        <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: meta.color }}>
          <Icon className="h-3 w-3" /> {meta.label}
        </span>
        <StateChip tile={tile} lockedSec={lockedSec} />
      </header>

      <div className="relative mx-2 mt-1 min-h-0 flex-1 overflow-hidden rounded-xl border border-white/[0.06]">
        <div
          className="absolute inset-0"
          style={{ background: `linear-gradient(160deg, ${meta.color}22, #0a0e18 55%, #06080f)` }}
        >
          <div className="drum-rings absolute inset-0 opacity-60" />
          <Icon
            className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 opacity-20"
            style={{ color: meta.color }}
          />
        </div>
        {image && (
          <SafeImage
            src={image}
            alt={heritage?.name ?? meta.label}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/25 to-transparent" />

        {tile.effects.length > 0 && (
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
            {tile.effects.map((effect) => {
              const EffectIcon = EFFECT_ICON[effect.kind];
              const color = sideColor(effect.side);
              const remain = Math.max(0, Math.ceil((effect.until - now) / 1000));
              return (
                <span
                  key={`${effect.kind}-${effect.until}`}
                  className="flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wider backdrop-blur"
                  style={{ borderColor: `${color}55`, background: `${color}22`, color }}
                >
                  <EffectIcon className="h-2.5 w-2.5" /> {effect.label} {remain}s
                </span>
              );
            })}
          </div>
        )}

        {tile.owner && heritage ? (
          <div className="absolute inset-x-0 bottom-0 p-2.5">
            <p className="truncate font-display text-[15px] font-semibold leading-tight text-rice">{heritage.name}</p>
            <p className="mt-0.5 truncate text-[7px] uppercase tracking-wide text-rice/35">
              {credit ? `Ảnh: ${credit}${license ? ` · ${license}` : ""}` : "Ảnh minh hoạ nội bộ"}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-white/10 bg-ink-950/75 px-1.5 py-1">
              <Avatar name={tile.guard?.name ?? "?"} src={tile.guard?.avatar} size={18} color={ownerColor} />
              <span className="text-[7px] font-bold uppercase tracking-wider" style={{ color: ownerColor }}>
                Trấn thủ
              </span>
              <span className="min-w-0 flex-1 truncate text-[9px] font-semibold text-rice/75">
                {tile.guard?.name ?? "Chưa có"}
              </span>
              {tile.guard && <RankChip rank={tile.guard.rank} compact />}
            </div>
          </div>
        ) : (
          <div className="absolute inset-x-0 bottom-0 p-2.5 text-center">
            <p className="text-[8px] font-bold uppercase tracking-[0.24em] text-rice/35">Chưa chiếm</p>
            <div className="mt-1 flex items-center justify-center gap-2.5 text-[10px] font-bold">
              <span className="text-lacquer-300">A {pA}%</span>
              <span className="text-[8px] font-normal text-rice/20">vs</span>
              <span className="text-jade-300">B {pB}%</span>
            </div>
          </div>
        )}

        {isLocked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-ink-950/65 backdrop-blur-[2px]">
            <Lock className="h-5 w-5 text-gold-300" />
            <span className="tabular text-[17px] font-bold leading-none text-gold-200">{lockedSec}s</span>
            <span className="text-[7px] font-bold uppercase tracking-[0.24em] text-rice/40">Đang khoá</span>
          </div>
        )}
      </div>

      <footer className="shrink-0 px-3 pb-2.5 pt-1.5">
        <TugBar value={tile.tug} height={8} />
        <div className="mt-1 flex items-center justify-between text-[7px] font-semibold">
          <span className="text-jade-300/80">B {pB}%</span>
          <span className="tabular text-rice/40">{signed(tile.tug)}</span>
          <span className="text-lacquer-300/80">{pA}% A</span>
        </div>
      </footer>
    </div>
  );
};

const StateChip = ({ tile, lockedSec }: { tile: ArenaTile; lockedSec: number }) => {
  if (lockedSec > 0) {
    return (
      <span className="flex items-center gap-1 rounded-full border border-gold-400/35 bg-gold-400/10 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wider text-gold-200">
        <Lock className="h-2.5 w-2.5" /> {lockedSec}s
      </span>
    );
  }
  if (tile.owner) {
    const color = sideColor(tile.owner);
    return (
      <span
        className="rounded-full border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wider"
        style={{ borderColor: `${color}55`, background: `${color}18`, color }}
      >
        Đội {tile.owner}
      </span>
    );
  }
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wider text-rice/40">
      Tranh chấp
    </span>
  );
};
