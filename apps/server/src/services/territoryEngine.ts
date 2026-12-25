import {
  normalizeKeyword,
  randomId,
  SOCKET_EVENTS,
  TERRITORY_EMPTY_CELL,
} from "@vlg/shared";
import type {
  GiftMapping,
  LivestreamEvent,
  TerritoryActionKind,
  TerritoryBallKind,
  TerritoryBallLabel,
  TerritoryConfig,
  TerritoryEdition,
  TerritoryFeedItem,
  TerritoryFrame,
  TerritoryFx,
  TerritoryGiftOverride,
  TerritoryGiftTier,
  TerritoryInit,
  TerritoryLabel,
  TerritorySnapshot,
  TerritorySpawnMode,
  TerritoryStatus,
  TerritoryRoundSummary,
  TerritorySupporter,
  TerritoryTeamDef,
  TerritoryTeamRuntime,
  TerritoryTopViewer,
} from "@vlg/shared";
import {
  assignTeamColors,
  getTerritoryTeam,
  getTerritoryTeams,
  pointInPolygon,
  TERRITORY_DEFAULT_CONFIG,
  TERRITORY_PALETTE,
  VIETNAM_ARENA_POLYGON,
} from "@vlg/territory-data";
import { gameEvents } from "../lib/events.js";

// ---------------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------------

const EMPTY = TERRITORY_EMPTY_CELL;
const BALL_KIND_INDEX: Record<TerritoryBallKind, number> = { small: 0, medium: 1, large: 2 };
const TICKS_PER_SECOND = 20;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const STATE_INTERVAL_MS = 250;
const MAX_FEED = 30;

const round1 = (v: number): number => Math.round(v * 10) / 10;
const round2 = (v: number): number => Math.round(v * 100) / 100;
const rand = (min: number, max: number): number => min + Math.random() * (max - min);
const randInt = (min: number, max: number): number => Math.floor(rand(min, max + 1));

const BOT_NAMES = [
  "Hoa Sen Hồng", "Cà Phê Sữa Đá", "Sóng Biển Xanh", "Mây Trắng", "Bánh Mì Sài Gòn",
  "Phở Hà Nội", "Cô Gái Hà Giang", "Chàng Trai Tây Nguyên", "Mưa Đà Lạt", "Nắng Cần Thơ",
  "Rồng Vàng", "Hổ Trắng", "Sao Đêm", "Gió Lào", "Hạ Long",
  "Bến Nhà Rồng", "Tháp Rùa", "Nón Lá", "Áo Dài", "Trống Đồng",
  "Mèo Mun", "Cún Con", "Gấu Bông", "Cá Voi Xanh",
];

// ---------------------------------------------------------------------------
// Kiểu nội bộ
// ---------------------------------------------------------------------------

interface TerritoryTeam {
  def: TerritoryTeamDef;
  index: number;
  color: string;
  cells: number;
  balls: number;
  roundWins: number;
  baseX: number;
  baseY: number;
  /** Trọng tâm vùng liên thông lớn nhất (0..1) - cập nhật mỗi 1,5 giây. */
  labelX: number | null;
  labelY: number | null;
}

interface Ball {
  id: number;
  team: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  paintRadius: number;
  kind: TerritoryBallKind;
  viewerId: string;
  viewerName: string;
  boostUntil: number;
  bornAt: number;
  lastPaintAt: number;
}

interface ViewerRuntime {
  id: string;
  name: string;
  avatar: string | null;
  teamIndex: number | null;
  switches: number;
  /** Số ô đang do viewer này kiểm soát (ròng). */
  cells: number;
  /** Tổng diện tích tích luỹ qua các trận trước (nạp từ kho lưu trữ). */
  totalCells: number;
  likes: number;
  likeCarry: number;
  gifts: number;
  interactions: number;
  lastSeen: number;
}

interface ActiveMatch {
  matchId: string;
  edition: TerritoryEdition;
  spawnMode: TerritorySpawnMode;
  config: TerritoryConfig;
  status: TerritoryStatus;
  teams: TerritoryTeam[];
  teamIndexById: Map<string, number>;
  owners: Uint8Array;
  /** Độ bền 0..max của từng ô (chỉ có nghĩa khi ô đã có chủ). */
  strength: Uint8Array;
  mask: Uint8Array;
  activeCells: number;
  counts: number[];
  paintedCells: number;
  cellViewer: Int32Array;
  viewers: ViewerRuntime[];
  viewerById: Map<string, number>;
  balls: Ball[];
  nextBallId: number;
  pendingPaint: Array<Set<number>>;
  pendingFx: TerritoryFx[];
  pendingLabels: TerritoryLabel[];
  pendingBallLabels: TerritoryBallLabel[];
  lastCentroidAt: number;
  seq: number;
  startedAt: number;
  elapsedMs: number;
  lastTickAt: number;
  lastStateAt: number;
  feed: TerritoryFeedItem[];
  interactions: number;
  ballsSpawned: number;
  roundNo: number;
  /** Đội đang giữ ngưỡng 51% (chỉ số đội) và mốc thời gian bắt đầu giữ. */
  holdTeamIndex: number | null;
  holdSince: number;
  winnerTeamIndex: number | null;
  /** Thời điểm bắt đầu ván kế tiếp sau khi kết thúc. */
  roundEndsAt: number;
  pausedAt: number | null;
  roundTopViewers: TerritoryTopViewer[];
  /** Ván gần nhất đã ghi đóng góp vào kho lưu trữ - tránh cộng trùng. */
  lastPersistedRound: number;
}

export interface TerritoryViewerStoreEntry {
  viewerId: string;
  name: string;
  cells: number;
}

/**
 * Kho lưu danh hiệu viewer qua các trận. Server truyền bản dùng SQLite;
 * unit test có thể dùng bản giả hoặc bỏ trống.
 */
export interface TerritoryViewerStore {
  load(viewerId: string): { totalCells: number } | null;
  addMany(entries: TerritoryViewerStoreEntry[]): void;
}

export interface TerritoryEngineOptions {
  emit?: (name: string, payload: unknown) => void;
  now?: () => number;
  /** Tắt đồng hồ thật trong unit test. */
  enableTimer?: boolean;
  viewerStore?: TerritoryViewerStore;
}

export interface TerritoryStartOptions {
  edition?: TerritoryEdition;
  teamIds?: string[];
  teamCount?: number;
  spawnMode?: TerritorySpawnMode;
  arenaShape?: TerritoryConfig["arenaShape"];
  config?: Partial<TerritoryConfig>;
}

export interface TerritoryMockInput {
  action: "like" | "comment" | "follow" | "share" | "gift";
  teamId?: string;
  viewerId?: string;
  viewerName?: string;
  avatar?: string;
  comment?: string;
  giftName?: string;
  giftTier?: 1 | 2 | 3 | 4;
  likeCount?: number;
  giftCount?: number;
}

export interface TerritoryMockResult {
  ok: boolean;
  message?: string;
  teamId?: string;
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

export class TerritoryEngine {
  private active: ActiveMatch | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private botTimer: ReturnType<typeof setInterval> | null = null;
  private botEnabled = false;
  private botIntensity = 0;
  private readonly emit: (name: string, payload: unknown) => void;
  private readonly now: () => number;
  private readonly enableTimer: boolean;
  private viewerStore: TerritoryViewerStore | null;

  constructor(options: TerritoryEngineOptions = {}) {
    this.emit = options.emit ?? (() => undefined);
    this.now = options.now ?? (() => Date.now());
    this.enableTimer = options.enableTimer ?? true;
    this.viewerStore = options.viewerStore ?? null;
  }

  /** Gắn kho lưu danh hiệu viewer sau khi khởi tạo (bootstrap máy chủ). */
  setViewerStore(store: TerritoryViewerStore | null): void {
    this.viewerStore = store;
  }

  // ---- truy vấn ----

  getState(): TerritorySnapshot {
    const a = this.active;
    const serverTime = this.now();
    if (!a) {
      return {
        matchId: null,
        status: "idle",
        edition: "provinces",
        spawnMode: "tactical",
        config: TERRITORY_DEFAULT_CONFIG,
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
        botEnabled: this.botEnabled,
        serverTime,
      };
    }
    const topByTeam = new Map<number, TerritorySupporter[]>();
    for (const v of a.viewers) {
      if (v.teamIndex === null || v.cells <= 0) continue;
      const list = topByTeam.get(v.teamIndex) ?? [];
      list.push({ name: v.name, cells: v.cells, avatar: v.avatar, title: this.titleFor(v.totalCells) });
      topByTeam.set(v.teamIndex, list);
    }
    for (const list of topByTeam.values()) {
      list.sort((x, y) => y.cells - x.cells);
      list.length = Math.min(list.length, 3);
    }
    const ranked = [...a.teams].sort((x, y) => y.cells - x.cells);
    const rankOf = new Map<number, number>();
    ranked.forEach((team, i) => rankOf.set(team.index, i + 1));

    const teams: TerritoryTeamRuntime[] = a.teams.map((team) => ({
      id: team.def.id,
      code: team.def.code,
      name: team.def.name,
      region: team.def.region,
      color: team.color,
      secondaryColor: team.def.secondaryColor,
      flagUrl: team.def.flagUrl ?? null,
      pct: round2((team.cells / a.activeCells) * 100),
      cells: team.cells,
      balls: a.balls.reduce((n, b) => (b.team === team.index ? n + 1 : n), 0),
      rank: rankOf.get(team.index) ?? team.index + 1,
      roundWins: team.roundWins,
      topSupporters: topByTeam.get(team.index) ?? [],
      labelX: team.labelX,
      labelY: team.labelY,
    }));

    return {
      matchId: a.matchId,
      status: a.status,
      edition: a.edition,
      spawnMode: a.spawnMode,
      config: a.config,
      teams,
      elapsedSec: Math.floor(a.elapsedMs / 1000),
      roundNo: a.roundNo,
      winnerTeamId: a.winnerTeamIndex !== null ? a.teams[a.winnerTeamIndex]!.def.id : null,
      holdTeamId: a.holdTeamIndex !== null ? a.teams[a.holdTeamIndex]!.def.id : null,
      holdRemainingMs:
        a.holdTeamIndex !== null && a.status === "running"
          ? Math.max(0, a.config.win.holdSec * 1000 - (serverTime - a.holdSince))
          : 0,
      roundTopViewers: a.roundTopViewers,
      topViewers: this.computeTopViewers(8),
      nextRoundInMs: a.status === "finished" && a.roundEndsAt > 0 ? Math.max(0, a.roundEndsAt - serverTime) : 0,
      feed: a.feed.slice(-MAX_FEED),
      totals: {
        interactions: a.interactions,
        ballsSpawned: a.ballsSpawned,
        viewers: a.viewers.length,
        paintedPct: round2((a.paintedCells / a.activeCells) * 100),
      },
      botEnabled: this.botEnabled,
      serverTime,
    };
  }

  getInit(): TerritoryInit | null {
    const a = this.active;
    if (!a) return null;
    return {
      matchId: a.matchId,
      width: a.config.gridWidth,
      height: a.config.gridHeight,
      seq: a.seq,
      owners: Buffer.from(a.owners).toString("base64"),
      mask: Buffer.from(a.mask).toString("base64"),
    };
  }

  isRunning(): boolean {
    return this.active?.status === "running";
  }

  getBotEnabled(): boolean {
    return this.botEnabled;
  }

  // ---- vòng đời ----

  start(options: TerritoryStartOptions = {}): TerritorySnapshot {
    const a0 = this.active;
    if (a0 && a0.status === "running") {
      throw new Error("Đang có trận Territory War chạy. Hãy kết thúc hoặc đặt lại trước.");
    }
    this.persistViewers();
    const config: TerritoryConfig = {
      ...TERRITORY_DEFAULT_CONFIG,
      ...options.config,
      spawnMode: options.spawnMode ?? options.config?.spawnMode ?? TERRITORY_DEFAULT_CONFIG.spawnMode,
      arenaShape: options.arenaShape ?? options.config?.arenaShape ?? TERRITORY_DEFAULT_CONFIG.arenaShape,
    };
    const edition: TerritoryEdition = options.edition ?? "provinces";
    const pool = getTerritoryTeams(edition);
    if (pool.length === 0) throw new Error("Không có dữ liệu đội cho bản chơi này.");

    const wanted = Math.max(config.minTeams, Math.min(config.maxTeams, options.teamCount ?? 8));
    let defs: TerritoryTeamDef[];
    if (options.teamIds && options.teamIds.length > 0) {
      const unique = Array.from(new Set(options.teamIds));
      defs = unique
        .map((id) => getTerritoryTeam(edition, id))
        .filter((t): t is TerritoryTeamDef => !!t);
      if (defs.length < config.minTeams) throw new Error(`Cần ít nhất ${config.minTeams} đội hợp lệ.`);
      if (defs.length > config.maxTeams) throw new Error(`Tối đa ${config.maxTeams} đội mỗi trận.`);
    } else {
      defs = pickDistinctTeams(pool, wanted);
    }

    const width = config.gridWidth;
    const height = config.gridHeight;
    const mask = new Uint8Array(width * height);
    if (config.arenaShape === "vietnam") {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const nx = (x + 0.5) / width;
          const ny = (y + 0.5) / height;
          mask[y * width + x] = pointInPolygon(nx, ny, VIETNAM_ARENA_POLYGON) ? 1 : 0;
        }
      }
    } else {
      mask.fill(1);
    }
    const activeCells = mask.reduce((n, v) => n + v, 0);
    if (activeCells < 100) throw new Error("Sân chơi quá nhỏ - kiểm tra cấu hình lưới.");

    const matchColors = assignTeamColors(defs.length);
    const teams: TerritoryTeam[] = defs.map((def, index) => {
      const angle = -Math.PI / 2 + (Math.PI * 2 * index) / defs.length;
      const baseX = width / 2 + Math.cos(angle) * width * 0.36;
      const baseY = height / 2 + Math.sin(angle) * height * 0.36;
      return {
        def,
        index,
        color: matchColors[index] ?? TERRITORY_PALETTE[index % TERRITORY_PALETTE.length]!,
        cells: 0,
        balls: 0,
        roundWins: 0,
        baseX,
        baseY,
        labelX: null,
        labelY: null,
      };
    });
    for (const team of teams) {
      const inside = nearestInside(mask, width, height, team.baseX, team.baseY);
      team.baseX = inside.x;
      team.baseY = inside.y;
    }

    const now = this.now();
    this.active = {
      matchId: randomId("ter"),
      edition,
      spawnMode: config.spawnMode,
      config,
      status: "running",
      teams,
      teamIndexById: new Map(teams.map((t) => [t.def.id, t.index])),
      owners: new Uint8Array(width * height).fill(EMPTY),
      strength: new Uint8Array(width * height),
      mask,
      activeCells,
      counts: new Array(teams.length).fill(0),
      paintedCells: 0,
      cellViewer: new Int32Array(width * height),
      viewers: [],
      viewerById: new Map(),
      balls: [],
      nextBallId: 1,
      pendingPaint: teams.map(() => new Set<number>()),
      pendingFx: [],
      pendingLabels: [],
      pendingBallLabels: [],
      lastCentroidAt: 0,
      seq: 0,
      startedAt: now,
      elapsedMs: 0,
      lastTickAt: now,
      lastStateAt: now,
      feed: [],
      interactions: 0,
      ballsSpawned: 0,
      roundNo: 0,
      holdTeamIndex: null,
      holdSince: 0,
      winnerTeamIndex: null,
      roundEndsAt: 0,
      pausedAt: null,
      roundTopViewers: [],
      lastPersistedRound: 0,
    };

    this.pushFeed({
      kind: "info",
      text: `Trận mới: ${teams.length} đội - ${edition === "provinces" ? "Tỉnh thành" : "Quốc gia"} · ${config.spawnMode === "tactical" ? "Tactical" : "Chaos"} · ${config.arenaShape === "vietnam" ? "sân chữ S" : "sân chữ nhật"}`,
    });
    this.beginRound();
    return this.getState();
  }

  /** Bắt đầu ván mới với cùng đội: xoá sân, bóng, đếm ngược; giữ chọn phe + số ván thắng. */
  private beginRound(): void {
    const a = this.active!;
    const now = this.now();
    a.roundNo++;
    a.status = "running";
    a.startedAt = now;
    a.elapsedMs = 0;
    a.lastTickAt = now;
    a.lastStateAt = now;
    a.holdTeamIndex = null;
    a.holdSince = 0;
    a.winnerTeamIndex = null;
    a.roundEndsAt = 0;
    a.roundTopViewers = [];
    a.pausedAt = null;
    a.owners.fill(EMPTY);
    a.strength.fill(0);
    a.counts.fill(0);
    a.paintedCells = 0;
    a.cellViewer.fill(0);
    for (const team of a.teams) {
      team.cells = 0;
      team.labelX = null;
      team.labelY = null;
    }
    for (const viewer of a.viewers) {
      viewer.cells = 0;
      viewer.likeCarry = 0;
    }
    a.balls = [];
    a.pendingPaint = a.teams.map(() => new Set<number>());
    a.pendingFx = [];
    a.pendingLabels = [];
    a.pendingBallLabels = [];

    // Vùng nhà: mỗi đội một vùng nhỏ độ bền cao, chia đều quanh sân.
    this.placeHomeZones();
    this.updateCentroids();
    a.lastCentroidAt = now;

    // Bóng khởi động để sân có chuyển động ngay cả khi chưa có viewer nào.
    const seedCount = Math.max(0, Math.min(20, a.config.startBallsPerTeam));
    if (seedCount > 0) {
      for (const team of a.teams) {
        for (let i = 0; i < seedCount; i++) this.spawnBall(team.index, a.config.startBallKind, null);
      }
    }

    this.pushFeed({
      kind: "info",
      text: `Ván ${a.roundNo} bắt đầu - giữ ${a.config.win.thresholdPct}% trong ${a.config.win.holdSec} giây để thắng. ${seedCount > 0 ? `${seedCount} bóng khởi động mỗi đội. ` : ""}Comment mã đội để chọn phe!`,
    });
    this.emit(SOCKET_EVENTS.territoryInit, this.getInit());
    this.emitState();
  }

  pause(): TerritorySnapshot {
    const a = this.requireActive();
    if (a.status === "running") {
      a.status = "paused";
      a.pausedAt = this.now();
    }
    this.emitState();
    return this.getState();
  }

  resume(): TerritorySnapshot {
    const a = this.requireActive();
    if (a.status === "paused") {
      const now = this.now();
      // Thời gian tạm dừng không được tính vào đếm ngược giữ ngưỡng.
      if (a.pausedAt !== null && a.holdTeamIndex !== null) a.holdSince += now - a.pausedAt;
      a.pausedAt = null;
      a.status = "running";
      a.lastTickAt = now;
    }
    this.emitState();
    return this.getState();
  }

  reset(): TerritorySnapshot {
    this.setBot(false);
    this.persistViewers();
    this.active = null;
    this.emitState();
    return this.getState();
  }

  /** Bỏ qua thời gian chờ, mở ván kế tiếp ngay (khi ván trước đã kết thúc). */
  nextRound(): TerritorySnapshot {
    const a = this.requireActive();
    if (a.status === "finished") this.beginRound();
    return this.getState();
  }

  // ---- vòng lặp ----

  startLoop(): void {
    if (!this.enableTimer || this.timer) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
    (this.timer as { unref?: () => void }).unref?.();
  }

  stopLoop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Một bước mô phỏng. Có thể gọi thủ công trong test với dtMs cố định. */
  tick(dtMs?: number): void {
    const a = this.active;
    if (!a) return;
    const now = this.now();

    if (a.status === "finished") {
      if (a.roundEndsAt > 0 && now >= a.roundEndsAt) {
        this.beginRound();
      } else if (now - a.lastStateAt >= STATE_INTERVAL_MS) {
        a.lastStateAt = now;
        this.emitState();
      }
      return;
    }
    if (a.status !== "running") return;

    const dt = dtMs !== undefined ? dtMs / 1000 : Math.min(0.1, Math.max(0.01, (now - a.lastTickAt) / 1000));
    a.lastTickAt = now;
    a.elapsedMs += dt * 1000;

    this.stepBalls(dt, now);
    if (now - a.lastCentroidAt >= 1500) {
      a.lastCentroidAt = now;
      this.updateCentroids();
    }
    this.checkWin(now);
    this.emitFrame(now);

    if (now - a.lastStateAt >= STATE_INTERVAL_MS) {
      a.lastStateAt = now;
      this.emitState();
    }
  }

  /**
   * Điều kiện thắng: đội dẫn đầu đạt >= thresholdPct (51%) và giữ liên tục
   * holdSec (10 giây). Mất ngưỡng -> đếm ngược về 0.
   */
  private checkWin(now: number): void {
    const a = this.active!;
    let leader: TerritoryTeam | null = null;
    for (const team of a.teams) {
      if (!leader || team.cells > leader.cells) leader = team;
    }
    const pct = leader ? (leader.cells / a.activeCells) * 100 : 0;
    if (leader && pct >= a.config.win.thresholdPct) {
      if (a.holdTeamIndex !== leader.index) {
        a.holdTeamIndex = leader.index;
        a.holdSince = now;
        this.pushFeed({
          kind: "win",
          text: `SẮP THẮNG: ${leader.def.code} đạt ${pct.toFixed(1)}% - giữ ${a.config.win.holdSec} giây để thắng! Các đội khác phản công!`,
          teamId: leader.def.id,
          teamCode: leader.def.code,
          color: leader.color,
        });
      } else if (now - a.holdSince >= a.config.win.holdSec * 1000) {
        this.finishRound(leader.index, now);
      }
    } else if (a.holdTeamIndex !== null) {
      const previous = a.teams[a.holdTeamIndex]!;
      a.holdTeamIndex = null;
      a.holdSince = 0;
      this.pushFeed({
        kind: "info",
        text: `${previous.def.code} mất ngưỡng ${a.config.win.thresholdPct}% - đếm ngược đặt lại!`,
        teamCode: previous.def.code,
        color: previous.color,
      });
    }
  }

  private finishRound(winnerIndex: number, now: number): void {
    const a = this.active!;
    const winner = a.teams[winnerIndex]!;
    a.status = "finished";
    a.winnerTeamIndex = winnerIndex;
    a.holdTeamIndex = winnerIndex;
    a.holdSince = now - a.config.win.holdSec * 1000;
    winner.roundWins++;
    a.roundEndsAt = now + a.config.win.autoNextRoundSec * 1000;
    this.persistViewers();
    a.roundTopViewers = this.computeTopViewers(3);
    const summary: TerritoryRoundSummary = {
      matchId: a.matchId,
      roundNo: a.roundNo,
      winnerTeamId: winner.def.id,
      winnerCode: winner.def.code,
      winnerName: winner.def.name,
      winnerColor: winner.color,
      topViewers: a.roundTopViewers,
      roundWins: a.teams.map((t) => ({ teamId: t.def.id, code: t.def.code, wins: t.roundWins })),
      endedAt: now,
      nextRoundInMs: a.config.win.autoNextRoundSec * 1000,
    };
    this.pushFeed({
      kind: "win",
      text: `CHIẾN THẮNG: ${winner.def.code} - ${winner.def.name}! Ván ${a.roundNo} khép lại.`,
      teamId: winner.def.id,
      teamCode: winner.def.code,
      color: winner.color,
    });
    this.emit(SOCKET_EVENTS.territoryRound, summary);
    this.emitState();
  }

  private computeTopViewers(limit: number): TerritoryTopViewer[] {
    const a = this.active;
    if (!a) return [];
    return a.viewers
      .filter((v): v is ViewerRuntime & { teamIndex: number } => v.cells > 0 && v.teamIndex !== null)
      .sort((x, y) => y.cells - x.cells)
      .slice(0, limit)
      .map((v) => {
        const team = a.teams[v.teamIndex]!;
        return {
          name: v.name,
          teamId: team.def.id,
          teamCode: team.def.code,
          teamColor: team.color,
          cells: v.cells,
          avatar: v.avatar,
          title: this.titleFor(v.totalCells),
          totalCells: v.totalCells,
        };
      });
  }

  private titleFor(totalCells: number): string {
    const titles = this.active?.config.viewerTitles ?? [];
    let name = titles[0]?.name ?? "Tân binh";
    for (const title of titles) if (totalCells >= title.minCells) name = title.name;
    return name;
  }

  /** Ghi đóng góp của ván hiện tại vào kho danh hiệu - mỗi ván một lần. */
  private persistViewers(): void {
    const a = this.active;
    if (!a || !this.viewerStore) return;
    if (a.lastPersistedRound === a.roundNo) return;
    const entries = a.viewers
      .filter((v) => v.cells > 0)
      .map((v) => ({ viewerId: v.id, name: v.name, cells: v.cells }));
    try {
      if (entries.length > 0) this.viewerStore.addMany(entries);
      a.lastPersistedRound = a.roundNo;
      for (const v of a.viewers) if (v.cells > 0) v.totalCells += v.cells;
    } catch {
      // Kho lưu trữ lỗi không được làm sập trận đang chạy.
    }
  }

  private stepBalls(dt: number, now: number): void {
    const a = this.active!;
    for (const ball of a.balls) {
      // Quỹ đạo cong nhẹ: xoay vector vận tốc một chút mỗi tick (tốc độ giữ nguyên).
      const turn = (Math.random() - 0.5) * 0.9 * dt;
      if (turn !== 0) {
        const cos = Math.cos(turn);
        const sin = Math.sin(turn);
        const vx = ball.vx * cos - ball.vy * sin;
        const vy = ball.vx * sin + ball.vy * cos;
        ball.vx = vx;
        ball.vy = vy;
      }
      const boost = now < ball.boostUntil ? a.config.buff.boostSpeedMultiplier : 1;
      const speed = Math.hypot(ball.vx, ball.vy) * boost;
      const dist = speed * dt;
      const steps = Math.max(1, Math.ceil(dist / Math.max(0.6, ball.paintRadius * 0.55)));
      const sx = (ball.vx * boost * dt) / steps;
      const sy = (ball.vy * boost * dt) / steps;
      const viewerIndex = a.viewerById.get(ball.viewerId) ?? -1;
      for (let s = 0; s < steps; s++) {
        this.moveBall(ball, sx, sy);
      }
      if (now - ball.lastPaintAt >= a.config.paintIntervalMs) {
        ball.lastPaintAt = now;
        this.paintCircle(ball.x, ball.y, ball.paintRadius, ball.team, viewerIndex);
      }
    }
    this.collideBalls();
    // Va chạm có thể đẩy bóng ra ngoài sân - kéo về ô hợp lệ gần nhất.
    for (const ball of a.balls) {
      if (this.isInside(ball.x, ball.y)) continue;
      const p = nearestInside(a.mask, a.config.gridWidth, a.config.gridHeight, ball.x, ball.y);
      ball.x = p.x;
      ball.y = p.y;
    }
  }

  private moveBall(ball: Ball, sx: number, sy: number): void {
    const a = this.active!;
    const nx = ball.x + sx;
    const ny = ball.y + sy;
    if (this.isInside(nx, ny)) {
      ball.x = nx;
      ball.y = ny;
      return;
    }
    if (this.isInside(nx, ball.y)) {
      ball.x = nx;
      ball.vy = -ball.vy;
      return;
    }
    if (this.isInside(ball.x, ny)) {
      ball.y = ny;
      ball.vx = -ball.vx;
      return;
    }
    ball.vx = -ball.vx;
    ball.vy = -ball.vy;
    // Tránh kẹt trong góc lõm: đẩy về tâm sân một chút.
    const cx = a.config.gridWidth / 2;
    const cy = a.config.gridHeight / 2;
    ball.x += Math.sign(cx - ball.x) * 0.5;
    ball.y += Math.sign(cy - ball.y) * 0.5;
  }

  private collideBalls(): void {
    const a = this.active!;
    const balls = a.balls;
    if (balls.length < 2) return;
    const cellSize = 12;
    const buckets = new Map<number, number[]>();
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]!;
      const key = Math.floor(b.y / cellSize) * 4096 + Math.floor(b.x / cellSize);
      const list = buckets.get(key);
      if (list) list.push(i);
      else buckets.set(key, [i]);
    }
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]!;
      const gx = Math.floor(b.x / cellSize);
      const gy = Math.floor(b.y / cellSize);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const list = buckets.get((gy + oy) * 4096 + (gx + ox));
          if (!list) continue;
          for (const j of list) {
            if (j <= i) continue;
            const o = balls[j]!;
            const dx = o.x - b.x;
            const dy = o.y - b.y;
            const minDist = b.radius + o.radius;
            const d2 = dx * dx + dy * dy;
            if (d2 <= 1e-6 || d2 >= minDist * minDist) continue;
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = (minDist - d) / 2;
            b.x -= nx * overlap;
            b.y -= ny * overlap;
            o.x += nx * overlap;
            o.y += ny * overlap;
            const rel = (b.vx - o.vx) * nx + (b.vy - o.vy) * ny;
            if (rel > 0) {
              b.vx -= rel * nx;
              b.vy -= rel * ny;
              o.vx += rel * nx;
              o.vy += rel * ny;
            }
          }
        }
      }
    }
  }

  // ---- tô màu ----

  /** Vùng nhà đầu ván: hình tròn nhỏ quanh điểm xuất phát, độ bền cao. */
  private placeHomeZones(): void {
    const a = this.active!;
    const pct = Math.max(0, Math.min(40, a.config.homeZonePct));
    if (pct <= 0) return;
    const targetCells = Math.round((pct / 100) * a.activeCells);
    if (targetCells < 20) return;
    const radius = Math.sqrt(targetCells / Math.PI);
    const { gridWidth: W, gridHeight: H } = a.config;
    for (const team of a.teams) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * team.index) / a.teams.length;
      const center = nearestInside(
        a.mask,
        W,
        H,
        W / 2 + Math.cos(angle) * W * 0.34,
        H / 2 + Math.sin(angle) * H * 0.34,
      );
      const paint = (x: number, y: number, r: number) =>
        this.paintCircle(
          x,
          y,
          r,
          team.index,
          -1,
          a.config.strength.homeStrength,
          a.config.strength.homeStrength,
          true,
        );
      // Nhiều thuỳ chồng nhau thay vì một hình tròn hoàn hảo -> vùng nhà hữu cơ.
      const lobes = 6;
      for (let k = 0; k < lobes; k++) {
        const lobeAngle = (k / lobes) * Math.PI * 2 + team.index * 0.7;
        const spread = radius * (0.4 + Math.random() * 0.18);
        const lobeRadius = radius * (0.3 + Math.random() * 0.12);
        paint(center.x + Math.cos(lobeAngle) * spread, center.y + Math.sin(lobeAngle) * spread, lobeRadius);
      }
      paint(center.x, center.y, radius * 0.55);
    }
  }

  /**
   * Tô một vùng tròn có độ bền. Cùng đội: cộng độ bền (tối đa max).
   * Đội khác: trừ độ bền; về 0 thì đổi chủ với captureStrength.
   */
  private paintCircle(
    x: number,
    y: number,
    radius: number,
    teamIndex: number,
    viewerIndex: number,
    hitPower?: number,
    captureStrength = 1,
    onlyEmpty = false,
  ): void {
    const a = this.active!;
    const { gridWidth: W, gridHeight: H } = a.config;
    const power = Math.max(1, hitPower ?? a.config.strength.ballHit);
    const maxStrength = a.config.strength.max;
    const r = Math.max(0.6, radius);
    const r2 = r * r;
    const minX = Math.max(0, Math.floor(x - r));
    const maxX = Math.min(W - 1, Math.ceil(x + r));
    const minY = Math.max(0, Math.floor(y - r));
    const maxY = Math.min(H - 1, Math.ceil(y + r));
    for (let cy = minY; cy <= maxY; cy++) {
      const dy = cy + 0.5 - y;
      for (let cx = minX; cx <= maxX; cx++) {
        const dx = cx + 0.5 - x;
        if (dx * dx + dy * dy > r2) continue;
        const idx = cy * W + cx;
        if (!a.mask[idx]) continue;
        const prev = a.owners[idx]!;
        if (onlyEmpty && prev !== EMPTY) continue;

        if (prev === teamIndex) {
          a.strength[idx] = Math.min(maxStrength, a.strength[idx]! + power);
          continue;
        }
        if (prev === EMPTY) {
          a.owners[idx] = teamIndex;
          a.strength[idx] = Math.min(maxStrength, power);
          a.counts[teamIndex]!++;
          a.teams[teamIndex]!.cells++;
          a.paintedCells++;
          a.pendingPaint[teamIndex]!.add(idx);
          this.attributeCell(idx, viewerIndex);
          continue;
        }
        const remaining = a.strength[idx]! - power;
        if (remaining > 0) {
          a.strength[idx] = remaining;
          continue;
        }
        a.owners[idx] = teamIndex;
        a.strength[idx] = Math.max(1, Math.min(maxStrength, captureStrength));
        a.counts[prev]!--;
        a.teams[prev]!.cells--;
        a.counts[teamIndex]!++;
        a.teams[teamIndex]!.cells++;
        a.pendingPaint[teamIndex]!.add(idx);
        this.attributeCell(idx, viewerIndex);
      }
    }
  }

  /** Trọng tâm vùng liên thông lớn nhất của từng đội - dùng đặt nhãn mã đội trên sân. */
  private updateCentroids(): void {
    const a = this.active!;
    const { gridWidth: W, gridHeight: H } = a.config;
    const total = W * H;
    const visited = new Uint8Array(total);
    const sizes = new Array<number>(a.teams.length).fill(0);
    const sumX = new Array<number>(a.teams.length).fill(0);
    const sumY = new Array<number>(a.teams.length).fill(0);
    const stack: number[] = [];
    for (let start = 0; start < total; start++) {
      const owner = a.owners[start]!;
      if (owner === EMPTY || visited[start]) continue;
      visited[start] = 1;
      stack.length = 0;
      stack.push(start);
      let size = 0;
      let sx = 0;
      let sy = 0;
      while (stack.length > 0) {
        const idx = stack.pop()!;
        size++;
        const x = idx % W;
        const y = (idx - x) / W;
        sx += x;
        sy += y;
        if (x > 0) {
          const n = idx - 1;
          if (!visited[n] && a.owners[n] === owner) { visited[n] = 1; stack.push(n); }
        }
        if (x < W - 1) {
          const n = idx + 1;
          if (!visited[n] && a.owners[n] === owner) { visited[n] = 1; stack.push(n); }
        }
        if (y > 0) {
          const n = idx - W;
          if (!visited[n] && a.owners[n] === owner) { visited[n] = 1; stack.push(n); }
        }
        if (y < H - 1) {
          const n = idx + W;
          if (!visited[n] && a.owners[n] === owner) { visited[n] = 1; stack.push(n); }
        }
      }
      if (size > sizes[owner]!) {
        sizes[owner] = size;
        sumX[owner] = sx;
        sumY[owner] = sy;
      }
    }
    for (const team of a.teams) {
      const size = sizes[team.index]!;
      if (size === 0) {
        team.labelX = null;
        team.labelY = null;
        continue;
      }
      const point = this.nearestOwnedCell(team.index, sumX[team.index]! / size, sumY[team.index]! / size);
      team.labelX = (point.x + 0.5) / W;
      team.labelY = (point.y + 0.5) / H;
    }
  }

  /** Nếu trọng tâm rơi ra ngoài vùng (hình lõm), kéo về ô cùng đội gần nhất. */
  private nearestOwnedCell(teamIndex: number, x: number, y: number): { x: number; y: number } {
    const a = this.active!;
    const { gridWidth: W, gridHeight: H } = a.config;
    const cx = Math.max(0, Math.min(W - 1, Math.round(x)));
    const cy = Math.max(0, Math.min(H - 1, Math.round(y)));
    if (a.owners[cy * W + cx] === teamIndex) return { x: cx, y: cy };
    for (let r = 1; r < Math.max(W, H); r++) {
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
          const nx = cx + ox;
          const ny = cy + oy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          if (a.owners[ny * W + nx] === teamIndex) return { x: nx, y: ny };
        }
      }
    }
    return { x: cx, y: cy };
  }

  private attributeCell(idx: number, viewerIndex: number): void {
    const a = this.active!;
    const prevViewer = a.cellViewer[idx]!;
    if (prevViewer > 0) a.viewers[prevViewer - 1]!.cells--;
    if (viewerIndex >= 0) {
      const viewer = a.viewers[viewerIndex]!;
      a.cellViewer[idx] = viewerIndex + 1;
      viewer.cells++;
    } else {
      a.cellViewer[idx] = 0;
    }
  }

  private isInside(x: number, y: number): boolean {
    const a = this.active!;
    const { gridWidth: W, gridHeight: H } = a.config;
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    return a.mask[Math.floor(y) * W + Math.floor(x)] === 1;
  }

  private randomInside(): { x: number; y: number } {
    const a = this.active!;
    const { gridWidth: W, gridHeight: H } = a.config;
    for (let i = 0; i < 40; i++) {
      const x = rand(2, W - 2);
      const y = rand(2, H - 2);
      if (this.isInside(x, y)) return { x, y };
    }
    const fallback = nearestInside(a.mask, W, H, W / 2, H / 2);
    return { x: fallback.x, y: fallback.y };
  }

  // ---- bóng ----

  /** viewer = null cho bóng khởi động / bóng hệ thống (không tính vào đóng góp cá nhân). */
  private spawnBall(teamIndex: number, kind: TerritoryBallKind, viewer: ViewerRuntime | null): void {
    const a = this.active!;
    const cfg = a.config;
    const kindCfg = cfg.ballKinds[kind];
    const team = a.teams[teamIndex]!;
    const pct = (a.counts[teamIndex]! / a.activeCells) * 100;
    const weakScale = pct < cfg.buff.weakTeamPct ? cfg.buff.weakTeamBallScale : 1;

    // Giới hạn bóng mỗi viewer: bóng cũ nhất của viewer biến mất trước.
    if (viewer) {
      let owned = 0;
      for (let i = 0; i < a.balls.length; i++) if (a.balls[i]!.viewerId === viewer.id) owned++;
      if (owned >= cfg.buff.maxBallsPerViewer) {
        for (let i = 0; i < a.balls.length; i++) {
          if (a.balls[i]!.viewerId === viewer.id) {
            a.balls.splice(i, 1);
            break;
          }
        }
      }
    }

    let x: number;
    let y: number;
    if (a.spawnMode === "tactical") {
      x = team.baseX + rand(-2, 2);
      y = team.baseY + rand(-2, 2);
      if (!this.isInside(x, y)) {
        const p = nearestInside(a.mask, cfg.gridWidth, cfg.gridHeight, team.baseX, team.baseY);
        x = p.x;
        y = p.y;
      }
    } else {
      const p = this.randomInside();
      x = p.x;
      y = p.y;
    }

    const towardCenter = a.spawnMode === "tactical";
    const angle = towardCenter
      ? Math.atan2(cfg.gridHeight / 2 - y, cfg.gridWidth / 2 - x) + rand(-0.9, 0.9)
      : rand(0, Math.PI * 2);
    const speed = kindCfg.speed;

    const ball: Ball = {
      id: a.nextBallId++,
      team: teamIndex,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: kindCfg.radius * weakScale,
      paintRadius: kindCfg.paintRadius * weakScale,
      kind,
      viewerId: viewer?.id ?? "",
      viewerName: viewer?.name ?? "",
      boostUntil: 0,
      bornAt: this.now(),
      lastPaintAt: 0,
    };
    a.balls.push(ball);
    a.ballsSpawned++;
    if (a.balls.length > cfg.maxBalls) a.balls.shift();
    if (viewer) {
      a.pendingBallLabels.push([ball.id, viewer.name, viewer.avatar ?? null]);
      if (a.pendingBallLabels.length > 120) a.pendingBallLabels.shift();
    }
  }

  private boostViewerBalls(viewer: ViewerRuntime, seconds: number): Ball | null {
    const a = this.active!;
    const until = this.now() + seconds * 1000;
    let first: Ball | null = null;
    for (const ball of a.balls) {
      if (ball.viewerId !== viewer.id) continue;
      ball.boostUntil = until;
      if (!first) first = ball;
    }
    if (!first) {
      this.spawnBall(this.resolveTeamIndex(viewer, null), "medium", viewer);
      const spawned = a.balls[a.balls.length - 1]!;
      spawned.boostUntil = until;
      first = spawned;
    }
    return first;
  }

  // ---- viewer / đội ----

  private viewerFor(id: string, name: string, avatar?: string | null): ViewerRuntime {
    const a = this.active!;
    const existing = a.viewerById.get(id);
    if (existing !== undefined) {
      const v = a.viewers[existing]!;
      if (name) v.name = name;
      if (avatar) v.avatar = avatar;
      v.lastSeen = this.now();
      return v;
    }
    const v: ViewerRuntime = {
      id,
      name: name || "Khán giả",
      avatar: avatar ?? null,
      teamIndex: null,
      switches: 0,
      cells: 0,
      totalCells: this.viewerStore?.load(id)?.totalCells ?? 0,
      likes: 0,
      likeCarry: 0,
      gifts: 0,
      interactions: 0,
      lastSeen: this.now(),
    };
    a.viewerById.set(id, a.viewers.length);
    a.viewers.push(v);
    return v;
  }

  private weakestTeamIndex(): number {
    const a = this.active!;
    let best = 0;
    let bestCells = Infinity;
    const ties: number[] = [];
    for (const team of a.teams) {
      if (team.cells < bestCells) {
        bestCells = team.cells;
        best = team.index;
        ties.length = 0;
        ties.push(team.index);
      } else if (team.cells === bestCells) {
        ties.push(team.index);
      }
    }
    return ties.length > 1 ? ties[randInt(0, ties.length - 1)]! : best;
  }

  private assignTeam(viewer: ViewerRuntime, teamIndex: number, countSwitch: boolean): boolean {
    const a = this.active!;
    if (viewer.teamIndex === teamIndex) return true;
    if (viewer.teamIndex === null) {
      viewer.teamIndex = teamIndex;
      return true;
    }
    if (!countSwitch) {
      viewer.teamIndex = teamIndex;
      return true;
    }
    if (!a.config.allowTeamSwitch || viewer.switches >= a.config.maxTeamSwitchPerMatch) return false;
    viewer.teamIndex = teamIndex;
    viewer.switches++;
    return true;
  }

  private resolveTeamIndex(viewer: ViewerRuntime, teamId: string | null): number {
    const a = this.active!;
    if (teamId) {
      const idx = a.teamIndexById.get(teamId);
      if (idx !== undefined) {
        this.assignTeam(viewer, idx, false);
        return idx;
      }
    }
    if (viewer.teamIndex !== null) return viewer.teamIndex;
    const weakest = this.weakestTeamIndex();
    this.assignTeam(viewer, weakest, false);
    const team = a.teams[weakest]!;
    this.pushFeed({
      kind: "join",
      text: `@${viewer.name} chưa chọn phe - tạm về ${team.def.code}. Comment mã đội để chọn!`,
      teamId: team.def.id,
      teamCode: team.def.code,
      color: team.color,
      viewerName: viewer.name,
    });
    return weakest;
  }

  /** Khớp comment với mã/tên đội - alias dài và khớp chính xác được ưu tiên. */
  matchTeamByComment(comment: string): number | null {
    const a = this.active;
    if (!a) return null;
    const c = normalizeKeyword(comment);
    if (!c) return null;
    const tokens = c.split(/[^a-z0-9]+/).filter(Boolean);
    let best: { index: number; weight: number } | null = null;
    for (const team of a.teams) {
      for (const raw of team.def.aliases) {
        const alias = normalizeKeyword(raw);
        if (!alias) continue;
        let weight = 0;
        if (c === alias) weight = 1000 + alias.length;
        else if (!alias.includes(" ") && tokens.includes(alias)) weight = 500 + alias.length;
        else if (alias.length >= 4 && c.includes(alias)) weight = 100 + alias.length;
        if (weight > 0 && (!best || weight > best.weight)) best = { index: team.index, weight };
      }
    }
    return best ? best.index : null;
  }

  // ---- hành động ----

  mock(input: TerritoryMockInput): TerritoryMockResult {
    const a = this.active;
    if (!a || a.status !== "running") return { ok: false, message: "Chưa có trận đang chạy." };
    const viewerName = input.viewerName?.trim() || "Mock Viewer";
    const viewerId = input.viewerId?.trim() || `mock:${normalizeKeyword(viewerName)}`;
    const viewer = this.viewerFor(viewerId, viewerName, input.avatar);
    viewer.interactions++;
    a.interactions++;

    switch (input.action) {
      case "like": {
        const count = Math.max(1, input.likeCount ?? a.config.likes.perBall);
        viewer.likes += count;
        viewer.likeCarry += count;
        const teamIndex = this.resolveTeamIndex(viewer, input.teamId ?? null);
        let spawned = 0;
        while (viewer.likeCarry >= a.config.likes.perBall) {
          viewer.likeCarry -= a.config.likes.perBall;
          this.spawnBall(teamIndex, "small", viewer);
          spawned++;
        }
        if (spawned > 0) {
          this.pushFeed({ kind: "ball", text: `@${viewer.name} thả ${spawned} bóng nhỏ (like)`, teamId: a.teams[teamIndex]!.def.id, viewerName: viewer.name });
        }
        return { ok: true, teamId: a.teams[teamIndex]!.def.id };
      }
      case "comment": {
        let teamIndex: number | null = null;
        if (input.comment) {
          const matched = this.matchTeamByComment(input.comment);
          if (matched !== null) {
            const assigned = this.assignTeam(viewer, matched, true);
            if (!assigned) {
              this.pushFeed({ kind: "info", text: `@${viewer.name} đã hết lượt đổi đội`, viewerName: viewer.name });
            }
          }
        }
        teamIndex = this.resolveTeamIndex(viewer, null);
        this.spawnBall(teamIndex, "small", viewer);
        const team = a.teams[teamIndex]!;
        this.pushFeed({
          kind: "ball",
          text: `@${viewer.name} chọn ${team.def.code} và thả bóng nhỏ`,
          teamId: team.def.id,
          teamCode: team.def.code,
          color: team.color,
          viewerName: viewer.name,
        });
        return { ok: true, teamId: team.def.id };
      }
      case "follow":
      case "share": {
        const teamIndex = this.resolveTeamIndex(viewer, input.teamId ?? null);
        this.spawnBall(teamIndex, "medium", viewer);
        const team = a.teams[teamIndex]!;
        this.pushFeed({
          kind: "ball",
          text: `@${viewer.name} ${input.action === "follow" ? "theo dõi" : "chia sẻ"} - tặng ${team.def.code} bóng vừa`,
          teamId: team.def.id,
          teamCode: team.def.code,
          color: team.color,
          viewerName: viewer.name,
        });
        return { ok: true, teamId: team.def.id };
      }
      case "gift": {
        viewer.gifts++;
        const teamIndex = this.resolveTeamIndex(viewer, input.teamId ?? null);
        const team = a.teams[teamIndex]!;
        const override = input.giftName
          ? a.config.giftOverrides.find((g) => normalizeKeyword(g.name) === normalizeKeyword(input.giftName!))
          : undefined;
        const tier = input.giftTier ? a.config.giftTiers.find((t) => t.tier === input.giftTier) : undefined;
        const action = override?.action ?? tier?.action ?? "ball";
        const giftLabel = input.giftName || tier?.label || "Quà";
        this.runAction(action, teamIndex, viewer, override ?? tier, input.giftCount ?? 1);
        this.pushFeed({
          kind: action === "bomb" ? "bomb" : action === "lightning" ? "lightning" : action === "boost" ? "boost" : action === "clear" ? "clear" : "ball",
          text: `@${viewer.name} tặng ${giftLabel} cho ${team.def.code}`,
          teamId: team.def.id,
          teamCode: team.def.code,
          color: team.color,
          viewerName: viewer.name,
        });
        return { ok: true, teamId: team.def.id };
      }
      default:
        return { ok: false, message: "Hành động không hợp lệ." };
    }
  }

  /**
   * Nhận sự kiện livestream thật (đi qua LivestreamManager: demo hoặc cầu nối
   * tiktok-live-connector) và quy đổi thành hành động Territory War.
   */
  ingestLive(event: LivestreamEvent, gift?: GiftMapping | null): TerritoryMockResult | null {
    const a = this.active;
    if (!a || a.status !== "running") return null;
    const base = { viewerId: event.viewerId, viewerName: event.viewerName, avatar: event.avatar };
    switch (event.type) {
      case "like":
        return this.mock({ ...base, action: "like", likeCount: event.likeCount ?? 1 });
      case "comment":
        return this.mock({ ...base, action: "comment", comment: event.comment });
      case "follow":
        return this.mock({ ...base, action: "follow" });
      case "share":
        return this.mock({ ...base, action: "share" });
      case "gift": {
        // Ưu tiên kim cương do bridge gửi; nếu thiếu thì dùng điểm Gift Manager.
        const value = event.diamondCount ?? gift?.points ?? 1;
        const tiers = [...a.config.giftTiers].sort((x, y) => y.minDiamonds - x.minDiamonds);
        const tier = tiers.find((t) => value >= t.minDiamonds)?.tier ?? 1;
        return this.mock({
          ...base,
          action: "gift",
          giftName: event.giftName,
          giftTier: tier,
          giftCount: event.giftCount ?? 1,
        });
      }
      default:
        return null;
    }
  }

  private runAction(
    action: TerritoryActionKind,
    teamIndex: number,
    viewer: ViewerRuntime,
    source: Pick<TerritoryGiftTier, "ballKind" | "ballCount" | "bombCount" | "boostSec"> | TerritoryGiftOverride | undefined,
    giftCount: number,
  ): void {
    const a = this.active!;
    const viewerIndex = a.viewerById.get(viewer.id) ?? -1;
    switch (action) {
      case "ball": {
        const kind = source?.ballKind ?? "small";
        const count = Math.max(1, (source?.ballCount ?? 1) * giftCount);
        for (let i = 0; i < count; i++) this.spawnBall(teamIndex, kind, viewer);
        break;
      }
      case "bomb": {
        const count = Math.max(1, (source?.bombCount ?? 1) * giftCount);
        for (let i = 0; i < count; i++) {
          const p = this.randomInside();
          this.paintCircle(
            p.x,
            p.y,
            a.config.effects.bombRadius,
            teamIndex,
            viewerIndex,
            a.config.strength.bombHits,
            a.config.strength.bombHits,
          );
          a.pendingFx.push({ kind: "bomb", x: round1(p.x), y: round1(p.y), team: teamIndex });
          this.pushLabel({ kind: "bomb", x: round1(p.x), y: round1(p.y), team: teamIndex, name: viewer.name, avatar: viewer.avatar });
        }
        break;
      }
      case "lightning": {
        const count = Math.max(1, (source?.bombCount ?? 1) * giftCount);
        for (let i = 0; i < count; i++) {
          const p = this.randomInside();
          this.paintCircle(
            p.x,
            p.y,
            a.config.effects.lightningRadius,
            teamIndex,
            viewerIndex,
            a.config.strength.lightningHits,
            a.config.strength.lightningHits,
          );
          a.pendingFx.push({ kind: "lightning", x: round1(p.x), y: round1(p.y), team: teamIndex });
          this.pushLabel({ kind: "lightning", x: round1(p.x), y: round1(p.y), team: teamIndex, name: viewer.name, avatar: viewer.avatar });
        }
        break;
      }
      case "boost": {
        const seconds = source?.boostSec ?? a.config.buff.boostSec;
        const first = this.boostViewerBalls(viewer, seconds);
        if (first) {
          a.pendingFx.push({ kind: "boost", x: round1(first.x), y: round1(first.y), team: teamIndex });
          this.pushLabel({ kind: "boost", x: round1(first.x), y: round1(first.y), team: teamIndex, name: viewer.name, avatar: viewer.avatar });
        }
        break;
      }
      case "clear": {
        a.owners.fill(EMPTY);
        a.strength.fill(0);
        a.counts.fill(0);
        a.cellViewer.fill(0);
        for (const team of a.teams) team.cells = 0;
        for (const v of a.viewers) v.cells = 0;
        for (const set of a.pendingPaint) set.clear();
        a.paintedCells = 0;
        a.pendingFx.push({ kind: "clear", x: a.config.gridWidth / 2, y: a.config.gridHeight / 2, team: teamIndex });
        this.pushLabel({ kind: "clear", x: a.config.gridWidth / 2, y: a.config.gridHeight / 2, team: teamIndex, name: viewer.name, avatar: viewer.avatar });
        break;
      }
      case "none":
      default:
        break;
    }
  }

  // ---- bot đông người ----

  setBot(enabled: boolean, eventsPerSec?: number): void {
    this.botEnabled = enabled;
    if (this.botTimer) clearInterval(this.botTimer);
    this.botTimer = null;
    if (!enabled) {
      this.emitState();
      return;
    }
    const rate = Math.max(1, Math.min(50, eventsPerSec ?? this.active?.config.mockBotEventsPerSec ?? 6));
    this.botIntensity = rate;
    this.botTimer = setInterval(() => this.botStep(), Math.max(40, Math.round(1000 / rate)));
    (this.botTimer as { unref?: () => void }).unref?.();
    this.emitState();
  }

  getBotIntensity(): number {
    return this.botIntensity;
  }

  private botStep(): void {
    const a = this.active;
    if (!a || a.status !== "running" || a.teams.length === 0) return;
    const team = a.teams[randInt(0, a.teams.length - 1)]!;
    const viewerName = BOT_NAMES[randInt(0, BOT_NAMES.length - 1)]!;
    const roll = Math.random();
    if (roll < 0.55) {
      this.mock({ action: "like", teamId: team.def.id, viewerName, likeCount: a.config.likes.perBall });
    } else if (roll < 0.7) {
      this.mock({ action: "comment", teamId: team.def.id, viewerName, comment: team.def.code });
    } else if (roll < 0.8) {
      this.mock({ action: "follow", teamId: team.def.id, viewerName });
    } else if (roll < 0.9) {
      this.mock({ action: "share", teamId: team.def.id, viewerName });
    } else {
      this.mock({ action: "gift", teamId: team.def.id, viewerName, giftTier: randInt(1, 4) as 1 | 2 | 3 | 4, giftCount: 1 });
    }
  }

  // ---- phát sự kiện ----

  private emitFrame(now: number): void {
    const a = this.active!;
    const paint: Array<[number, number[]]> = [];
    for (let i = 0; i < a.teams.length; i++) {
      const set = a.pendingPaint[i]!;
      if (set.size > 0) {
        paint.push([i, Array.from(set)]);
        set.clear();
      }
    }
    const frame: TerritoryFrame = {
      seq: ++a.seq,
      t: now,
      balls: a.balls.map((b) => [b.id, b.team, round1(b.x), round1(b.y), round1(b.radius), BALL_KIND_INDEX[b.kind]]),
      paint,
      fx: a.pendingFx.splice(0),
      labels: a.pendingLabels.splice(0),
      ballLabels: a.pendingBallLabels.splice(0),
      pct: a.counts.map((c) => round2((c / a.activeCells) * 100)),
      counts: a.counts.slice(),
    };
    this.emit(SOCKET_EVENTS.territoryFrame, frame);
  }

  private emitState(): void {
    this.emit(SOCKET_EVENTS.territoryState, this.getState());
  }

  private pushLabel(label: TerritoryLabel): void {
    const a = this.active;
    if (!a) return;
    a.pendingLabels.push(label);
    if (a.pendingLabels.length > 40) a.pendingLabels.shift();
  }

  private pushFeed(item: Omit<TerritoryFeedItem, "id" | "ts">): void {
    const a = this.active;
    if (!a) return;
    const full: TerritoryFeedItem = { ...item, id: randomId("tfd"), ts: this.now() };
    a.feed.push(full);
    if (a.feed.length > MAX_FEED) a.feed.splice(0, a.feed.length - MAX_FEED);
    this.emit(SOCKET_EVENTS.territoryFeed, full);
  }

  private requireActive(): ActiveMatch {
    if (!this.active) throw new Error("Chưa có trận Territory War nào.");
    return this.active;
  }
}

// ---------------------------------------------------------------------------
// Tiện ích chọn đội
// ---------------------------------------------------------------------------

/** Chọn n đội có màu đại diện đủ khác nhau (greedy theo khoảng cách màu). */
export const pickDistinctTeams = (pool: TerritoryTeamDef[], count: number): TerritoryTeamDef[] => {
  const target = Math.max(1, Math.min(count, pool.length));
  const remaining = [...pool];
  const picked: TerritoryTeamDef[] = [];
  // Bắt đầu từ một đội ngẫu nhiên để mỗi trận khác nhau.
  picked.push(remaining.splice(randInt(0, remaining.length - 1), 1)[0]!);
  while (picked.length < target && remaining.length > 0) {
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i]!;
      let minDist = Infinity;
      for (const chosen of picked) {
        const d = colorDistance(candidate.color, chosen.color);
        if (d < minDist) minDist = d;
      }
      const score = minDist + Math.random() * 12;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    picked.push(remaining.splice(bestIdx, 1)[0]!);
  }
  return picked;
};

const hexToRgb = (hex: string): [number, number, number] => {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const colorDistance = (a: string, b: string): number => {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
};

/** Tìm ô gần nhất nằm trong mask (dò theo vòng xoáy). */
export const nearestInside = (
  mask: Uint8Array,
  width: number,
  height: number,
  x: number,
  y: number,
): { x: number; y: number } => {
  const cx = Math.max(0, Math.min(width - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(height - 1, Math.round(y)));
  if (mask[cy * width + cx]) return { x: cx + 0.5, y: cy + 0.5 };
  for (let r = 1; r < Math.max(width, height); r++) {
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
        const nx = cx + ox;
        const ny = cy + oy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        if (mask[ny * width + nx]) return { x: nx + 0.5, y: ny + 0.5 };
      }
    }
  }
  return { x: width / 2, y: height / 2 };
};

// ---------------------------------------------------------------------------
// Singleton dùng trong ứng dụng
// ---------------------------------------------------------------------------

export const territoryEngine = new TerritoryEngine({
  emit: (name, payload) => gameEvents.emitEvent(name, payload),
});
