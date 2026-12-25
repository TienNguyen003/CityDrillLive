import { BattleTeamId, TeamRankingEntry } from "@vlg/shared";
import { BattlePlayerRuntime } from './types/index.js';

const ALL_TEAMS: BattleTeamId[] = ['red', 'blue', 'green', 'gold'];

export class TeamManager {
  public teamCount: 2 | 3 | 4 = 2;

  public setTeamCount(count: 2 | 3 | 4): void {
    this.teamCount = count;
  }

  public getActiveTeams(): BattleTeamId[] {
    return ALL_TEAMS.slice(0, this.teamCount);
  }

  public assignBalancedTeam(existingPlayers: BattlePlayerRuntime[]): BattleTeamId {
    const activeTeams = this.getActiveTeams();
    const counts = new Map<BattleTeamId, number>();
    for (const t of activeTeams) counts.set(t, 0);
    for (const p of existingPlayers) {
      if (p.team && counts.has(p.team)) {
        counts.set(p.team, (counts.get(p.team) ?? 0) + 1);
      }
    }

    let chosen: BattleTeamId = activeTeams[0]!;
    let minCount = Infinity;
    for (const t of activeTeams) {
      const c = counts.get(t) ?? 0;
      if (c < minCount) {
        minCount = c;
        chosen = t;
      }
    }
    return chosen;
  }

  public reassignAll(players: BattlePlayerRuntime[]): void {
    const activeTeams = this.getActiveTeams();
    players.forEach((p, idx) => {
      p.team = activeTeams[idx % activeTeams.length]!;
    });
  }

  public getRankings(players: BattlePlayerRuntime[]): TeamRankingEntry[] {
    const activeTeams = this.getActiveTeams();
    const map = new Map<BattleTeamId, TeamRankingEntry>();
    for (const t of activeTeams) {
      map.set(t, {
        team: t,
        aliveCount: 0,
        totalCount: 0,
        kills: 0,
        score: 0,
        damageDealt: 0,
      });
    }

    for (const p of players) {
      if (!p.team || !map.has(p.team)) continue;
      const entry = map.get(p.team)!;
      entry.totalCount += 1;
      if (p.alive) entry.aliveCount += 1;
      entry.kills += p.kills;
      entry.score += p.score;
      entry.damageDealt += p.damageDealt ?? 0;
    }

    return Array.from(map.values()).sort(
      (a, b) => b.aliveCount - a.aliveCount || b.score - a.score || b.kills - a.kills
    );
  }
}
