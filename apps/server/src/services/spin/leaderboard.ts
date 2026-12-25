import type { SpinLeaderboardEntry } from "@vlg/shared";
import type { TopInstance } from "./tops.js";

export const buildLeaderboard = (tops: Iterable<TopInstance>, now: number): SpinLeaderboardEntry[] => {
  const entries: SpinLeaderboardEntry[] = [...tops].map((top) => ({
    id: top.id,
    username: top.username,
    name: top.displayName,
    avatar: top.avatar,
    type: top.typeKey,
    color: String(top.design.glow ?? top.avatar.color),
    alive: top.alive,
    hp: Math.round(top.hp * 10) / 10,
    hp_pct: Math.round(top.hpPct() * 1000) / 1000,
    damage: Math.round(top.damage * 10) / 10,
    knockouts: top.knockouts,
    survival: Math.round(top.survival(now) * 10) / 10,
    champion: top.champion,
    rank: 0,
  }));
  entries.sort(
    (x, y) =>
      Number(y.alive) - Number(x.alive) ||
      y.damage - x.damage ||
      y.knockouts - x.knockouts ||
      y.survival - x.survival,
  );
  entries.forEach((entry, index) => {
    entry.rank = index + 1;
  });
  return entries;
};
