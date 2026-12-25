import { BattleAwardsSummary, BattleTeamId, GamePlayerState } from "@vlg/shared";
import { BattlePlayerRuntime } from './types/index.js';

export class RankingManager {
  public computeMvpScore(p: BattlePlayerRuntime): number {
    const killsScore = p.kills * 120;
    const damageScore = (p.damageDealt ?? 0) * 0.5;
    const assistScore = (p.assists ?? 0) * 45;
    const healScore = (p.healingDone ?? 0) * 0.4;
    const survivalScore = (p.survivalTimeSeconds ?? 0) * 2;
    const objScore = (p.contribution ?? 0) * 0.6;
    // Gifts are a monetization hook: donating visibly pushes a viewer toward MVP.
    const giftScore = (p.giftContribution ?? 0) * 0.9;
    return Math.round(killsScore + damageScore + assistScore + healScore + survivalScore + objScore + giftScore);
  }

  public getLeaderboard(players: BattlePlayerRuntime[], limit = 10): GamePlayerState[] {
    for (const p of players) {
      p.mvpScore = this.computeMvpScore(p);
    }

    return [...players]
      .sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (b.score !== a.score) return b.score - a.score;
        if (b.kills !== a.kills) return b.kills - a.kills;
        return (b.damageDealt ?? 0) - (a.damageDealt ?? 0);
      })
      .slice(0, limit);
  }

  public buildAwards(
    players: BattlePlayerRuntime[],
    winners: GamePlayerState[],
    eliminationOrder: BattlePlayerRuntime[],
    winningTeam?: BattleTeamId | null
  ): BattleAwardsSummary {
    const ranked = this.getLeaderboard(players, players.length);
    const top1 = winners[0] ?? ranked[0] ?? null;
    const top2 =
      winners[1] ??
      eliminationOrder[eliminationOrder.length - 1] ??
      ranked.find((p) => p.userId !== top1?.userId) ??
      null;
    const top3 =
      winners[2] ??
      eliminationOrder[eliminationOrder.length - 2] ??
      ranked.find((p) => p.userId !== top1?.userId && p.userId !== top2?.userId) ??
      null;

    const byMvp = [...players].sort((a, b) => (b.mvpScore ?? 0) - (a.mvpScore ?? 0));
    const byKills = [...players].sort((a, b) => b.kills - a.kills);
    const byDamage = [...players].sort((a, b) => (b.damageDealt ?? 0) - (a.damageDealt ?? 0));
    const bySupport = [...players].sort(
      (a, b) =>
        (b.healingDone ?? 0) + (b.assists ?? 0) * 50 - ((a.healingDone ?? 0) + (a.assists ?? 0) * 50)
    );

    return {
      top1,
      top2,
      top3,
      mvp: byMvp[0] ?? null,
      mostKills: byKills[0] ?? null,
      mostDamage: byDamage[0] ?? null,
      bestSupport: bySupport[0] ?? null,
      winningTeam: winningTeam ?? null,
    };
  }
}
