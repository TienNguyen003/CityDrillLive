import type { ReactNode } from "react";
import {
  Car,
  CircleDot,
  Clock,
  Crosshair,
  Eye,
  Gift,
  PawPrint,
  Radio,
  Snowflake,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { TIKPLAY_ACTIONS, TIKPLAY_GAMES, formatCompact, formatNumber } from "@vlg/shared";
import type { TikplayGameId, TikplaySnapshot, TikplayStatus } from "@vlg/shared";
import { HudChip } from "./HudChip";
import { HudFeed } from "./HudFeed";
import { HudLeaderboard } from "./HudLeaderboard";
import { HudResult } from "./HudResult";
import { SnowObjective } from "./SnowObjective";
import { getHudTheme, type HudTheme } from "./theme";

const GAME_ICON: Record<TikplayGameId, LucideIcon> = {
  "tank-clash": Crosshair,
  "blox-racers": Car,
  "battle-pet-royale": PawPrint,
  "marble-rush": CircleDot,
  "shove-the-snow": Snowflake,
};

const statusLabel = (status: TikplayStatus): string =>
  status === "running" ? "ĐANG CHẠY" : status === "paused" ? "TẠM DỪNG" : status === "finished" ? "KẾT THÚC" : "CHỜ BẮT ĐẦU";

const statusColor = (status: TikplayStatus): string =>
  status === "running" ? "#4ade80" : status === "paused" ? "#facc15" : status === "finished" ? "#f87171" : "#94a3b8";

const statusDot = (status: TikplayStatus): ReactNode => (
  <span className="h-2.5 w-2.5 rounded-full" style={{ background: statusColor(status) }} />
);

const connectionColor = (connection: TikplaySnapshot["connection"]): string =>
  connection === "live" ? "#4ade80" : connection === "demo" ? "#fbbf24" : "#f87171";

const connectionLabel = (connection: TikplaySnapshot["connection"]): string =>
  connection === "live" ? "LIVE" : connection === "demo" ? "DEMO" : "KẾT NỐI LẠI";

const formatClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const panelShadow = (theme: HudTheme): string =>
  `0 6px 0 rgba(0,0,0,0.55), 0 22px 44px -16px rgba(0,0,0,0.85), inset 0 2px 0 ${theme.bevel}, inset 0 -3px 0 rgba(0,0,0,0.35)`;

const TopBar = ({ snapshot, theme }: { snapshot: TikplaySnapshot; theme: HudTheme }) => {
  const meta = TIKPLAY_GAMES[snapshot.game];
  const Icon = GAME_ICON[snapshot.game];
  const round = snapshot.round;
  return (
    <div className="absolute left-1/2 top-3 -translate-x-1/2">
      <div
        className="flex items-center gap-3 rounded-2xl px-3 py-2"
        style={{
          background: theme.panel,
          border: `3px solid ${theme.border}`,
          borderRadius: 18,
          boxShadow: panelShadow(theme),
        }}
      >
        <span
          className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-2xl"
          style={{
            background: theme.panelAlt,
            border: `2px solid ${theme.border}`,
            color: theme.accent,
            boxShadow: "inset 0 2px 0 rgba(255,255,255,0.12)",
          }}
        >
          <Icon className="h-7 w-7" strokeWidth={2.4} />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1
              className="whitespace-nowrap font-condensed text-[32px] font-bold uppercase italic leading-none tracking-[0.01em]"
              style={{ color: theme.text }}
            >
              {meta.name}
            </h1>
            <span
              className="rounded-md px-2 py-[3px] font-condensed text-[12px] font-bold uppercase italic leading-none tracking-[0.12em]"
              style={{ background: theme.accent, color: theme.deep }}
            >
              TIKPLAY
            </span>
          </div>
          <p className="mt-1 whitespace-nowrap text-[12.5px] font-semibold leading-none" style={{ color: theme.muted }}>
            {meta.subtitle} · Vòng {round.number}
          </p>
        </div>
        <span className="mx-1 h-11 w-[2px] shrink-0 rounded-full" style={{ background: theme.deep }} />
        <div className="flex items-center gap-2">
          <HudChip theme={theme} icon={statusDot(round.status)}>
            {statusLabel(round.status)}
          </HudChip>
          <HudChip theme={theme} color={connectionColor(snapshot.connection)} icon={<Radio className="h-3.5 w-3.5" />}>
            {connectionLabel(snapshot.connection)}
          </HudChip>
          <HudChip theme={theme} icon={<Eye className="h-3.5 w-3.5" />}>
            {formatCompact(snapshot.stats.viewers)}
          </HudChip>
          <HudChip theme={theme} color="#fbbf24" icon={<Gift className="h-3.5 w-3.5" />}>
            {formatCompact(snapshot.stats.gifts)}
          </HudChip>
          {snapshot.game !== "shove-the-snow" && (
            <HudChip
              theme={theme}
              color={round.remainingSec <= 15 ? "#f87171" : theme.accent}
              icon={<Clock className="h-3.5 w-3.5" />}
            >
              {formatClock(round.remainingSec)}
            </HudChip>
          )}
        </div>
      </div>
    </div>
  );
};

const VerticalHeader = ({ snapshot, theme }: { snapshot: TikplaySnapshot; theme: HudTheme }) => {
  const meta = TIKPLAY_GAMES[snapshot.game];
  const Icon = GAME_ICON[snapshot.game];
  const round = snapshot.round;
  return (
    <div className="absolute inset-x-3 top-2 flex flex-col gap-1.5">
      <div
        className="flex items-center gap-2 rounded-xl px-2 py-1.5"
        style={{
          background: theme.panel,
          border: `2px solid ${theme.border}`,
          borderRadius: 12,
          boxShadow: panelShadow(theme),
        }}
      >
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
          style={{ background: theme.panelAlt, border: `2px solid ${theme.border}`, color: theme.accent }}
        >
          <Icon className="h-5 w-5" strokeWidth={2.4} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate font-condensed text-[22px] font-bold uppercase italic leading-none tracking-[0.01em]" style={{ color: theme.text }}>
              {meta.name}
            </h1>
            <span className="shrink-0 rounded px-1.5 py-[2px] font-condensed text-[9px] font-bold uppercase italic leading-none tracking-[0.1em]" style={{ background: theme.accent, color: theme.deep }}>
              TIKPLAY
            </span>
          </div>
          <p className="mt-0.5 truncate text-[10px] font-semibold leading-none" style={{ color: theme.muted }}>
            Vòng {round.number}
          </p>
        </div>
        <HudChip theme={theme} compact color={round.remainingSec <= 15 ? "#f87171" : theme.accent} icon={<Clock className="h-3 w-3" />}>
          {formatClock(round.remainingSec)}
        </HudChip>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1">
        <HudChip theme={theme} compact icon={statusDot(round.status)}>{statusLabel(round.status)}</HudChip>
        <HudChip theme={theme} compact color={connectionColor(snapshot.connection)} icon={<Radio className="h-3 w-3" />}>{connectionLabel(snapshot.connection)}</HudChip>
        <HudChip theme={theme} compact icon={<Eye className="h-3 w-3" />}>{formatCompact(snapshot.stats.viewers)}</HudChip>
        <HudChip theme={theme} compact color="#fbbf24" icon={<Gift className="h-3 w-3" />}>{formatCompact(snapshot.stats.gifts)}</HudChip>
      </div>
    </div>
  );
};

const ActionTicker = ({ snapshot, theme, compact = false }: { snapshot: TikplaySnapshot; theme: HudTheme; compact?: boolean }) => {
  const actions = TIKPLAY_ACTIONS[snapshot.game];

  if (compact) {
    return (
      <div
        className="flex items-center gap-2 overflow-hidden rounded-full px-2 py-1.5"
        style={{
          background: theme.panel,
          border: `2px solid ${theme.border}`,
          boxShadow: `0 4px 0 rgba(0,0,0,0.5), inset 0 1px 0 ${theme.bevel}`,
        }}
      >
        <span
          className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1"
          style={{ background: theme.accent, color: theme.deep }}
        >
          <Gift className="h-3.5 w-3.5" strokeWidth={2.6} />
          <span className="font-condensed text-[12px] font-bold uppercase italic leading-none">Quà</span>
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
          {actions.slice(0, 3).map((action) => (
            <span
              key={action.id}
              className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 leading-none"
              style={{ background: theme.deep, border: `1px solid ${theme.border}` }}
            >
              <span className="font-condensed text-[11px] font-bold italic leading-none" style={{ color: theme.accent }}>
                {action.defaultGift}
              </span>
              <span className="leading-none" style={{ color: theme.muted }}>
                →
              </span>
              <span className="whitespace-nowrap text-[10.5px] font-bold leading-none" style={{ color: theme.text }}>
                {action.label}
              </span>
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-3 rounded-2xl px-3 py-2"
      style={{
        background: theme.panel,
        border: `3px solid ${theme.border}`,
        borderRadius: 18,
        boxShadow: panelShadow(theme),
      }}
    >
      <span
        className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2"
        style={{
          background: theme.accent,
          color: theme.deep,
          boxShadow: "inset 0 2px 0 rgba(255,255,255,0.35), 0 3px 0 rgba(0,0,0,0.35)",
        }}
      >
        <Gift className="h-[18px] w-[18px]" strokeWidth={2.6} />
        <span className="font-condensed text-[16px] font-bold uppercase italic leading-none tracking-[0.04em]">Quà tặng</span>
      </span>
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        {actions.slice(0, 7).map((action) => (
          <span
            key={action.id}
            className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 leading-none"
            style={{ background: theme.deep, border: `1.5px solid ${theme.border}` }}
          >
            <Gift className="h-3.5 w-3.5" style={{ color: "#fbbf24" }} />
            <span className="whitespace-nowrap font-condensed text-[14px] font-bold italic leading-none" style={{ color: theme.accent }}>
              {action.defaultGift}
            </span>
            <span className="leading-none" style={{ color: theme.muted }}>
              →
            </span>
            <span className="whitespace-nowrap text-[12px] font-bold leading-none" style={{ color: theme.text }}>
              {action.label}
            </span>
          </span>
        ))}
      </div>
      <div className="shrink-0 text-right">
        <p
          className="font-condensed text-[16px] font-bold uppercase italic leading-none tracking-[0.06em]"
          style={{ color: theme.accent }}
        >
          TIKPLAY ARCADE
        </p>
        <p className="mt-1 whitespace-nowrap text-[11.5px] font-semibold leading-none" style={{ color: theme.muted }}>
          {formatNumber(snapshot.stats.actions)} hành động · {formatCompact(snapshot.stats.giftValue)} kim cương
        </p>
      </div>
    </div>
  );
};

const Loading = () => (
  <div className="pointer-events-none absolute inset-0 z-20 grid select-none place-items-center">
    <div className="flex flex-col items-center gap-4">
      <span className="h-11 w-11 animate-spin rounded-full border-[3px] border-white/15 border-t-amber-400" />
      <p className="font-condensed text-[15px] font-bold uppercase italic tracking-[0.24em] text-white/60">
        Đang tải TIKPLAY ARCADE...
      </p>
    </div>
  </div>
);

/**
 * HUD chung cho cả 5 game TIKPLAY.
 * - Landscape: top bar giữa trên, leaderboard trái, feed phải, ticker hành động dưới,
 *   SnowObjective giữa trên (chỉ Shove the Snow).
 * - Vertical (Marble Rush): header gọn + top 3 + ticker/feed gọn trong khung dọc.
 * Panel đặc hoàn toàn, không dùng backdrop-blur.
 */
export const HudFrame = ({ snapshot }: { snapshot: TikplaySnapshot | null }) => {
  if (!snapshot) return <Loading />;
  const theme = getHudTheme(snapshot.game);
  const vertical = theme.layout === "vertical";

  if (vertical) {
    return (
      <div className="pointer-events-none absolute inset-0 z-20 select-none">
        <VerticalHeader snapshot={snapshot} theme={theme} />
        <HudLeaderboard snapshot={snapshot} theme={theme} limit={3} compact className="absolute left-3 top-[92px] w-[250px]" />
        <div className="absolute inset-x-3 bottom-2 flex flex-col gap-1.5">
          <ActionTicker snapshot={snapshot} theme={theme} compact />
          <HudFeed snapshot={snapshot} theme={theme} limit={2} compact />
        </div>
        <HudResult snapshot={snapshot} theme={theme} compact />
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none">
      <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 200px 60px rgba(0,0,0,0.45)" }} />
      <TopBar snapshot={snapshot} theme={theme} />
      <HudLeaderboard snapshot={snapshot} theme={theme} limit={8} className="absolute left-4 top-[104px] w-[336px]" />
      <HudFeed snapshot={snapshot} theme={theme} limit={6} className="absolute right-4 top-[104px] w-[376px]" />
      {snapshot.game === "shove-the-snow" && (
        <SnowObjective
          snapshot={snapshot}
          theme={theme}
          className="absolute left-1/2 top-[94px] w-[640px] -translate-x-1/2"
        />
      )}
      <div className="absolute inset-x-3 bottom-3">
        <ActionTicker snapshot={snapshot} theme={theme} />
      </div>
      <HudResult snapshot={snapshot} theme={theme} />
    </div>
  );
};
