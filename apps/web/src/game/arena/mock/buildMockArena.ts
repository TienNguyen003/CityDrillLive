import {
  ARENA_MATCH_DURATION_SEC,
  ARENA_SKILLS,
  DEFAULT_ARENA_CAPTURE,
  DEFAULT_ARENA_SCORING,
  HERITAGE_CATEGORY_LABEL,
  arenaApplyPower,
  arenaComebackFactor,
  arenaPhaseAt,
  arenaPhaseMultiplier,
  arenaReleaseExpiredLocks,
  arenaWeakestTileIndex,
  createArenaTiles,
  viewerRankFor,
} from "@vlg/shared";
import type {
  ArenaFeedEntry,
  ArenaGuard,
  ArenaSnapshot,
  ArenaSupporter,
  ArenaTeamState,
  ArenaTile,
  HeritageCategory,
  HeritageEntry,
  LeaderState,
  TeamSide,
} from "@vlg/shared";
import { heritageItemsFor } from "../data";

const PROVINCE_A = "ha-noi";
const PROVINCE_B = "ho-chi-minh";

// ---------------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------------

/** PRNG nhỏ, ổn định để mock luôn tái hiện được cùng một diễn biến. */
const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const pick = <T,>(list: T[], rng: () => number): T => list[Math.floor(rng() * list.length)] ?? list[0]!;

const heritageEntry = (
  provinceId: string,
  category: HeritageCategory,
  index: number,
): HeritageEntry | null => {
  const items = heritageItemsFor(provinceId, category);
  if (!items.length) return null;
  const item = items[index % items.length]!;
  return {
    id: item.id,
    provinceId,
    category,
    name: item.name,
    description: item.description,
    image: item.image,
    credit: item.credit,
    license: item.license,
  };
};

const makeGuard = (userId: string, name: string, giftTotal: number): ArenaGuard => ({
  userId,
  name,
  avatar: null,
  rank: viewerRankFor(giftTotal).id,
  giftTotal,
});

const makeSupporter = (userId: string, name: string, giftTotal: number): ArenaSupporter => ({
  ...makeGuard(userId, name, giftTotal),
  points: Math.round(giftTotal * 0.22),
});

const SUPPORTER_NAMES: Record<TeamSide, Array<[string, string, number]>> = {
  A: [
    ["u-ngoc-anh", "Ngọc Anh", 24_500],
    ["u-cuong-vo", "Cường Võ", 9_200],
    ["u-thu-ha", "Thu Hà", 3_200],
    ["u-lan-phuong", "Lan Phương", 780],
  ],
  B: [
    ["u-minh-khoa", "Minh Khoa", 15_600],
    ["u-bao-tran", "Bảo Trân", 8_600],
    ["u-hai-dang", "Hải Đăng", 2_400],
    ["u-my-duyen", "Mỹ Duyên", 520],
  ],
};

const VIEWER_NAMES: Record<TeamSide, string[]> = {
  A: ["Ngọc Anh", "Cường Võ", "Thu Hà", "Lan Phương", "Bảo Long", "Hồng Nhung"],
  B: ["Minh Khoa", "Bảo Trân", "Hải Đăng", "Mỹ Duyên", "Duy Minh", "Thanh Trúc"],
};

const SKILL_OFFSET_A = [200, 250, 320, 390, 0];
const SKILL_OFFSET_B = [185, 235, 305, 375, 0];

// ---------------------------------------------------------------------------
// Bơm sự kiện thủ công từ thanh điều khiển
// ---------------------------------------------------------------------------

export interface ArenaInjection {
  id: string;
  atSec: number;
  side: TeamSide;
  /** null = dồn vào ô yếu nhất của đội. */
  tileIndex: number | null;
  power: number;
  viewerName: string;
  label: string;
}

// ---------------------------------------------------------------------------
// Mô phỏng 5 ô từ giây 0 đến hiện tại bằng đúng luật dùng chung
// ---------------------------------------------------------------------------

interface SimResult {
  tiles: ArenaTile[];
  scoreA: number;
  scoreB: number;
  captures: ArenaFeedEntry[];
}

const simulateTiles = (elapsed: number, now: number, injections: ArenaInjection[]): SimResult => {
  const tiles = createArenaTiles();
  const rng = mulberry32(0x5eed1234);
  const startedAt = now - elapsed * 1000;
  const captures: ArenaFeedEntry[] = [];
  let scoreA = 0;
  let scoreB = 0;

  const bySecond = new Map<number, ArenaInjection[]>();
  for (const injection of injections) {
    if (injection.atSec < 1 || injection.atSec > elapsed) continue;
    const list = bySecond.get(injection.atSec) ?? [];
    list.push(injection);
    bySecond.set(injection.atSec, list);
  }

  const attack = (side: TeamSide, slot: number, rawPower: number, simNow: number, viewerName: string): void => {
    const second = Math.max(0, Math.floor((simNow - startedAt) / 1000));
    const multiplier = arenaPhaseMultiplier(arenaPhaseAt(second));
    const comeback = arenaComebackFactor(side, scoreA, scoreB, DEFAULT_ARENA_SCORING);
    const power = Math.max(1, Math.round(rawPower * multiplier * comeback));
    const result = arenaApplyPower(tiles[slot]!, side, power, DEFAULT_ARENA_CAPTURE, simNow);
    if (!result.applied) return;
    tiles[slot] = result.tile;
    if (side === "A") scoreA += power;
    else scoreB += power;
    if (!result.captured) return;

    const provinceId = side === "A" ? PROVINCE_A : PROVINCE_B;
    const category = result.tile.category;
    const heritage = heritageEntry(provinceId, category, Math.floor(rng() * 3));
    const guard = makeGuard(
      `sim-${side}-${simNow}-${slot}`,
      viewerName,
      500 + Math.floor(rng() * 22_000),
    );
    const previousGuard = result.tile.guard;
    tiles[slot] = { ...result.tile, guard, heritage };
    captures.push({
      id: `mock-cap-${simNow}-${slot}`,
      ts: simNow,
      kind: "capture",
      viewerName: guard.name,
      avatar: null,
      side,
      points: power,
      text: previousGuard
        ? `vừa cướp ${heritage?.name ?? HERITAGE_CATEGORY_LABEL[category]} từ ${previousGuard.name}!`
        : `vừa chiếm ${heritage?.name ?? HERITAGE_CATEGORY_LABEL[category]}!`,
    });
  };

  for (let second = 1; second <= elapsed; second++) {
    const simNow = startedAt + second * 1000;
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i]!;
      if (tile.lockedUntil !== null && tile.lockedUntil <= simNow) {
        tiles[i] = { ...tile, lockedUntil: null, lockReason: null };
      }
    }

    for (let k = 0; k < 4; k++) {
      const side: TeamSide = rng() < 0.5 ? "A" : "B";
      const power = 2 + Math.floor(rng() * 5);
      let slot = Math.floor(rng() * tiles.length);
      if (rng() < 0.62) {
        // Viewer có xu hướng dồn vào ô đội mình đang áp đảo.
        let best = 0;
        let bestScore = Number.NEGATIVE_INFINITY;
        for (let i = 0; i < tiles.length; i++) {
          const tile = tiles[i]!;
          const locked = tile.lockedUntil !== null && tile.lockedUntil > simNow;
          const value = (side === "A" ? tile.tug : -tile.tug) - (locked ? 1000 : 0);
          if (value > bestScore) {
            bestScore = value;
            best = i;
          }
        }
        slot = best;
      }
      attack(side, slot, power, simNow, pick(VIEWER_NAMES[side], rng));
    }

    for (const injection of bySecond.get(second) ?? []) {
      const slot = injection.tileIndex ?? arenaWeakestTileIndex(tiles, injection.side, simNow);
      attack(injection.side, slot, injection.power, simNow, injection.viewerName);
    }
  }

  return { tiles, scoreA, scoreB, captures };
};

// ---------------------------------------------------------------------------
// Đội
// ---------------------------------------------------------------------------

const buildTeam = (
  side: TeamSide,
  provinceId: string,
  elapsed: number,
  startedAt: number,
  score: number,
): ArenaTeamState => {
  const factor = side === "A" ? 1 : 0.94;
  const stats = {
    likes: Math.round((8_240 + elapsed * 37) * factor),
    comments: Math.round((486 + elapsed * 2.1) * factor),
    gifts: Math.round((66 + elapsed / 14) * factor),
    follows: Math.round((57 + elapsed / 28) * factor),
    shares: Math.round((24 + elapsed / 46) * factor),
    supporters: Math.round((148 + elapsed / 3.1) * factor),
  };
  const offsets = side === "A" ? SKILL_OFFSET_A : SKILL_OFFSET_B;
  const charge = Math.min(
    1_500,
    Math.round((side === "A" ? 420 : 310) + elapsed * (side === "A" ? 3.1 : 2.6)),
  );

  return {
    side,
    provinceId,
    score,
    stats,
    topSupporters: SUPPORTER_NAMES[side].map(([id, name, gift]) => makeSupporter(id, name, gift)),
    skills: ARENA_SKILLS.map((skill, index) => ({
      id: skill.id,
      readyAt: startedAt + (offsets[index] ?? 0) * 1000,
    })),
    rally: {
      charge,
      target: 1_500,
      activeUntil: null,
      used: false,
    },
  };
};

// ---------------------------------------------------------------------------
// Dòng sự kiện chung
// ---------------------------------------------------------------------------

interface FeedTemplate {
  kind: ArenaFeedEntry["kind"];
  viewerName: string;
  side: TeamSide | null;
  points: number;
  text: string;
  giftName?: string;
  giftTier?: 1 | 2 | 3 | 4;
}

const FEED_TEMPLATES: FeedTemplate[] = [
  { kind: "gift", viewerName: "Đại Gia Sài Gòn", side: "B", points: 2_500, text: "tặng Sư tử ×1", giftName: "Sư tử", giftTier: 4 },
  { kind: "comment", viewerName: "Cường Võ", side: "A", points: 2, text: "HN 3" },
  { kind: "gift", viewerName: "Lan Phương", side: "A", points: 30, text: "tặng Hoa hồng ×5", giftName: "Hoa hồng", giftTier: 1 },
  { kind: "like", viewerName: "Bảo Trân", side: "B", points: 120, text: "thả 120 tim" },
  { kind: "follow", viewerName: "Hải Đăng", side: "B", points: 10, text: "vừa theo dõi" },
  { kind: "comment", viewerName: "Mỹ Duyên", side: "B", points: 2, text: "SG 1" },
  { kind: "gift", viewerName: "Minh Khoa", side: "B", points: 150, text: "tặng Cặp sấu ×3", giftName: "Cặp sấu", giftTier: 2 },
  { kind: "share", viewerName: "Duy Minh", side: "B", points: 10, text: "chia sẻ livestream" },
  { kind: "gift", viewerName: "Chị Hoa Hồng", side: "A", points: 800, text: "dựng Di tích cho Hà Nội", giftName: "Di tích", giftTier: 3 },
  { kind: "system", viewerName: "BTC", side: null, points: 0, text: "Giờ vàng: x2 toàn bộ lực ủng hộ" },
];

const buildGenericFeed = (elapsed: number, now: number): ArenaFeedEntry[] => {
  const rotate = Math.floor(elapsed / 7) % FEED_TEMPLATES.length;
  return Array.from({ length: 10 }, (_, index) => {
    const template = FEED_TEMPLATES[(rotate + index) % FEED_TEMPLATES.length]!;
    return {
      ...template,
      id: `mock-feed-${rotate}-${index}`,
      ts: now - index * 4_200,
      avatar: null,
    };
  });
};

// ---------------------------------------------------------------------------
// Snapshot
// ---------------------------------------------------------------------------

export interface MockArenaOptions {
  elapsedSec: number;
  paused?: boolean;
  now?: number;
  injections?: ArenaInjection[];
}

export const buildMockArena = ({
  elapsedSec,
  paused = false,
  now = Date.now(),
  injections = [],
}: MockArenaOptions): ArenaSnapshot => {
  const elapsed = Math.max(0, Math.min(ARENA_MATCH_DURATION_SEC, Math.floor(elapsedSec)));
  const startedAt = now - elapsed * 1000;
  const phase = arenaPhaseAt(elapsed);
  const sim = simulateTiles(elapsed, now, injections);
  const scoreA = Math.round(1_200 + sim.scoreA * 4.2);
  const scoreB = Math.round(1_150 + sim.scoreB * 4.3);
  const teamA = buildTeam("A", PROVINCE_A, elapsed, startedAt, scoreA);
  const teamB = buildTeam("B", PROVINCE_B, elapsed, startedAt, scoreB);
  const leader: LeaderState = scoreA === scoreB ? "tie" : scoreA > scoreB ? "A" : "B";
  const counts = sim.tiles.reduce(
    (acc, tile) => {
      if (tile.owner === "A") acc.A++;
      else if (tile.owner === "B") acc.B++;
      else acc.neutral++;
      return acc;
    },
    { A: 0, B: 0, neutral: 0 },
  );
  const winner: LeaderState = counts.A > counts.B ? "A" : counts.B > counts.A ? "B" : leader;

  const totals = {
    interactions:
      teamA.stats.likes + teamB.stats.likes +
      teamA.stats.comments + teamB.stats.comments +
      teamA.stats.gifts + teamB.stats.gifts +
      teamA.stats.follows + teamB.stats.follows +
      teamA.stats.shares + teamB.stats.shares,
    likes: teamA.stats.likes + teamB.stats.likes,
    comments: teamA.stats.comments + teamB.stats.comments,
    gifts: teamA.stats.gifts + teamB.stats.gifts,
    follows: teamA.stats.follows + teamB.stats.follows,
    shares: teamA.stats.shares + teamB.stats.shares,
    viewers: teamA.stats.supporters + teamB.stats.supporters,
    giftValue: Math.round((teamA.stats.gifts + teamB.stats.gifts) * 12.5),
  };

  const recentEvents = [...sim.captures, ...buildGenericFeed(elapsed, now)]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 14);

  return {
    matchId: "mock-arena-match",
    status: paused ? "paused" : phase === "finished" ? "finished" : "running",
    phase,
    startedAt,
    durationSec: ARENA_MATCH_DURATION_SEC,
    elapsedSec: elapsed,
    remainingSec: Math.max(0, ARENA_MATCH_DURATION_SEC - elapsed),
    leader,
    teamA,
    teamB,
    tiles: sim.tiles,
    recentEvents,
    totals,
    punishment: "Phe thua mất 5% quỹ quà trận sau · nhường Trấn thủ ô trung tâm.",
    winner: phase === "finished" ? winner : null,
    connection: "live",
    autoNext: { enabled: false, nextAt: null },
    serverTime: now,
  };
};
