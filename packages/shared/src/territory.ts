/**
 * TERRITORY WAR - hợp đồng dữ liệu dùng chung giữa server (nguồn chân lý) và web.
 * Sân được chia thành lưới ô; mỗi ô thuộc về tối đa một đội. Máy chủ mô phỏng
 * bóng và phát các khung hình (frame) gọn nhẹ xuống client.
 */

export type TerritoryEdition = "provinces" | "countries";
export type TerritorySpawnMode = "tactical" | "chaos";
export type TerritoryStatus = "idle" | "running" | "paused" | "finished";
export type TerritoryBallKind = "small" | "medium" | "large";
/** Cách hiển thị danh tính đội bên trong bóng. */
export type TerritoryBallLabelMode = "flag" | "code" | "auto";

/** Hành động mà một tương tác/quà có thể kích hoạt. */
export type TerritoryActionKind = "ball" | "bomb" | "lightning" | "boost" | "clear" | "none";

export type TerritoryArenaShape = "rectangle" | "vietnam";

export const TERRITORY_EDITION_LABEL: Record<TerritoryEdition, string> = {
  provinces: "Tỉnh thành",
  countries: "Quốc gia",
};

export const TERRITORY_BALL_LABEL: Record<TerritoryBallKind, string> = {
  small: "Bóng nhỏ",
  medium: "Bóng vừa",
  large: "Bóng lớn",
};

export const TERRITORY_ACTION_LABEL: Record<TerritoryActionKind, string> = {
  ball: "Thả bóng",
  bomb: "Bom",
  lightning: "Sét",
  boost: "Tăng tốc",
  clear: "Xoá lãnh thổ",
  none: "Không làm gì",
};

// ---------------------------------------------------------------------------
// Cấu hình
// ---------------------------------------------------------------------------

export interface TerritoryBallKindConfig {
  /** Bán kính hiển thị (đơn vị ô). */
  radius: number;
  /** Tốc độ di chuyển (ô/giây). */
  speed: number;
  /** Bán kính tô màu (ô). */
  paintRadius: number;
}

export interface TerritoryGiftTier {
  tier: 1 | 2 | 3 | 4;
  /** Ngưỡng kim cương tối thiểu để một món quà rơi vào bậc này. */
  minDiamonds: number;
  action: TerritoryActionKind;
  ballKind?: TerritoryBallKind;
  ballCount?: number;
  bombCount?: number;
  boostSec?: number;
  label: string;
}

/** Ánh xạ theo tên quà cụ thể - ưu tiên hơn bậc kim cương. */
export interface TerritoryGiftOverride {
  name: string;
  action: TerritoryActionKind;
  ballKind?: TerritoryBallKind;
  ballCount?: number;
  bombCount?: number;
  boostSec?: number;
}

export interface TerritoryBuffConfig {
  /** Đội dưới ngưỡng này (%) được hưởng bù. */
  weakTeamPct: number;
  /** Hệ số phóng to bóng cho đội yếu. */
  weakTeamBallScale: number;
  /** Hệ số tốc độ khi được tăng tốc. */
  boostSpeedMultiplier: number;
  /** Thời gian tăng tốc mặc định (giây). */
  boostSec: number;
  /** Số bóng tối đa một viewer có thể giữ trên sân cùng lúc. */
  maxBallsPerViewer: number;
}

/** Danh hiệu viewer theo tổng diện tích đã tô qua các trận. */
export interface TerritoryViewerTitle {
  minCells: number;
  name: string;
}

/** Độ bền ô: bóng cùng đội cộng, đội khác trừ; về 0 thì đổi chủ. */
export interface TerritoryStrengthConfig {
  max: number;
  ballHit: number;
  bombHits: number;
  lightningHits: number;
  /** Độ bền khởi tạo của vùng nhà mỗi đội. */
  homeStrength: number;
}

export interface TerritoryEffectConfig {
  /** Bán kính tô màu của bom (ô). */
  bombRadius: number;
  /** Bán kính tô màu của sét (ô). */
  lightningRadius: number;
}

export interface TerritoryWinConfig {
  /** Tỉ lệ diện tích cần nắm giữ (%). */
  thresholdPct: number;
  /** Giữ ngưỡng liên tục bao nhiêu giây thì thắng. */
  holdSec: number;
  /** Tự chuyển ván tiếp theo sau bao nhiêu giây. */
  autoNextRoundSec: number;
}

export interface TerritoryConfig {
  gridWidth: number;
  gridHeight: number;
  maxBalls: number;
  arenaShape: TerritoryArenaShape;
  spawnMode: TerritorySpawnMode;
  minTeams: number;
  maxTeams: number;
  allowTeamSwitch: boolean;
  maxTeamSwitchPerMatch: number;
  /** Số tương tác mỗi giây của nút "bot đông người". */
  mockBotEventsPerSec: number;
  ballKinds: Record<TerritoryBallKind, TerritoryBallKindConfig>;
  /** Số bóng khởi động sẵn cho mỗi đội khi bắt đầu ván (0 = tắt). */
  startBallsPerTeam: number;
  startBallKind: TerritoryBallKind;
  /** Khoảng cách tối thiểu (ms) giữa hai lần tô của mỗi bóng - núm chỉnh tốc độ tô. */
  paintIntervalMs: number;
  /** Mỗi N like thả 1 bóng nhỏ. */
  likes: { perBall: number };
  win: TerritoryWinConfig;
  buff: TerritoryBuffConfig;
  effects: TerritoryEffectConfig;
  viewerTitles: TerritoryViewerTitle[];
  giftTiers: TerritoryGiftTier[];
  giftOverrides: TerritoryGiftOverride[];
  strength: TerritoryStrengthConfig;
  /** % diện tích vùng nhà mỗi đội khi bắt đầu ván (0 = tắt). */
  homeZonePct: number;
  /** Mục tiêu thời lượng một ván (giây) - dùng để cân chỉnh tốc độ tô. */
  targetMatchDurationSec: number;
  ballLabelMode: TerritoryBallLabelMode;
  /** Cỡ bóng nhỏ nhất được vẽ cờ/mã bên trong. */
  minBallSizeForLabel: TerritoryBallKind;
  /** Số nhãn tên viewer tối đa cùng lúc trên sân. */
  maxViewerLabels: number;
  /** Hiện nhãn viewer trong bao nhiêu giây đầu sau khi thả bóng. */
  showViewerLabelSeconds: number;
}

// ---------------------------------------------------------------------------
// Đội
// ---------------------------------------------------------------------------

export interface TerritoryTeamDef {
  id: string;
  edition: TerritoryEdition;
  /** Mã ngắn dùng để chọn đội bằng comment (HN, SG...). */
  code: string;
  name: string;
  region?: string;
  color: string;
  secondaryColor: string;
  /** Alias nhận diện khi khán giả comment (có dấu, không dấu...). */
  aliases: string[];
  /** URL lá cờ public domain (chế độ quốc gia); null thì dùng huy hiệu vẽ. */
  flagUrl?: string | null;
}

export interface TerritorySupporter {
  name: string;
  cells: number;
  avatar?: string | null;
  /** Danh hiệu tích luỹ qua các trận. */
  title?: string;
}

export interface TerritoryTeamRuntime {
  id: string;
  code: string;
  name: string;
  region?: string;
  color: string;
  secondaryColor: string;
  flagUrl?: string | null;
  /** Phần trăm diện tích đang kiểm soát. */
  pct: number;
  /** Số ô đang kiểm soát. */
  cells: number;
  /** Số bóng của đội đang có trên sân. */
  balls: number;
  /** Thứ hạng hiện tại (1 = dẫn đầu). */
  rank: number;
  roundWins: number;
  topSupporters: TerritorySupporter[];
  /** Trọng tâm vùng liên thông lớn nhất, chuẩn hoá 0..1 (null nếu chưa có ô). */
  labelX: number | null;
  labelY: number | null;
}

export interface TerritoryCatalogTeam extends TerritoryTeamDef {}

export interface TerritoryCatalogEdition {
  id: TerritoryEdition;
  label: string;
  description: string;
  teams: TerritoryCatalogTeam[];
}

export interface TerritoryCatalog {
  editions: TerritoryCatalogEdition[];
  config: TerritoryConfig;
  palette: string[];
}

// ---------------------------------------------------------------------------
// Trạng thái / khung hình
// ---------------------------------------------------------------------------

export type TerritoryFeedKind = "ball" | "bomb" | "lightning" | "boost" | "clear" | "join" | "win" | "info";

export interface TerritoryFeedItem {
  id: string;
  ts: number;
  kind: TerritoryFeedKind;
  text: string;
  teamId?: string;
  teamCode?: string;
  color?: string;
  viewerName?: string;
}

export interface TerritoryTopViewer {
  name: string;
  teamId: string;
  teamCode: string;
  teamColor: string;
  cells: number;
  avatar?: string | null;
  title?: string;
  /** Tổng diện tích tích luỹ qua các trận (trước ván hiện tại). */
  totalCells?: number;
}

/** Tóm tắt một ván vừa kết thúc - phát qua socket để client chạy ăn mừng/âm thanh. */
export interface TerritoryRoundSummary {
  matchId: string;
  roundNo: number;
  winnerTeamId: string;
  winnerCode: string;
  winnerName: string;
  winnerColor: string;
  topViewers: TerritoryTopViewer[];
  roundWins: Array<{ teamId: string; code: string; wins: number }>;
  endedAt: number;
  nextRoundInMs: number;
}

export interface TerritoryTotals {
  interactions: number;
  ballsSpawned: number;
  viewers: number;
  /** Tổng % diện tích đã được tô bởi mọi đội. */
  paintedPct: number;
}

export interface TerritorySnapshot {
  matchId: string | null;
  status: TerritoryStatus;
  edition: TerritoryEdition;
  spawnMode: TerritorySpawnMode;
  config: TerritoryConfig | null;
  /** Giữ nguyên thứ tự đội của trận - UI tự sắp xếp theo rank để hiển thị. */
  teams: TerritoryTeamRuntime[];
  elapsedSec: number;
  roundNo: number;
  winnerTeamId: string | null;
  /** Đội đang giữ ngưỡng thắng và đếm ngược. */
  holdTeamId: string | null;
  holdRemainingMs: number;
  /** Top viewer đóng góp của ván vừa kết thúc. */
  roundTopViewers: TerritoryTopViewer[];
  /** Top viewer đang dẫn đầu trong ván hiện tại. */
  topViewers: TerritoryTopViewer[];
  /** Thời gian còn lại tới ván kế tiếp (0 khi không chờ). */
  nextRoundInMs: number;
  feed: TerritoryFeedItem[];
  totals: TerritoryTotals;
  botEnabled: boolean;
  serverTime: number;
}

export const EMPTY_TERRITORY_SNAPSHOT: TerritorySnapshot = {
  matchId: null,
  status: "idle",
  edition: "provinces",
  spawnMode: "tactical",
  config: null,
  teams: [],
  elapsedSec: 0,
  roundNo: 0,
  winnerTeamId: null,
  holdTeamId: null,
  holdRemainingMs: 0,
  roundTopViewers: [],
  topViewers: [],
  nextRoundInMs: 0,
  feed: [],
  totals: { interactions: 0, ballsSpawned: 0, viewers: 0, paintedPct: 0 },
  botEnabled: false,
  serverTime: 0,
};

/** [id, đội, x, y, bán kính, chỉ số cỡ bóng (0 nhỏ, 1 vừa, 2 lớn)] - mảng gọn cho JSON. */
export type TerritoryBallFrame = [number, number, number, number, number, number];

/** [id bóng, tên viewer, avatar] cho nhãn tên dưới bóng. */
export type TerritoryBallLabel = [number, string, string | null];

export type TerritoryFxKind = "bomb" | "lightning" | "boost" | "clear";

/** Nhãn tên viewer bay lên tại điểm tác động. */
export interface TerritoryLabel {
  kind: "ball" | "bomb" | "lightning" | "boost" | "clear";
  x: number;
  y: number;
  /** Chỉ số đội. */
  team: number;
  name: string;
  avatar?: string | null;
}

/** Hiệu ứng hình ảnh tức thời: toạ độ tính bằng ô. */
export interface TerritoryFx {
  kind: TerritoryFxKind;
  x: number;
  y: number;
  /** Chỉ số đội phát sinh hiệu ứng. */
  team: number;
}

export interface TerritoryFrame {
  seq: number;
  /** Thời điểm phát (ms) - client dùng để nội suy. */
  t: number;
  balls: TerritoryBallFrame[];
  /** Các ô vừa đổi màu trong khung này: [chỉ số đội, danh sách chỉ số ô]. */
  paint: Array<[number, number[]]>;
  fx: TerritoryFx[];
  labels: TerritoryLabel[];
  ballLabels: TerritoryBallLabel[];
  /** Phần trăm diện tích từng đội, theo đúng thứ tự đội trong snapshot. */
  pct: number[];
  counts: number[];
}

export interface TerritoryInit {
  matchId: string;
  width: number;
  height: number;
  seq: number;
  /** Lưới chủ sở hữu ban đầu, mã hoá base64: mỗi ô 1 byte, 255 = trống. */
  owners: string;
  /** Vùng chơi hợp lệ (1 = trong sân), base64. */
  mask: string;
}

export const TERRITORY_EMPTY_CELL = 255;
