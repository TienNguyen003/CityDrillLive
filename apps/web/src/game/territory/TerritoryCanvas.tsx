import { useEffect, useRef, useState } from "react";
import type {
  TerritoryConfig,
  TerritoryEdition,
  TerritoryFrame,
  TerritoryInit,
  TerritoryTeamRuntime,
} from "@vlg/shared";
import { TerritoryRenderer } from "./TerritoryRenderer";

/**
 * Canvas sân đấu. Nhận init (lưới gốc) và đăng ký luồng frame trực tiếp -
 * không đi qua React state để giữ 60fps.
 */
export const TerritoryCanvas = ({
  init,
  teams,
  config,
  edition,
  subscribe,
}: {
  init: TerritoryInit | null;
  teams: TerritoryTeamRuntime[];
  config: TerritoryConfig | null;
  edition: TerritoryEdition;
  subscribe: (listener: (frame: TerritoryFrame) => void) => () => void;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef({ teams, config, edition });
  dataRef.current = { teams, config, edition };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !init) return;
    const current = dataRef.current;
    if (!current.config) return;
    const renderer = new TerritoryRenderer(canvas, init, current.teams, current.config, current.edition);
    const unsubscribe = subscribe((frame) => renderer.onFrame(frame));
    return () => {
      unsubscribe();
      renderer.destroy();
    };
  }, [init, subscribe]);

  return <canvas ref={canvasRef} width={2560} height={1440} className="h-full w-full" />;
};

const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("") || "?";

/** Avatar viewer: dùng ảnh nếu có, lỗi/thiếu thì vẽ chữ cái đầu trên nền màu đội. */
export const ViewerAvatar = ({
  name,
  avatar,
  color,
  size = 26,
}: {
  name: string;
  avatar?: string | null;
  color: string;
  size?: number;
}) => {
  const [broken, setBroken] = useState(false);
  const showImage = !!avatar && !broken;
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-ink-950"
      style={{ width: size, height: size, borderColor: `${color}88` }}
      title={name}
    >
      {showImage ? (
        <img
          src={avatar ?? ""}
          alt={name}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center text-[8px] font-extrabold uppercase text-rice/85"
          style={{ background: `linear-gradient(135deg, ${color}55, #0a0e18)` }}
        >
          {initialsOf(name)}
        </span>
      )}
    </span>
  );
};

/** Huy hiệu đội: tỉnh = hình tròn màu + mã chữ; quốc gia = lá cờ, lỗi thì vẽ huy hiệu. */
export const TeamBadge = ({ team, size = 40 }: { team: TerritoryTeamRuntime; size?: number }) => {
  const [broken, setBroken] = useState(false);
  const showFlag = !!team.flagUrl && !broken;
  if (showFlag) {
    return (
      <span
        className="relative inline-flex shrink-0 overflow-hidden rounded-full border-2 bg-ink-950 shadow-[0_3px_10px_rgba(0,0,0,0.45)]"
        style={{ width: size, height: size, borderColor: `${team.color}aa` }}
      >
        <img
          src={team.flagUrl ?? ""}
          alt={team.name}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      </span>
    );
  }
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
      style={{
        width: size,
        height: size,
        borderColor: team.color,
        background: `radial-gradient(circle at 32% 26%, ${team.color}, ${team.secondaryColor}66 62%, #0a0e18)`,
      }}
      title={team.name}
    >
      <span className="text-[10px] font-extrabold tracking-wide text-white drop-shadow">{team.code}</span>
    </span>
  );
};
