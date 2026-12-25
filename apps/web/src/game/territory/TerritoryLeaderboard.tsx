import { Trophy } from "lucide-react";
import type { TerritorySnapshot } from "@vlg/shared";
import { TeamBadge, ViewerAvatar } from "./TerritoryCanvas";

/**
 * Bảng xếp hạng đóng góp của viewer theo từng đội trong ván hiện tại.
 * Diện tích là số ô ròng viewer đang kiểm soát.
 */
export const TerritoryLeaderboard = ({ snapshot }: { snapshot: TerritorySnapshot }) => {
  const teams = [...snapshot.teams].sort((a, b) => a.rank - b.rank);
  return (
    <div className="panel mt-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-gold-300" />
          <h2 className="text-sm font-semibold text-rice/85">Bảng xếp hạng viewer theo đội</h2>
        </div>
        <span className="text-[11px] text-rice/35">Diện tích ròng đang kiểm soát trong ván · cập nhật realtime</span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {teams.map((team) => (
          <div
            key={team.id}
            className="rounded-xl border bg-ink-950/40 p-3"
            style={{ borderColor: `${team.color}33` }}
          >
            <div className="flex items-center gap-2">
              <TeamBadge team={team} size={24} />
              <p className="min-w-0 flex-1 truncate text-xs font-semibold text-rice/80">{team.name}</p>
              <span className="tabular text-[11px] font-bold" style={{ color: team.color }}>
                {team.pct.toFixed(1)}%
              </span>
            </div>
            <ul className="mt-2 space-y-1">
              {team.topSupporters.length === 0 ? (
                <li className="text-[10.5px] text-rice/25">Chưa có viewer đóng góp.</li>
              ) : (
                team.topSupporters.map((supporter, i) => (
                  <li key={`${supporter.name}-${i}`} className="flex items-center gap-1.5">
                    <span className="w-3 text-[9px] font-bold text-rice/35">{i + 1}</span>
                    <ViewerAvatar
                      name={supporter.name}
                      avatar={supporter.avatar}
                      color={team.color}
                      size={16}
                    />
                    <span className="min-w-0 flex-1 truncate text-[10.5px] text-rice/60">{supporter.name}</span>
                    <span className="shrink-0 text-[8px] uppercase tracking-wider text-rice/25">{supporter.title}</span>
                    <span className="tabular text-[9.5px] text-rice/35">{supporter.cells}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};
