/**
 * @vlg/shared - hợp đồng dữ liệu dùng chung giữa server (nguồn chân lý) và web.
 * Mọi giá trị ở đây đều là mặc định có thể ghi đè từ bảng `settings` / bảng cấu hình.
 */

// ---------------------------------------------------------------------------
// Tiện ích chung
// ---------------------------------------------------------------------------

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const round1 = (v: number): number => Math.round(v * 10) / 10;

export const formatNumber = (n: number): string =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.round(n));

export const formatCompact = (n: number): string =>
  new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export const formatDuration = (totalSec: number): string => {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
};

export const slugify = (input: string): string =>
  input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, (m) => (m === "Đ" ? "D" : "d"))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const normalizeKeyword = (input: string): string =>
  input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, (m) => (m === "Đ" ? "D" : "d"))
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");

export const randomId = (prefix = "evt"): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

// ---------------------------------------------------------------------------
// Livestream
// ---------------------------------------------------------------------------

export type LivestreamProvider = "demo" | "bridge" | "tiktok";
export type LivestreamEventType = "comment" | "like" | "gift" | "follow" | "share";

export interface LivestreamEvent {
  /** ID duy nhất - dùng để chống trùng lặp sự kiện (idempotency). */
  id: string;
  provider: LivestreamProvider;
  type: LivestreamEventType;
  viewerId: string;
  viewerName: string;
  avatar?: string;
  comment?: string;
  giftId?: string;
  giftName?: string;
  giftCount?: number;
  /** Giá trị kim cương của quà (nếu nền tảng/bridge cung cấp) - dùng để chọn bậc quà. */
  diamondCount?: number;
  likeCount?: number;
  ts: number;
}

export type ConnectionStatus = "disconnected" | "connecting" | "connected" | "error" | "demo";

export interface LivestreamConnectionState {
  provider: LivestreamProvider;
  status: ConnectionStatus;
  label: string;
  detail?: string;
  lastEventAt: number | null;
  eventsReceived: number;
  duplicatesDropped: number;
  rateLimited: number;
  reconnects: number;
  startedAt: number | null;
}

// ---------------------------------------------------------------------------
// VIETNAM BATTLE
// ---------------------------------------------------------------------------

export type BattleStatus = "idle" | "running" | "paused" | "finished";
export type TeamSide = "A" | "B";
export type LeaderState = TeamSide | "tie";

export type LikeTeamPolicy = "last-team" | "split" | "none" | "auto";

/**
 * Nguồn duy nhất cho các giá trị LikeTeamPolicy - dùng chung bởi validation
 * máy chủ và giao diện để tránh lệch schema khi thêm chính sách mới.
 */
export const LIKE_TEAM_POLICIES = ["auto", "last-team", "split", "none"] as const;

export const LIKE_TEAM_POLICY_LABEL: Record<LikeTeamPolicy, string> = {
  auto: "Đội gần nhất, chưa có thì chia đôi",
  "last-team": "Chỉ đội ủng hộ gần nhất",
  split: "Chia đều hai đội",
  none: "Không cộng đội",
};

export interface BattleScoringConfig {
  pointsPerLike: number;
  pointsPerComment: number;
  pointsPerFollow: number;
  pointsPerShare: number;
  /** Điểm mỗi đơn vị quà (giá trị quà lấy từ Gift Manager). */
  pointsPerGiftUnit: number;
  likeTeamPolicy: LikeTeamPolicy;
  maxLikesPerUserPerSecond: number;
  maxEventsPerUserPerMinute: number;
  /** Cửa sổ chống spam (ms) cho comment trùng nội dung của cùng một người. */
  duplicateCommentWindowMs: number;
}

export interface BattleTeamConfig {
  provinceId: string;
  keywords: string[];
}

export interface BattleConfig {
  teamA: BattleTeamConfig;
  teamB: BattleTeamConfig;
  durationSec: number;
  overtimeSec: number;
  /** Điểm mục tiêu để kết thúc sớm; null = chỉ kết thúc theo thời gian. */
  targetScore: number | null;
  scoring: BattleScoringConfig;
  autoSpotlight: boolean;
  theme: BattleTheme;
}

export type BattleTheme = "heritage" | "royal" | "neon";

export const DEFAULT_SCORING: BattleScoringConfig = {
  pointsPerLike: 1,
  pointsPerComment: 3,
  pointsPerFollow: 10,
  pointsPerShare: 5,
  pointsPerGiftUnit: 1,
  likeTeamPolicy: "auto",
  maxLikesPerUserPerSecond: 5,
  maxEventsPerUserPerMinute: 120,
  duplicateCommentWindowMs: 4000,
};

export interface BattleTeamState {
  side: TeamSide;
  provinceId: string;
  score: number;
  likes: number;
  comments: number;
  gifts: number;
  follows: number;
  shares: number;
  giftValue: number;
  supporters: number;
  topSupporters: Array<{ name: string; points: number }>;
}

export interface BattleFeedEvent {
  id: string;
  ts: number;
  type: LivestreamEventType;
  viewerName: string;
  side: TeamSide | null;
  points: number;
  text?: string;
  giftName?: string;
  giftCount?: number;
  icon?: string;
}

export interface SpotlightPayload {
  /** Nonce để client luôn phát lại animation khi nhà vô địch tạm thời đổi. */
  nonce: string;
  provinceId: string;
  reason: "leader" | "start" | "admin" | "tie";
  since: number;
}

export interface BattleSnapshot {
  matchId: string | null;
  status: BattleStatus;
  config: BattleConfig | null;
  teamA: BattleTeamState | null;
  teamB: BattleTeamState | null;
  leader: LeaderState;
  previousLeader: LeaderState;
  spotlight: SpotlightPayload | null;
  elapsedSec: number;
  remainingSec: number;
  overtime: boolean;
  winner: LeaderState | null;
  startedAt: number | null;
  endedAt: number | null;
  recentEvents: BattleFeedEvent[];
  totals: {
    interactions: number;
    giftValue: number;
    viewers: number;
    likes: number;
    comments: number;
    gifts: number;
    follows: number;
  };
  serverTime: number;
}

export const EMPTY_BATTLE_SNAPSHOT: BattleSnapshot = {
  matchId: null,
  status: "idle",
  config: null,
  teamA: null,
  teamB: null,
  leader: "tie",
  previousLeader: "tie",
  spotlight: null,
  elapsedSec: 0,
  remainingSec: 0,
  overtime: false,
  winner: null,
  startedAt: null,
  endedAt: null,
  recentEvents: [],
  totals: {
    interactions: 0,
    giftValue: 0,
    viewers: 0,
    likes: 0,
    comments: 0,
    gifts: 0,
    follows: 0,
  },
  serverTime: 0,
};

export interface MatchHistoryRow {
  id: string;
  provinceA: string;
  provinceB: string;
  scoreA: number;
  scoreB: number;
  winner: TeamSide | "tie" | null;
  status: BattleStatus;
  startedAt: number | null;
  endedAt: number | null;
  durationSec: number;
  interactions: number;
  giftValue: number;
}

// ---------------------------------------------------------------------------
// VIETNAM BATTLE - SÂN KHẤU TRANH GIÀNH Ô DI SẢN
// Hợp đồng dữ liệu cho màn /battle thế hệ mới: 5 ô di sản, kéo co hai đội,
// 6 giai đoạn trận đấu, kỹ năng và danh hiệu viewer.
// ---------------------------------------------------------------------------

export type ArenaStatus = "idle" | "running" | "paused" | "finished";

export type ArenaPhase = "lobby" | "kickoff" | "clash" | "golden" | "endgame" | "finished";

export const ARENA_PHASE_ORDER: ArenaPhase[] = [
  "lobby",
  "kickoff",
  "clash",
  "golden",
  "endgame",
  "finished",
];

export const ARENA_PHASE_LABEL: Record<ArenaPhase, string> = {
  lobby: "Phòng chờ",
  kickoff: "Khởi động",
  clash: "Giao tranh",
  golden: "Giờ vàng",
  endgame: "Nước rút",
  finished: "Kết thúc",
};

export const ARENA_PHASE_HINT: Record<ArenaPhase, string> = {
  lobby: "Chờ trận đấu bắt đầu - chọn phe bằng bình luận",
  kickoff: "Chỉ like & bình luận · kỹ năng chưa mở",
  clash: "Quà tặng và kỹ năng đã mở khoá",
  golden: "x2 toàn bộ lực ủng hộ trong 2 phút",
  endgame: "x2 lực · ẩn điểm · mọi thứ đều có thể lật ngược",
  finished: "Công bố đội thắng và vinh danh người ủng hộ",
};

export interface ArenaPhaseConfig {
  phase: Exclude<ArenaPhase, "lobby" | "finished">;
  durationSec: number;
}

/** Thời lượng mặc định từng giai đoạn - có thể ghi đè trong config.json của game. */
export const DEFAULT_ARENA_PHASES: ArenaPhaseConfig[] = [
  { phase: "kickoff", durationSec: 120 },
  { phase: "clash", durationSec: 300 },
  { phase: "golden", durationSec: 120 },
  { phase: "endgame", durationSec: 60 },
];

export const ARENA_MATCH_DURATION_SEC = DEFAULT_ARENA_PHASES.reduce((sum, p) => sum + p.durationSec, 0);

export const ARENA_PHASE_START_SEC: Record<ArenaPhase, number> = (() => {
  const starts = { lobby: 0, finished: ARENA_MATCH_DURATION_SEC } as Record<ArenaPhase, number>;
  let elapsed = 0;
  for (const p of DEFAULT_ARENA_PHASES) {
    starts[p.phase] = elapsed;
    elapsed += p.durationSec;
  }
  return starts;
})();

export const arenaPhaseAt = (elapsedSec: number): ArenaPhase => {
  if (!Number.isFinite(elapsedSec) || elapsedSec < 0) return "lobby";
  for (const p of DEFAULT_ARENA_PHASES) {
    if (elapsedSec < ARENA_PHASE_START_SEC[p.phase] + p.durationSec) return p.phase;
  }
  return "finished";
};

// ---- Danh hiệu viewer (lưu tích luỹ qua các trận) ----

export type ViewerRank = "linh" | "doi-truong" | "tri-huyen" | "thai-thu" | "tran-thu";

export interface ViewerRankDef {
  id: ViewerRank;
  label: string;
  minGift: number;
  color: string;
}

export const VIEWER_RANKS: ViewerRankDef[] = [
  { id: "linh", label: "Lính", minGift: 0, color: "#94a3b8" },
  { id: "doi-truong", label: "Đội trưởng", minGift: 500, color: "#38bdf8" },
  { id: "tri-huyen", label: "Tri huyện", minGift: 2_000, color: "#a78bfa" },
  { id: "thai-thu", label: "Thái thú", minGift: 8_000, color: "#f5c451" },
  { id: "tran-thu", label: "Trấn thủ", minGift: 20_000, color: "#fb7185" },
];

export const viewerRankFor = (giftTotal: number): ViewerRankDef => {
  let result = VIEWER_RANKS[0]!;
  for (const rank of VIEWER_RANKS) if (giftTotal >= rank.minGift) result = rank;
  return result;
};

// ---- 5 loại ô di sản ----

export type HeritageCategory = "relic" | "food" | "festival" | "culture" | "specialty";

export const HERITAGE_CATEGORIES: HeritageCategory[] = [
  "relic",
  "food",
  "festival",
  "culture",
  "specialty",
];

export const HERITAGE_CATEGORY_LABEL: Record<HeritageCategory, string> = {
  relic: "Di tích",
  food: "Món ăn",
  festival: "Lễ hội",
  culture: "Văn hoá",
  specialty: "Đặc sản",
};

export interface HeritageEntry {
  id: string;
  provinceId: string;
  category: HeritageCategory;
  name: string;
  description: string;
  image: string | null;
  credit: string;
  license: string;
}

// ---- Viewer / hộ vệ ô ----

export interface ArenaGuard {
  userId: string;
  name: string;
  avatar: string | null;
  rank: ViewerRank;
  giftTotal: number;
}

export interface ArenaSupporter extends ArenaGuard {
  points: number;
}

// ---- Kỹ năng gắn vào ô ----

export type ArenaSkillId = "lockdown" | "blitz" | "ambush" | "reinforce" | "rally";

export interface ArenaSkillDef {
  id: ArenaSkillId;
  name: string;
  description: string;
  cooldownSec: number;
}

export const ARENA_SKILLS: ArenaSkillDef[] = [
  { id: "lockdown", name: "Phong toả", description: "Khoá 1 ô trong 20 giây, đối phương không đánh vào được.", cooldownSec: 90 },
  { id: "blitz", name: "Chiếm nhanh", description: "Đẩy thanh giằng co của 1 ô tăng vọt.", cooldownSec: 75 },
  { id: "ambush", name: "Phục kích", description: "Đặt bẫy: đối phương đánh vào sẽ bị trừ ngược lực.", cooldownSec: 80 },
  { id: "reinforce", name: "Tiếp viện", description: "Bơm lực vào ô đang sắp mất.", cooldownSec: 70 },
  { id: "rally", name: "Tổng lực", description: "Cả phòng góp đủ ngưỡng: x2 lực toàn bộ trong 15 giây. Mỗi đội 1 lần/trận.", cooldownSec: 0 },
];

export const ARENA_SKILL_BY_ID: Record<ArenaSkillId, ArenaSkillDef> = Object.fromEntries(
  ARENA_SKILLS.map((skill) => [skill.id, skill]),
) as Record<ArenaSkillId, ArenaSkillDef>;

export interface ArenaTileEffect {
  kind: ArenaSkillId;
  side: TeamSide;
  until: number;
  label: string;
}

// ---- Ô di sản ----

export interface ArenaTile {
  id: string;
  /** Vị trí 0..4 trên lưới 5 ô. */
  slot: number;
  category: HeritageCategory;
  /** -100 = đội B hoàn toàn; +100 = đội A hoàn toàn; 0 = trung lập. */
  tug: number;
  owner: TeamSide | null;
  guard: ArenaGuard | null;
  heritage: HeritageEntry | null;
  lockedUntil: number | null;
  lockReason: "capture" | "skill" | null;
  effects: ArenaTileEffect[];
}

// ---- Đội ----

export interface ArenaTeamStats {
  likes: number;
  comments: number;
  gifts: number;
  follows: number;
  shares: number;
  supporters: number;
}

export interface ArenaSkillState {
  id: ArenaSkillId;
  /** Thời điểm (ms) kỹ năng sẵn sàng trở lại. */
  readyAt: number;
}

export interface ArenaRallyState {
  charge: number;
  target: number;
  activeUntil: number | null;
  used: boolean;
}

export interface ArenaTeamState {
  side: TeamSide;
  provinceId: string;
  score: number;
  stats: ArenaTeamStats;
  topSupporters: ArenaSupporter[];
  skills: ArenaSkillState[];
  rally: ArenaRallyState;
}

// ---- Dòng sự kiện ----

export type ArenaFeedKind =
  | "like"
  | "comment"
  | "gift"
  | "follow"
  | "share"
  | "capture"
  | "skill"
  | "system";

export interface ArenaFeedEntry {
  id: string;
  ts: number;
  kind: ArenaFeedKind;
  viewerName: string;
  avatar: string | null;
  side: TeamSide | null;
  points: number;
  text: string;
  giftName?: string;
  /** Bậc quà 1..4: nhỏ, vừa, lớn, cực lớn. */
  giftTier?: 1 | 2 | 3 | 4;
}

// ---- Tổng hợp toàn trận ----

export interface ArenaTotals {
  interactions: number;
  likes: number;
  comments: number;
  gifts: number;
  follows: number;
  shares: number;
  viewers: number;
  giftValue: number;
}

/** Tự mở trận kế tiếp sau khi trận trước kết thúc (5-10 giây, tỉnh ngẫu nhiên). */
export interface ArenaAutoNextState {
  enabled: boolean;
  /** Thời điểm (ms) trận mới sẽ bắt đầu; null khi chưa lên lịch. */
  nextAt: number | null;
}

export interface ArenaSnapshot {
  matchId: string | null;
  status: ArenaStatus;
  phase: ArenaPhase;
  startedAt: number | null;
  durationSec: number;
  elapsedSec: number;
  remainingSec: number;
  leader: LeaderState;
  teamA: ArenaTeamState | null;
  teamB: ArenaTeamState | null;
  tiles: ArenaTile[];
  recentEvents: ArenaFeedEntry[];
  totals: ArenaTotals;
  punishment: string;
  winner: LeaderState | null;
  connection: "live" | "reconnecting" | "demo";
  autoNext: ArenaAutoNextState;
  serverTime: number;
}

export const EMPTY_ARENA_SNAPSHOT: ArenaSnapshot = {
  matchId: null,
  status: "idle",
  phase: "lobby",
  startedAt: null,
  durationSec: ARENA_MATCH_DURATION_SEC,
  elapsedSec: 0,
  remainingSec: ARENA_MATCH_DURATION_SEC,
  leader: "tie",
  teamA: null,
  teamB: null,
  tiles: [],
  recentEvents: [],
  totals: {
    interactions: 0,
    likes: 0,
    comments: 0,
    gifts: 0,
    follows: 0,
    shares: 0,
    viewers: 0,
    giftValue: 0,
  },
  punishment: "",
  winner: null,
  connection: "demo",
  autoNext: { enabled: true, nextAt: null },
  serverTime: 0,
};

// ---- Luật tranh ô: hàm thuần, dùng chung giữa engine máy chủ và mock giao diện ----

export interface ArenaCaptureRules {
  /** Ngưỡng ± để chiếm ô. */
  threshold: number;
  /** Thời gian khoá ô sau khi chiếm (giây). */
  lockSec: number;
}

export const DEFAULT_ARENA_CAPTURE: ArenaCaptureRules = { threshold: 100, lockSec: 30 };

export interface ArenaScoringConfig {
  perLike: number;
  perComment: number;
  perFollow: number;
  perShare: number;
  /** Lực mỗi kim cương của quà. */
  perGiftDiamond: number;
  goldenMultiplier: number;
  endgameMultiplier: number;
  /** Đội dẫn quá ngưỡng này (%) thì đội còn lại được bù lực. */
  comebackLeadPct: number;
  comebackFactor: number;
}

export const DEFAULT_ARENA_SCORING: ArenaScoringConfig = {
  perLike: 1,
  perComment: 2,
  perFollow: 10,
  perShare: 10,
  perGiftDiamond: 0.2,
  goldenMultiplier: 2,
  endgameMultiplier: 2,
  comebackLeadPct: 60,
  comebackFactor: 1.35,
};

export interface ArenaCommandTeam {
  side: TeamSide;
  /** Mã/tên tỉnh nhận diện trong bình luận: "HN", "Hà Nội"... */
  aliases: string[];
}

export interface ArenaCommand {
  side: TeamSide;
  /** 0..4 nếu viewer ghi rõ số ô, null thì dồn vào ô yếu nhất. */
  tileIndex: number | null;
  /** Alias khớp được - hiển thị lại trong feed. */
  alias: string;
}

/**
 * Phân tích cú pháp "<tên/mã tỉnh> <số ô>".
 * - "HN 3"   -> đội A, ô 3
 * - "SG 1"   -> đội B, ô 1
 * - "Hà Nội" -> đội A, ô yếu nhất
 * - câu nói khác có chứa alias vẫn nhận diện được (alias dài khớp substring).
 */
export const parseArenaCommand = (
  comment: string,
  teams: ArenaCommandTeam[],
  tileCount = HERITAGE_CATEGORIES.length,
): ArenaCommand | null => {
  const normalized = normalizeKeyword(comment);
  if (!normalized) return null;
  const tokens = normalized.split(/[^a-z0-9]+/).filter(Boolean);

  let best: { side: TeamSide; alias: string; weight: number } | null = null;
  for (const team of teams) {
    for (const raw of team.aliases) {
      const alias = normalizeKeyword(raw);
      if (!alias) continue;
      const matched =
        alias.length <= 2 ? tokens.includes(alias) : normalized === alias || normalized.includes(alias);
      if (!matched) continue;
      const weight = alias.length + (normalized === alias ? 100 : 0);
      if (!best || weight > best.weight) best = { side: team.side, alias: raw, weight };
    }
  }
  if (!best) return null;

  let tileIndex: number | null = null;
  for (const token of tokens) {
    if (!/^\d{1,2}$/.test(token)) continue;
    const value = Number(token);
    if (value >= 1 && value <= tileCount) tileIndex = value - 1;
  }
  return { side: best.side, tileIndex, alias: best.alias };
};

/**
 * Ô "yếu nhất" của một đội: ô mà đội đó đang bị đẩy lùi nhiều nhất.
 * Ô đang khoá bị phạt để viewer dồn sang ô còn đánh được.
 */
export const arenaWeakestTileIndex = (tiles: ArenaTile[], side: TeamSide, now = 0): number => {
  if (tiles.length === 0) return 0;
  let bestIndex = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i]!;
    const locked = tile.lockedUntil !== null && tile.lockedUntil > now;
    const score = (side === "A" ? tile.tug : -tile.tug) + (locked ? 1000 : 0);
    if (score < bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }
  return bestIndex;
};

export const createArenaTiles = (): ArenaTile[] =>
  HERITAGE_CATEGORIES.map((category, slot) => ({
    id: `tile-${category}`,
    slot,
    category,
    tug: 0,
    owner: null,
    guard: null,
    heritage: null,
    lockedUntil: null,
    lockReason: null,
    effects: [],
  }));

/** Bỏ khoá đã hết hạn - gọi mỗi nhịp hoặc trước khi xử lý sự kiện. */
export const arenaReleaseExpiredLocks = (tiles: ArenaTile[], now: number): ArenaTile[] =>
  tiles.map((tile) =>
    tile.lockedUntil !== null && tile.lockedUntil <= now
      ? { ...tile, lockedUntil: null, lockReason: null }
      : tile,
  );

export interface ArenaPowerResult {
  tile: ArenaTile;
  /** Lực có được áp dụng không (ô khoá hoặc power <= 0 thì không). */
  applied: boolean;
  captured: boolean;
  previousOwner: TeamSide | null;
}

/**
 * Đẩy lực vào một ô. Chạm ngưỡng ±threshold thì đội tương ứng CHIẾM ô và ô
 * bị khoá lockSec giây. Ô đã thuộc về đội đó thì chỉ giữ nguyên chủ.
 */
export const arenaApplyPower = (
  tile: ArenaTile,
  side: TeamSide,
  power: number,
  rules: ArenaCaptureRules = DEFAULT_ARENA_CAPTURE,
  now = 0,
): ArenaPowerResult => {
  if (!(power > 0)) return { tile, applied: false, captured: false, previousOwner: tile.owner };
  if (tile.lockedUntil !== null && tile.lockedUntil > now) {
    return { tile, applied: false, captured: false, previousOwner: tile.owner };
  }
  const direction = side === "A" ? 1 : -1;
  const tug = clamp(tile.tug + direction * power, -rules.threshold, rules.threshold);
  const reached = side === "A" ? tug >= rules.threshold : tug <= -rules.threshold;
  if (!reached || tile.owner === side) {
    return { tile: { ...tile, tug }, applied: true, captured: false, previousOwner: tile.owner };
  }
  return {
    tile: {
      ...tile,
      tug,
      owner: side,
      lockedUntil: now + rules.lockSec * 1000,
      lockReason: "capture",
      effects: [],
    },
    applied: true,
    captured: true,
    previousOwner: tile.owner,
  };
};

export const arenaTileCounts = (tiles: ArenaTile[]): { A: number; B: number; neutral: number } => {
  const counts = { A: 0, B: 0, neutral: 0 };
  for (const tile of tiles) {
    if (tile.owner === "A") counts.A++;
    else if (tile.owner === "B") counts.B++;
    else counts.neutral++;
  }
  return counts;
};

export const arenaSupportShare = (scoreA: number, scoreB: number): number => {
  const total = scoreA + scoreB;
  return total <= 0 ? 50 : Math.round((scoreA / total) * 100);
};

export const arenaPhaseMultiplier = (
  phase: ArenaPhase,
  scoring: ArenaScoringConfig = DEFAULT_ARENA_SCORING,
): number =>
  phase === "golden" ? scoring.goldenMultiplier : phase === "endgame" ? scoring.endgameMultiplier : 1;

/** Đội đang thua xa (> comebackLeadPct) được nhân lực để bám đuổi. */
export const arenaComebackFactor = (
  side: TeamSide,
  scoreA: number,
  scoreB: number,
  scoring: ArenaScoringConfig = DEFAULT_ARENA_SCORING,
): number => {
  const total = scoreA + scoreB;
  if (total <= 0) return 1;
  const share = ((side === "A" ? scoreA : scoreB) / total) * 100;
  return share < 100 - scoring.comebackLeadPct ? scoring.comebackFactor : 1;
};

// ---------------------------------------------------------------------------
// Quà tặng (Gift Manager)
// ---------------------------------------------------------------------------

export type GiftActionType =
  | "battle_points"
  | "drill_help"
  | "drill_harm"
  | "neutral";

export interface GiftMapping {
  id: string;
  provider: string;
  giftId: string;
  giftName: string;
  image: string | null;
  points: number;
  target: "battle" | "drill" | "both";
  actionType: GiftActionType;
  drillActionId: string | null;
  enabled: boolean;
  hitCount?: number;
  updatedAt?: number;
}

export interface GiftInput {
  giftId: string;
  giftName: string;
  image?: string | null;
  points: number;
  target: "battle" | "drill" | "both";
  actionType: GiftActionType;
  drillActionId?: string | null;
  enabled: boolean;
}

export const DEFAULT_GIFTS: GiftInput[] = [
  { giftId: "rose", giftName: "Hoa hồng", points: 1, target: "both", actionType: "battle_points", enabled: true },
  { giftId: "heart", giftName: "Trái tim", points: 5, target: "both", actionType: "battle_points", enabled: true },
  { giftId: "finger-heart", giftName: "Finger Heart", points: 10, target: "both", actionType: "battle_points", enabled: true },
  { giftId: "star", giftName: "Ngôi sao", points: 20, target: "both", actionType: "battle_points", enabled: true },
  { giftId: "lion", giftName: "Sư tử", points: 100, target: "both", actionType: "battle_points", enabled: true },
  { giftId: "galaxy", giftName: "Ngân hà", points: 500, target: "both", actionType: "battle_points", enabled: true },
  { giftId: "fuel-can", giftName: "Bình nhiên liệu", points: 15, target: "drill", actionType: "drill_help", drillActionId: "fuel_delivery", enabled: true },
  { giftId: "repair-kit", giftName: "Bộ sửa chữa", points: 25, target: "drill", actionType: "drill_help", drillActionId: "repair", enabled: true },
  { giftId: "drone", giftName: "Drone tiếp tế", points: 40, target: "drill", actionType: "drill_help", drillActionId: "drone", enabled: true },
  { giftId: "lava-orb", giftName: "Cầu lửa", points: 30, target: "drill", actionType: "drill_harm", drillActionId: "lava", enabled: true },
  { giftId: "gas-mask", giftName: "Khí độc", points: 20, target: "drill", actionType: "drill_harm", drillActionId: "gas", enabled: true },
];

// ---------------------------------------------------------------------------
// DEEP DRILL - thế giới
// ---------------------------------------------------------------------------

export type ResourceRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface DrillResourceDef {
  id: string;
  name: string;
  rarity: ResourceRarity;
  value: number;
  /** Độ cứng 0..10 - ảnh hưởng tốc độ khoan & hao mòn. */
  hardness: number;
  minDepth: number;
  maxDepth: number;
  color: string;
  glow: string;
  icon: string;
}

export const RARITY_LABEL: Record<ResourceRarity, string> = {
  common: "Phổ thông",
  uncommon: "Hiếm vừa",
  rare: "Quý hiếm",
  epic: "Cực hiếm",
  legendary: "Huyền thoại",
};

export const RESOURCE_CATALOG: DrillResourceDef[] = [
  { id: "stone", name: "Đá", rarity: "common", value: 1, hardness: 2, minDepth: 0, maxDepth: 1020, color: "#94a3b8", glow: "#cbd5e1", icon: "rock" },
  { id: "coal", name: "Than", rarity: "common", value: 3, hardness: 3, minDepth: 120, maxDepth: 680, color: "#475569", glow: "#94a3b8", icon: "coal" },
  { id: "iron", name: "Sắt", rarity: "uncommon", value: 8, hardness: 5, minDepth: 300, maxDepth: 850, color: "#b45309", glow: "#fbbf24", icon: "iron" },
  { id: "copper", name: "Đồng", rarity: "uncommon", value: 12, hardness: 4, minDepth: 420, maxDepth: 900, color: "#ea580c", glow: "#fdba74", icon: "copper" },
  { id: "gold", name: "Vàng", rarity: "rare", value: 35, hardness: 6, minDepth: 560, maxDepth: 1020, color: "#f59e0b", glow: "#fde68a", icon: "gold" },
  { id: "ruby", name: "Hồng ngọc", rarity: "epic", value: 90, hardness: 8, minDepth: 620, maxDepth: 1020, color: "#e11d48", glow: "#fb7185", icon: "gem" },
  { id: "emerald", name: "Ngọc lục bảo", rarity: "epic", value: 110, hardness: 8, minDepth: 680, maxDepth: 1020, color: "#10b981", glow: "#6ee7b7", icon: "gem" },
  { id: "amethyst", name: "Thạch anh tím", rarity: "rare", value: 55, hardness: 7, minDepth: 600, maxDepth: 1020, color: "#8b5cf6", glow: "#c4b5fd", icon: "gem" },
  { id: "titanium", name: "Titan", rarity: "rare", value: 70, hardness: 9, minDepth: 720, maxDepth: 1020, color: "#64748b", glow: "#e2e8f0", icon: "metal" },
  { id: "uranium", name: "Quặng urani", rarity: "epic", value: 160, hardness: 9, minDepth: 800, maxDepth: 1020, color: "#84cc16", glow: "#d9f99d", icon: "radioactive" },
  { id: "relic", name: "Cổ vật", rarity: "legendary", value: 320, hardness: 6, minDepth: 860, maxDepth: 1020, color: "#eab308", glow: "#fef08a", icon: "relic" },
  { id: "core", name: "Tinh thể lõi", rarity: "legendary", value: 800, hardness: 10, minDepth: 950, maxDepth: 1020, color: "#22d3ee", glow: "#a5f3fc", icon: "core" },
];

export const RESOURCE_BY_ID: Record<string, DrillResourceDef> = Object.fromEntries(
  RESOURCE_CATALOG.map((r) => [r.id, r]),
);

export interface DrillLayerDef {
  index: number;
  id: string;
  name: string;
  from: number;
  to: number;
  hardness: number;
  /** Màu nền từ trên xuống dưới (dùng cho canvas & UI). */
  palette: [string, string, string];
  resources: Array<{ id: string; weight: number }>;
  hazards: Array<{ id: DrillHazardId; weight: number }>;
  description: string;
}

export type DrillHazardId = "lava" | "gas" | "rockfall" | "creature" | "boss";

export const DRILL_MAX_DEPTH = 1020;
export const DRILL_LAYER_HEIGHT = 85;

export const DRILL_LAYERS: DrillLayerDef[] = [
  {
    index: 0, id: "topsoil", name: "Lớp đất mặt", from: 0, to: 85, hardness: 1,
    palette: ["#3b2a1e", "#2a1d14", "#1a120c"],
    resources: [{ id: "stone", weight: 80 }, { id: "coal", weight: 20 }],
    hazards: [{ id: "rockfall", weight: 1 }],
    description: "Đất tơi, rễ cây và sỏi vụn. Nơi mọi hành trình bắt đầu.",
  },
  {
    index: 1, id: "clay", name: "Tầng đất sét", from: 85, to: 170, hardness: 2,
    palette: ["#4a3423", "#332416", "#1f160e"],
    resources: [{ id: "stone", weight: 70 }, { id: "coal", weight: 30 }],
    hazards: [{ id: "rockfall", weight: 2 }, { id: "gas", weight: 1 }],
    description: "Đất sét nén chặt, ẩm và nặng. Mũi khoan bắt đầu nóng.",
  },
  {
    index: 2, id: "limestone", name: "Đá vôi", from: 170, to: 255, hardness: 3,
    palette: ["#3f4650", "#2b3038", "#191c22"],
    resources: [{ id: "stone", weight: 60 }, { id: "iron", weight: 25 }, { id: "coal", weight: 15 }],
    hazards: [{ id: "rockfall", weight: 3 }, { id: "gas", weight: 2 }, { id: "creature", weight: 1 }],
    description: "Hang đá vôi rỗng, dễ sụt lở. Cẩn thận những vết nứt.",
  },
  {
    index: 3, id: "coal-seam", name: "Mạch than", from: 255, to: 340, hardness: 3,
    palette: ["#2f2a28", "#211d1c", "#121010"],
    resources: [{ id: "coal", weight: 60 }, { id: "iron", weight: 25 }, { id: "stone", weight: 15 }],
    hazards: [{ id: "gas", weight: 4 }, { id: "rockfall", weight: 2 }],
    description: "Những dải than đen óng ánh. Khí mê-tan tích tụ dày đặc.",
  },
  {
    index: 4, id: "sandstone", name: "Sa thạch", from: 340, to: 425, hardness: 4,
    palette: ["#4b2e1e", "#332016", "#1e130d"],
    resources: [{ id: "iron", weight: 45 }, { id: "copper", weight: 25 }, { id: "stone", weight: 30 }],
    hazards: [{ id: "rockfall", weight: 3 }, { id: "creature", weight: 2 }],
    description: "Cát kết đỏ rực như sa mạc cổ đại dưới lòng đất.",
  },
  {
    index: 5, id: "iron-vein", name: "Mạch sắt", from: 425, to: 510, hardness: 5,
    palette: ["#3a2f2a", "#27201d", "#151110"],
    resources: [{ id: "iron", weight: 50 }, { id: "copper", weight: 25 }, { id: "gold", weight: 5 }, { id: "stone", weight: 20 }],
    hazards: [{ id: "rockfall", weight: 3 }, { id: "creature", weight: 2 }, { id: "gas", weight: 1 }],
    description: "Sắt nặng và lạnh. Tiếng khoan vang như chuông kim loại.",
  },
  {
    index: 6, id: "copper-belt", name: "Vành đai đồng", from: 510, to: 595, hardness: 5,
    palette: ["#3f2a20", "#2b1d16", "#18100c"],
    resources: [{ id: "copper", weight: 45 }, { id: "iron", weight: 20 }, { id: "gold", weight: 12 }, { id: "amethyst", weight: 6 }, { id: "stone", weight: 17 }],
    hazards: [{ id: "gas", weight: 2 }, { id: "creature", weight: 3 }, { id: "rockfall", weight: 2 }],
    description: "Ánh đồng xanh rêu phủ vách đá. Có thứ gì đó đang cựa mình.",
  },
  {
    index: 7, id: "crystal-cavern", name: "Hang tinh thể", from: 595, to: 680, hardness: 6,
    palette: ["#2c2340", "#1e182d", "#110e1b"],
    resources: [{ id: "amethyst", weight: 30 }, { id: "emerald", weight: 12 }, { id: "gold", weight: 15 }, { id: "stone", weight: 25 }, { id: "iron", weight: 18 }],
    hazards: [{ id: "gas", weight: 3 }, { id: "lava", weight: 2 }, { id: "creature", weight: 2 }],
    description: "Những cụm tinh thể phát sáng như dải ngân hà bị chôn vùi.",
  },
  {
    index: 8, id: "gold-quartz", name: "Thạch anh vàng", from: 680, to: 765, hardness: 7,
    palette: ["#3d3018", "#2b2211", "#171208"],
    resources: [{ id: "gold", weight: 35 }, { id: "ruby", weight: 12 }, { id: "emerald", weight: 10 }, { id: "titanium", weight: 8 }, { id: "stone", weight: 35 }],
    hazards: [{ id: "lava", weight: 3 }, { id: "rockfall", weight: 3 }, { id: "creature", weight: 2 }],
    description: "Vân thạch anh óng ánh kim sa. Áp suất bắt đầu tăng.",
  },
  {
    index: 9, id: "volcanic", name: "Đá núi lửa", from: 765, to: 850, hardness: 8,
    palette: ["#3a1d1d", "#271313", "#140a0a"],
    resources: [{ id: "titanium", weight: 25 }, { id: "ruby", weight: 18 }, { id: "uranium", weight: 6 }, { id: "gold", weight: 16 }, { id: "stone", weight: 35 }],
    hazards: [{ id: "lava", weight: 5 }, { id: "gas", weight: 3 }, { id: "rockfall", weight: 2 }, { id: "boss", weight: 1 }],
    description: "Dung nham chảy thành sông. Máy khoan sẽ phải chịu đựng.",
  },
  {
    index: 10, id: "ancient-ruins", name: "Di chỉ cổ đại", from: 850, to: 935, hardness: 7,
    palette: ["#2b2a35", "#1d1c27", "#0f0f16"],
    resources: [{ id: "relic", weight: 12 }, { id: "uranium", weight: 15 }, { id: "emerald", weight: 18 }, { id: "ruby", weight: 15 }, { id: "stone", weight: 40 }],
    hazards: [{ id: "creature", weight: 4 }, { id: "boss", weight: 2 }, { id: "gas", weight: 2 }, { id: "lava", weight: 2 }],
    description: "Tàn tích của một nền văn minh không còn trong sử sách.",
  },
  {
    index: 11, id: "core", name: "Lõi Trái Đất", from: 935, to: 1020, hardness: 9,
    palette: ["#1c2b33", "#12202a", "#081014"],
    resources: [{ id: "core", weight: 20 }, { id: "relic", weight: 15 }, { id: "uranium", weight: 15 }, { id: "titanium", weight: 20 }, { id: "stone", weight: 30 }],
    hazards: [{ id: "boss", weight: 3 }, { id: "lava", weight: 4 }, { id: "gas", weight: 2 }, { id: "creature", weight: 2 }],
    description: "Nơi ranh giới giữa đá và năng lượng nguyên thủy gần như biến mất.",
  },
];

export const layerAtDepth = (depth: number): DrillLayerDef => {
  const idx = clamp(Math.floor(depth / DRILL_LAYER_HEIGHT), 0, DRILL_LAYERS.length - 1);
  return DRILL_LAYERS[idx]!;
};

// ---------------------------------------------------------------------------
// DEEP DRILL - máy khoan, nâng cấp, hành động
// ---------------------------------------------------------------------------

export interface DrillMachineConfig {
  baseDrillPower: number;
  baseFuel: number;
  baseDurability: number;
  baseStorage: number;
  fuelPerMeter: number;
  wearPerMeter: number;
  descendSpeed: number;
  ascendSpeed: number;
  repairCostPerPoint: number;
  refuelCostPerUnit: number;
}

export const DEFAULT_MACHINE: DrillMachineConfig = {
  baseDrillPower: 1.6,
  baseFuel: 100,
  baseDurability: 120,
  baseStorage: 60,
  fuelPerMeter: 0.42,
  wearPerMeter: 0.55,
  descendSpeed: 1,
  ascendSpeed: 3.2,
  repairCostPerPoint: 2.5,
  refuelCostPerUnit: 1.1,
};

export interface DrillUpgradeDef {
  id: DrillUpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  perLevel: string;
  icon: string;
}

export type DrillUpgradeId = "drill" | "fuel" | "storage" | "durability" | "health" | "cargo";

export const DRILL_UPGRADES: DrillUpgradeDef[] = [
  { id: "drill", name: "Mũi khoan", description: "Tăng sức khoan, xuống sâu nhanh hơn.", baseCost: 120, costScale: 1.65, maxLevel: 12, perLevel: "+18% sức khoan", icon: "drill" },
  { id: "fuel", name: "Bình nhiên liệu", description: "Tăng dung tích và giảm hao phí.", baseCost: 90, costScale: 1.55, maxLevel: 12, perLevel: "+20 nhiên liệu", icon: "fuel" },
  { id: "storage", name: "Khoang chứa", description: "Mang được nhiều quặng hơn mỗi chuyến.", baseCost: 110, costScale: 1.5, maxLevel: 12, perLevel: "+25 sức chứa", icon: "storage" },
  { id: "durability", name: "Độ bền", description: "Giảm hao mòn khi khoan đá cứng.", baseCost: 130, costScale: 1.6, maxLevel: 12, perLevel: "+25 độ bền", icon: "shield" },
  { id: "health", name: "Giáp thân máy", description: "Tăng máu tối đa của phi hành đoàn.", baseCost: 100, costScale: 1.5, maxLevel: 10, perLevel: "+15 máu", icon: "heart" },
  { id: "cargo", name: "Thang nâng hàng", description: "Giảm thời gian quay về căn cứ.", baseCost: 80, costScale: 1.45, maxLevel: 8, perLevel: "+15% tốc độ nâng", icon: "cargo" },
];

export interface DrillActionDef {
  id: string;
  name: string;
  description: string;
  kind: "help" | "harm";
  icon: string;
  cooldownSec: number;
  strength: number;
  enabled: boolean;
}

export const DRILL_ACTIONS: DrillActionDef[] = [
  { id: "drone", name: "Drone tiếp tế", description: "Sửa nhẹ và tiếp thêm nhiên liệu.", kind: "help", icon: "drone", cooldownSec: 8, strength: 1, enabled: true },
  { id: "heavy_drone", name: "Drone hạng nặng", description: "Sửa mạnh, tiếp nhiên liệu và nâng khoang chứa.", kind: "help", icon: "drone-heavy", cooldownSec: 20, strength: 3, enabled: true },
  { id: "fuel_delivery", name: "Tiếp nhiên liệu", description: "Bơm thêm nhiên liệu cho máy khoan.", kind: "help", icon: "fuel", cooldownSec: 5, strength: 1, enabled: true },
  { id: "repair", name: "Sửa chữa", description: "Phục hồi độ bền máy khoan.", kind: "help", icon: "wrench", cooldownSec: 8, strength: 1, enabled: true },
  { id: "cargo_elevator", name: "Thang nâng hàng", description: "Đưa quặng về căn cứ ngay lập tức.", kind: "help", icon: "cargo", cooldownSec: 15, strength: 1, enabled: true },
  { id: "flare", name: "Pháo sáng", description: "Soi sáng vùng mỏ, tăng tỉ lệ gặp quặng quý.", kind: "help", icon: "flare", cooldownSec: 12, strength: 1, enabled: true },
  { id: "resource_burst", name: "Mạch quặng", description: "Tạo một cụm quặng ngẫu nhiên trong khoang chứa.", kind: "help", icon: "gem", cooldownSec: 10, strength: 1, enabled: true },
  { id: "open_area", name: "Mở vùng mỏ", description: "Khoan nhanh một đoạn trong 10 giây.", kind: "help", icon: "map", cooldownSec: 18, strength: 2, enabled: true },
  { id: "lava", name: "Dung nham", description: "Kích hoạt dung nham, gây hư hại và tăng nhiệt.", kind: "harm", icon: "lava", cooldownSec: 12, strength: 1, enabled: true },
  { id: "gas", name: "Khí độc", description: "Khí độc làm giảm sức khoan trong thời gian ngắn.", kind: "harm", icon: "gas", cooldownSec: 12, strength: 1, enabled: true },
  { id: "rockfall", name: "Đá sập", description: "Đá lớn rơi xuống, trừ độ bền.", kind: "harm", icon: "rockfall", cooldownSec: 10, strength: 1, enabled: true },
  { id: "creature", name: "Sinh vật lòng đất", description: "Sinh vật tấn công, trừ máu.", kind: "harm", icon: "creature", cooldownSec: 15, strength: 1, enabled: true },
  { id: "boss", name: "Trùm lòng đất", description: "Triệu hồi trùm - phần thưởng lớn nếu chế ngự được.", kind: "harm", icon: "boss", cooldownSec: 60, strength: 1, enabled: true },
];

export const DRILL_ACTION_BY_ID: Record<string, DrillActionDef> = Object.fromEntries(
  DRILL_ACTIONS.map((a) => [a.id, a]),
);

export type DrillStatus = "idle" | "running" | "paused" | "ascending" | "at-base" | "finished";

export interface DrillEffect {
  id: string;
  kind: "lava" | "gas" | "rockfall" | "creature" | "boss" | "flare" | "boost" | "drone";
  label: string;
  remainingSec: number;
  intensity: number;
}

export interface DrillLogEntry {
  id: string;
  ts: number;
  kind: "info" | "good" | "bad" | "epic";
  text: string;
}

export interface DrillMachineState {
  depth: number;
  maxDepthReached: number;
  fuel: number;
  maxFuel: number;
  durability: number;
  maxDurability: number;
  drillPower: number;
  storage: number;
  maxStorage: number;
  health: number;
  maxHealth: number;
}

export interface DrillUpgradesState {
  drill: number;
  fuel: number;
  storage: number;
  durability: number;
  health: number;
  cargo: number;
}

export interface DrillBossState {
  name: string;
  hp: number;
  maxHp: number;
  depth: number;
}

export interface DrillSnapshot {
  sessionId: string;
  status: DrillStatus;
  machine: DrillMachineState;
  money: number;
  /** Quặng đã đưa về căn cứ (bán được). */
  resources: Record<string, number>;
  /** Quặng đang nằm trong khoang chứa của máy khoan. */
  cargo: Record<string, number>;
  upgrades: DrillUpgradesState;
  layerIndex: number;
  layerName: string;
  palette: [string, string, string];
  discovered: string[];
  cooldowns: Record<string, number>;
  effects: DrillEffect[];
  log: DrillLogEntry[];
  actionsEnabled: Record<string, boolean>;
  boss: DrillBossState | null;
  startedAt: number | null;
  tick: number;
  serverTime: number;
}

export const EMPTY_UPGRADES: DrillUpgradesState = {
  drill: 0, fuel: 0, storage: 0, durability: 0, health: 0, cargo: 0,
};

// ---------------------------------------------------------------------------
// Sự kiện realtime
// ---------------------------------------------------------------------------

export const SOCKET_EVENTS = {
  battleState: "battle:state",
  battleStarted: "battle:started",
  battlePaused: "battle:paused",
  battleResumed: "battle:resumed",
  battleEnded: "battle:ended",
  battleScoreUpdated: "battle:score_updated",
  battleLeaderChanged: "battle:leader_changed",
  battleSpotlight: "battle:spotlight",
  battleFeed: "battle:feed",
  arenaState: "arena:state",
  arenaPhase: "arena:phase",
  arenaFeed: "arena:feed",
  arenaCapture: "arena:capture",
  arenaSkill: "arena:skill",
  hubStatus: "hub:status",
  hubSnapshot: "hub:snapshot",
  hubState: "hub:state",
  hubEffect: "hub:effect",
  hubBanner: "hub:banner",
  hubDamage: "hub:damage",
  hubBattleEvent: "hub:battle_event",
  spinState: "spin:state",
  spinEvent: "spin:event",
  spinStatus: "spin:status",
  drillState: "drill:state",
  drillStarted: "drill:started",
  drillDepthUpdated: "drill:depth_updated",
  drillResourceCollected: "drill:resource_collected",
  drillMachineDamaged: "drill:machine_damaged",
  drillUpgradePurchased: "drill:upgrade_purchased",
  drillEventTriggered: "drill:event_triggered",
  drillLog: "drill:log",
  territoryState: "territory:state",
  territoryFrame: "territory:frame",
  territoryInit: "territory:init",
  territoryFeed: "territory:feed",
  territoryRound: "territory:round",
  liveConnected: "live:connected",
  liveDisconnected: "live:disconnected",
  liveEvent: "live:event",
  liveState: "live:state",
  connectionState: "connection:state",
  overlayConfig: "overlay:config",
} as const;

export type SocketEventName = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];

export interface OverlayConfig {
  theme: BattleTheme;
  showScore: boolean;
  showFeed: boolean;
  showSpotlight: boolean;
  scale: number;
  animationIntensity: "low" | "normal" | "high";
  transparent: boolean;
}

export const DEFAULT_OVERLAY_CONFIG: OverlayConfig = {
  theme: "heritage",
  showScore: true,
  showFeed: true,
  showSpotlight: true,
  scale: 1,
  animationIntensity: "normal",
  transparent: true,
};

export interface BattleOverlayOptions extends OverlayConfig {
  token: string;
  countdown: boolean;
}

// ---------------------------------------------------------------------------
// Phiên bản dữ liệu / hằng số ứng dụng
// ---------------------------------------------------------------------------

export const APP_NAME = "VIETNAM LIVE GAMES";
export const ADMIN_ROLES = ["owner", "operator", "viewer"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const BATTLE_THEME_LABEL: Record<BattleTheme, string> = {
  heritage: "Di sản",
  royal: "Hoàng gia",
  neon: "Neon",
};

export const DEFAULT_OVERLAY_PATHS = {
  battle: "/overlay/battle",
  drill: "/overlay/drill",
  territory: "/overlay/territory",
};

export * from "./territory.js";
export * from "./hub.js";
export * from "./hub-data.js";
export * from "./spin.js";
export * from "./spin-data.js";
export * from "./tikplay.js";
export * from "./tikplay-data.js";
