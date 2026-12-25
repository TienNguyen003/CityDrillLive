import type { TikplaySnapshot } from "@vlg/shared";
import { cx } from "../../../lib/cx";
import { HudAvatar } from "./HudAvatar";
import type { HudTheme } from "./theme";

export interface HudResultProps {
  snapshot: TikplaySnapshot;
  theme: HudTheme;
  compact?: boolean;
}

/** Bảng kết quả vòng: panel đặc viền vàng 4px, không blur; avatar + tên winner tra từ leaderboard/viewers. */
export const HudResult = ({ snapshot, theme, compact = false }: HudResultProps) => {
  const round = snapshot.round;
  if (round.status !== "finished") return null;

  const target = (round.winnerName ?? "").trim().toLowerCase();
  const boardMatch = target ? snapshot.leaderboard.find((entry) => entry.name.trim().toLowerCase() === target) : undefined;
  const viewerMatch = target ? snapshot.viewers.find((entry) => entry.name.trim().toLowerCase() === target) : undefined;
  const winner = boardMatch ?? viewerMatch ?? null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 grid place-items-center"
      style={{ background: "rgba(5, 3, 11, 0.78)" }}
    >
      <div
        className={cx("animate-rise-in text-center", compact ? "mx-4 w-[calc(100%-32px)] max-w-[440px] px-5 py-6" : "px-14 py-9")}
        style={{
          background: "linear-gradient(180deg, #2b1d06 0%, #180f03 100%)",
          border: "4px solid #fbbf24",
          borderRadius: compact ? 20 : 26,
          boxShadow:
            "0 8px 0 rgba(0,0,0,0.55), 0 30px 70px -18px rgba(0,0,0,0.95), inset 0 3px 0 #fde68a, inset 0 -4px 0 rgba(0,0,0,0.4)",
        }}
      >
        <p
          className="font-condensed font-bold uppercase italic leading-none tracking-[0.18em]"
          style={{ color: theme.accent, fontSize: compact ? 14 : 17 }}
        >
          KẾT QUẢ VÒNG {round.number}
        </p>
        {winner && (
          <div className={cx("flex justify-center", compact ? "mt-3" : "mt-4")}>
            <HudAvatar
              name={winner.name}
              avatar={winner.avatar}
              color={winner.color}
              size={compact ? 64 : 88}
              ringColor="#fde68a"
              ringWidth={4}
            />
          </div>
        )}
        <p
          className={cx(
            "text-gradient-gold font-condensed font-bold uppercase italic leading-[1.05]",
            compact ? "mt-2 text-[40px]" : "mt-3 text-[64px]",
          )}
          style={{ filter: "drop-shadow(0 4px 0 rgba(0,0,0,0.45))" }}
        >
          {round.winnerName ?? "Hoà"}
        </p>
        {round.winnerDetail && (
          <p className={cx("font-semibold", compact ? "mt-1 text-[13px]" : "mt-2 text-[16px]")} style={{ color: theme.muted }}>
            {round.winnerDetail}
          </p>
        )}
        <p
          className={cx(
            "font-condensed font-bold uppercase italic tracking-[0.16em]",
            compact ? "mt-4 text-[12px]" : "mt-6 text-[14px]",
          )}
          style={{ color: "#d6b25e" }}
        >
          Ván tiếp theo sẽ tự bắt đầu
        </p>
      </div>
    </div>
  );
};
