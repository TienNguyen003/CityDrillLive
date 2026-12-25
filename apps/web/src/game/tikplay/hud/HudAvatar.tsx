import { cx } from "../../../lib/cx";

export interface HudAvatarProps {
  name: string;
  avatar: string | null;
  color: string;
  size?: number;
  ringColor?: string;
  ringWidth?: number;
  className?: string;
}

/** Avatar tròn có viền dùng chung cho leaderboard + feed + bảng kết quả. */
export const HudAvatar = ({ name, avatar, color, size = 34, ringColor, ringWidth = 2, className }: HudAvatarProps) => {
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  return (
    <span
      className={cx("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full text-white", className)}
      style={{
        width: size,
        height: size,
        background: color || "#334155",
        border: `${ringWidth}px solid ${ringColor ?? color ?? "#ffffff"}`,
        boxShadow: "0 2px 0 rgba(0,0,0,0.45)",
        fontSize: Math.round(size * 0.42),
      }}
    >
      <span className="font-condensed font-bold uppercase leading-none">{initial}</span>
      {avatar && (
        <img
          src={avatar}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      )}
    </span>
  );
};
