import { useCallback, useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { CircleDot } from "lucide-react";
import type { TikplaySnapshot } from "@vlg/shared";
import { TIKPLAY_GAMES } from "@vlg/shared";
import { StageScaler } from "../StageScaler";
import { TikPlayCanvas } from "./TikPlayCanvas";
import { HudFrame } from "./hud/HudFrame";
import {
  HUD_THEMES,
  MARBLE_FRAME_H,
  MARBLE_FRAME_W,
  STAGE_H,
  STAGE_W,
  getHudTheme,
  isVerticalGame,
  type HudTheme,
} from "./hud/theme";
import { connectSocket } from "../../lib/socket";
import { cx } from "../../lib/cx";

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

type PointMapper = ((clientX: number, clientY: number, rect: DOMRect) => { x: number; y: number } | null) | null;

const useShovelInput = (
  enabled: boolean,
  mapPointRef: MutableRefObject<PointMapper>,
) => {
  const lastSent = useRef(0);
  const point = useRef({ x: 0.5, y: 0.55 });
  const activeRef = useRef(false);
  const [aim, setAim] = useState<{ x: number; y: number; active: boolean; visible: boolean }>({
    x: 0.5,
    y: 0.55,
    active: false,
    visible: false,
  });

  const send = useCallback(
    (x: number, y: number, active: boolean, punch = false) => {
      if (!enabled) return;
      const socket = connectSocket();
      socket.emit("tikplay:input", { x: clamp01(x), y: clamp01(y), active, punch });
    },
    [enabled],
  );

  const resolvePoint = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const screen = {
      x: (event.clientX - rect.left) / Math.max(1, rect.width),
      y: (event.clientY - rect.top) / Math.max(1, rect.height),
    };
    const mapped = mapPointRef.current?.(event.clientX, event.clientY, rect);
    // For 3D we send raycasted field coords; for 2D (no mapper) keep legacy screen-normalized coords.
    return { screen, field: mapped ?? screen, outside: !!mapPointRef.current && !mapped };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled) return;
    const { screen, field, outside } = resolvePoint(event);
    point.current = field;
    const active = (event.buttons & 1) === 1 && !outside;
    activeRef.current = active;
    setAim({ x: screen.x, y: screen.y, active, visible: true });
    const now = performance.now();
    if (now - lastSent.current < 40) return; // ~25Hz throttle
    lastSent.current = now;
    send(field.x, field.y, active);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled) return;
    const { screen, field, outside } = resolvePoint(event);
    point.current = field;
    if (event.button === 2) {
      setAim({ x: screen.x, y: screen.y, active: false, visible: true });
      send(field.x, field.y, false, true);
      return;
    }
    const active = !outside;
    activeRef.current = active;
    setAim({ x: screen.x, y: screen.y, active, visible: true });
    send(field.x, field.y, active);
  };

  const onPointerUp = () => {
    activeRef.current = false;
    setAim((s) => ({ ...s, active: false }));
    send(point.current.x, point.current.y, false);
  };
  const onPointerLeave = () => {
    activeRef.current = false;
    setAim((s) => ({ ...s, active: false, visible: false }));
    send(point.current.x, point.current.y, false);
  };
  const onPointerCancel = () => {
    activeRef.current = false;
    setAim((s) => ({ ...s, active: false, visible: false }));
    send(point.current.x, point.current.y, false);
  };
  const onContextMenu = (event: ReactPointerEvent<HTMLDivElement> | ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!enabled) return;
    send(point.current.x, point.current.y, false, true);
  };

  // E/G: 2D hiện không có hành vi server cho đổi công cụ/kỹ năng; giữ no-op an toàn.
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
      const key = event.key.toLowerCase();
      if (key === "e" || key === "g") {
        // no server-side tool/skill event in current protocol; do not emit fake payload
        event.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);

  return {
    handlers: { onPointerMove, onPointerDown, onPointerUp, onPointerLeave, onPointerCancel, onContextMenu },
    cursor: enabled ? "crosshair" : "default",
    aim,
  } as const;
};

/** Nền tối hai bên cho khung dọc Marble Rush (trang trí tĩnh, không che HUD/canvas). */
const VerticalBackdrop = ({ theme }: { theme: HudTheme }) => (
  <>
    <div
      className="pointer-events-none absolute inset-y-0 left-0 flex w-[656px] select-none flex-col items-center justify-center gap-4"
      style={{ opacity: 0.28 }}
    >
      <span
        className="grid h-28 w-28 place-items-center rounded-full"
        style={{ border: `4px solid ${theme.border}`, color: theme.accent, background: theme.panel }}
      >
        <CircleDot className="h-14 w-14" strokeWidth={2.2} />
      </span>
      <span className="font-condensed text-[52px] font-bold uppercase italic leading-none" style={{ color: theme.accent }}>
        Marble Rush
      </span>
      <span className="font-condensed text-[15px] font-bold uppercase italic tracking-[0.3em]" style={{ color: theme.muted }}>
        Đường đua dọc 9:16
      </span>
    </div>
    <div
      className="pointer-events-none absolute inset-y-0 right-0 flex w-[656px] select-none flex-col items-center justify-center gap-3"
      style={{ opacity: 0.28 }}
    >
      <span className="font-condensed text-[44px] font-bold uppercase italic leading-none" style={{ color: theme.border }}>
        TIKPLAY
      </span>
      <span className="font-condensed text-[68px] font-bold uppercase italic leading-none" style={{ color: theme.accent }}>
        ARCADE
      </span>
      <span className="mt-2 max-w-[420px] text-center text-[15px] font-semibold leading-snug" style={{ color: theme.muted }}>
        Gửi quà để tăng tốc, thả bom thiên hà và gọi bão hỗn loạn qua đường đua
      </span>
    </div>
  </>
);

export const TikPlayStage = ({
  snapshot,
  overlay = false,
  interactive = false,
}: {
  snapshot: TikplaySnapshot | null;
  overlay?: boolean;
  interactive?: boolean;
}) => {
  const gameId = snapshot?.game ?? null;
  const meta = TIKPLAY_GAMES[gameId ?? "tank-clash"];
  const vertical = gameId !== null && isVerticalGame(gameId);
  const theme = gameId ? getHudTheme(gameId) : HUD_THEMES["marble-rush"];
  const fieldMapperRef = useRef<PointMapper>(null);
  const shovel = useShovelInput(interactive && snapshot?.game === "shove-the-snow", fieldMapperRef);
  const showAim = interactive && snapshot?.game === "shove-the-snow" && shovel.aim.visible;

  return (
    <div className={cx("relative h-full w-full", overlay && "bg-transparent")}>
      <StageScaler width={STAGE_W} height={STAGE_H}>
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            background: vertical ? theme.sideBackdrop : `radial-gradient(circle at 50% 0%, ${meta.background} 0%, #04060b 72%)`,
            cursor: shovel.cursor,
          }}
          {...(interactive ? shovel.handlers : {})}
        >
          {vertical ? (
            <>
              {/* Marble Rush: khung dọc 9:16 ở giữa (607.5×1080), nền tối hai bên, canvas + HUD gọn bên trong. */}
              <VerticalBackdrop theme={theme} />
              <div
                className="absolute left-1/2 top-0 -translate-x-1/2 overflow-hidden"
                style={{
                  width: MARBLE_FRAME_W,
                  height: MARBLE_FRAME_H,
                  background: theme.backdrop,
                  borderRadius: 28,
                  boxShadow: `0 0 0 4px ${theme.border}, 0 0 70px rgba(139,92,246,0.4), 0 30px 80px rgba(0,0,0,0.85)`,
                }}
              >
                <TikPlayCanvas snapshot={snapshot} fieldMapperRef={fieldMapperRef} />
                <HudFrame snapshot={snapshot} />
              </div>
            </>
          ) : (
            <>
              <TikPlayCanvas snapshot={snapshot} fieldMapperRef={fieldMapperRef} />
              <HudFrame snapshot={snapshot} />
              {showAim && (
                <div
                  className="pointer-events-none absolute z-30"
                  style={{
                    left: `${clamp01(shovel.aim.x) * 100}%`,
                    top: `${clamp01(shovel.aim.y) * 100}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  <div
                    style={{
                      width: shovel.aim.active ? 44 : 34,
                      height: shovel.aim.active ? 44 : 34,
                      borderRadius: 999,
                      border: `2px solid ${shovel.aim.active ? "rgba(125,211,252,0.95)" : "rgba(255,255,255,0.75)"}`,
                      boxShadow: shovel.aim.active
                        ? "0 0 0 4px rgba(56,189,248,0.18), 0 0 18px rgba(56,189,248,0.55)"
                        : "0 0 0 2px rgba(0,0,0,0.25)",
                      background: shovel.aim.active ? "rgba(125,211,252,0.12)" : "rgba(255,255,255,0.04)",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "50%",
                      width: 4,
                      height: 4,
                      marginLeft: -2,
                      marginTop: -2,
                      borderRadius: 999,
                      background: shovel.aim.active ? "#7dd3fc" : "#ffffff",
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </StageScaler>
    </div>
  );
};
