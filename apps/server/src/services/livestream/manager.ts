import { z } from "zod";
import {
  randomId,
  SOCKET_EVENTS,
} from "@vlg/shared";
import type {
  GiftMapping,
  LivestreamConnectionState,
  LivestreamEvent,
  LivestreamEventType,
  LivestreamProvider,
} from "@vlg/shared";
import { PROVINCES } from "@vlg/province-data";
import { config } from "../../config.js";
import { one, run, toJson } from "../../db/index.js";
import { gameEvents } from "../../lib/events.js";
import { logEvent } from "../../lib/audit.js";
import { getSetting, setSetting, SETTING_KEYS } from "../settings.js";
import { battleEngine } from "../battleEngine.js";
import type { IngestResult } from "../battleEngine.js";
import { drillEngine } from "../drillEngine.js";
import { territoryEngine } from "../territoryEngine.js";
import type { TerritoryMockResult } from "../territoryEngine.js";
import { arenaEngine } from "../arenaEngine.js";
import type { ArenaIngestResult } from "../arenaEngine.js";
import { hubManager } from "../hub/manager.js";
import { spinManager } from "../spin/manager.js";
import { tikplayManager } from "../tikplay/manager.js";
import { DemoAdapter } from "./demo.js";
import { BridgeAdapter } from "./bridge.js";
import type { LivestreamAdapter } from "./types.js";

// ---------------------------------------------------------------------------
// Lược đồ đầu vào
// ---------------------------------------------------------------------------

const eventTypeSchema = z.enum(["comment", "like", "gift", "follow", "share"]);

export const incomingEventSchema = z.object({
  id: z.string().min(1).max(160),
  type: eventTypeSchema,
  viewerId: z.string().min(1).max(120),
  viewerName: z.string().min(1).max(120),
  comment: z.string().max(500).optional(),
  giftId: z.string().max(120).optional(),
  giftName: z.string().max(120).optional(),
  giftCount: z.number().int().min(1).max(100_000).optional(),
  diamondCount: z.number().int().min(0).max(10_000_000).optional(),
  likeCount: z.number().int().min(1).max(100_000).optional(),
  ts: z.number().optional(),
  provider: z.string().max(40).optional(),
  avatar: z.string().max(500).nullish(),
});

export const simulateSchema = z.object({
  type: eventTypeSchema,
  viewerName: z.string().min(1).max(60).optional(),
  viewerId: z.string().max(80).optional(),
  comment: z.string().max(400).optional(),
  giftId: z.string().max(80).optional(),
  giftCount: z.number().int().min(1).max(999).optional(),
  diamondCount: z.number().int().min(0).max(1_000_000).optional(),
  likeCount: z.number().int().min(1).max(999).optional(),
});

export type SimulateInput = z.infer<typeof simulateSchema>;

export interface IngestOutcome {
  accepted: boolean;
  reason?: string;
  battle?: IngestResult;
  drill?: { ok: boolean; message: string } | null;
  territory?: TerritoryMockResult | null;
  arena?: ArenaIngestResult | null;
}

export interface SimulateResult {
  ok: boolean;
  event?: LivestreamEvent;
  error?: string;
  battle?: IngestResult;
  drill?: { ok: boolean; message: string } | null;
  territory?: TerritoryMockResult | null;
  arena?: ArenaIngestResult | null;
}

// ---------------------------------------------------------------------------
// Manager
// ---------------------------------------------------------------------------

const MAX_SEEN = 4000;
const RATE_PER_SECOND = 200;

interface GiftRow {
  id: string;
  provider: string;
  gift_id: string;
  name: string;
  image: string | null;
  points: number;
  target: string;
  action_type: string;
  drill_action_id: string | null;
  enabled: number;
}

export class LivestreamManager {
  private adapter: LivestreamAdapter | null = null;
  private mode: LivestreamProvider = "demo";
  private seen = new Set<string>();
  private seenOrder: string[] = [];
  private tokens = RATE_PER_SECOND;
  private lastRefill = Date.now();
  private autoTimer: ReturnType<typeof setInterval> | null = null;
  private autoEnabled = false;
  private autoIntervalSec = 6;
  private demoViewerIds: string[] = [];
  private state: LivestreamConnectionState = {
    provider: "demo",
    status: "disconnected",
    label: "Chưa kết nối",
    detail: "Chọn chế độ demo hoặc cầu nối sự kiện.",
    lastEventAt: null,
    eventsReceived: 0,
    duplicatesDropped: 0,
    rateLimited: 0,
    reconnects: 0,
    startedAt: null,
  };

  constructor() {
    for (let i = 0; i < 10; i++) this.demoViewerIds.push(`demo-viewer-${i + 1}`);
  }

  getState(): LivestreamConnectionState {
    return { ...this.state };
  }

  getMode(): LivestreamProvider {
    return this.mode;
  }

  isAutoDemo(): boolean {
    return this.autoEnabled;
  }

  connect(mode: LivestreamProvider = "demo"): LivestreamConnectionState {
    this.disconnect(true);
    this.mode = mode;
    const callbacks = {
      onEvent: (raw: unknown) => this.handleRaw(raw),
      onStatus: (status: LivestreamConnectionState["status"], detail?: string) => {
        this.patchState({ status, detail, startedAt: Date.now() });
        if (status === "connecting" && this.state.lastEventAt) {
          this.patchState({ reconnects: this.state.reconnects + 1 });
        }
      },
      onError: (message: string) => {
        logEvent("livestream", message, { level: "warn" });
      },
    };
    if (mode === "bridge" || mode === "tiktok") {
      this.mode = "bridge";
      this.adapter = new BridgeAdapter(callbacks, config.bridgeUrl, config.bridgeSecret);
    } else {
      this.mode = "demo";
      this.adapter = new DemoAdapter(callbacks);
    }
    this.patchState({ provider: this.mode, detail: "Đang khởi động..." });
    this.adapter.start();
    logEvent("livestream", `Bắt đầu kết nối ở chế độ ${this.mode}.`);
    return this.getState();
  }

  disconnect(silent = false): LivestreamConnectionState {
    this.adapter?.stop();
    this.adapter = null;
    if (!silent) this.patchState({ status: "disconnected", detail: "Đã ngắt kết nối." });
    return this.getState();
  }

  /** Xử lý dữ liệu thô từ bridge (có thể bọc trong { event }). */
  private handleRaw(raw: unknown): void {
    const candidate =
      raw && typeof raw === "object" && "event" in (raw as Record<string, unknown>)
        ? (raw as Record<string, unknown>).event
        : raw;
    const parsed = incomingEventSchema.safeParse(candidate);
    if (!parsed.success) {
      this.patchState({ detail: "Bỏ qua sự kiện không hợp lệ từ cầu nối." });
      return;
    }
    const d = parsed.data;
    this.ingest({
      id: d.id,
      provider: "bridge",
      type: d.type,
      viewerId: d.viewerId,
      viewerName: d.viewerName,
      comment: d.comment,
      giftId: d.giftId,
      giftName: d.giftName,
      giftCount: d.giftCount,
      diamondCount: d.diamondCount,
      likeCount: d.likeCount,
      ts: d.ts ?? Date.now(),
      avatar: d.avatar ?? undefined,
    });
  }

  /** Tạo sự kiện mô phỏng - đi qua đúng pipeline như sự kiện thật. */
  simulate(input: SimulateInput): SimulateResult {
    if (this.state.status === "disconnected") {
      return { ok: false, error: "Chưa kết nối. Hãy bật chế độ demo hoặc cầu nối trước." };
    }
    const viewerId = input.viewerId || `sim-${randomId("v")}`;
    const viewerName = input.viewerName || "Khán giả mô phỏng";
    const event: LivestreamEvent = {
      id: `sim_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      provider: this.mode,
      type: input.type,
      viewerId,
      viewerName,
      comment: input.comment,
      giftId: input.giftId,
      giftCount: input.giftCount ?? (input.type === "gift" ? 1 : undefined),
      diamondCount: input.diamondCount,
      likeCount: input.likeCount ?? (input.type === "like" ? 10 : undefined),
      ts: Date.now(),
    };
    if (input.type === "gift" && !input.giftId) {
      return { ok: false, error: "Cần chọn quà tặng để mô phỏng." };
    }
    const result = this.ingest(event);
    return { ok: true, event, battle: result.battle, drill: result.drill, territory: result.territory, arena: result.arena };
  }

  /** Pipeline trung tâm: dedupe -> rate limit -> lưu -> định tuyến engine. */
  ingest(event: LivestreamEvent): IngestOutcome {
    const now = Date.now();
    // Token bucket toàn cục
    this.tokens = Math.min(RATE_PER_SECOND, this.tokens + ((now - this.lastRefill) / 1000) * RATE_PER_SECOND);
    this.lastRefill = now;
    if (this.tokens < 1) {
      this.patchState({ rateLimited: this.state.rateLimited + 1 });
      return { accepted: false, reason: "rate-limited" };
    }
    this.tokens -= 1;

    // Chống trùng lặp: bộ nhớ nóng + khoá chính DB
    if (this.seen.has(event.id)) {
      this.patchState({ duplicatesDropped: this.state.duplicatesDropped + 1 });
      return { accepted: false, reason: "duplicate" };
    }
    this.seen.add(event.id);
    this.seenOrder.push(event.id);
    if (this.seenOrder.length > MAX_SEEN) {
      const old = this.seenOrder.shift();
      if (old) this.seen.delete(old);
    }
    // Tra mapping trước khi lưu để tên quà hiển thị đúng trong feed/nhật ký.
    const giftMapping = event.giftId ? this.giftMappingFor(event.giftId, event.provider) : undefined;
    if (giftMapping && !event.giftName) event.giftName = giftMapping.giftName;

    const inserted = run(
      `INSERT OR IGNORE INTO viewer_events (id, provider, type, viewer_id, viewer_name, gift_id, payload, processed, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      event.id, event.provider, event.type, event.viewerId, event.viewerName, event.giftId ?? null,
      toJson(event), now,
    );
    if (inserted.changes === 0) {
      this.patchState({ duplicatesDropped: this.state.duplicatesDropped + 1 });
      return { accepted: false, reason: "duplicate" };
    }

    this.patchState({ eventsReceived: this.state.eventsReceived + 1, lastEventAt: now });

    if (giftMapping) {
      run("UPDATE gifts SET hit_count = hit_count + 1 WHERE id = ?", giftMapping.id);
    }

    // Vietnam Battle - kết quả được trả về để UI hiển thị lý do nếu bị bỏ qua.
    const battle = battleEngine.ingest(event, giftMapping ?? undefined);

    // Deep Drill - quà tặng cấu hình cho hành động khoan
    let drill: { ok: boolean; message: string } | null = null;
    if (giftMapping && giftMapping.drillActionId && giftMapping.actionType.startsWith("drill_")) {
      drill = drillEngine.triggerAction(giftMapping.drillActionId, "viewer");
    }

    // Territory War - dùng chung viewer/đội và bảng quà.
    const territory = territoryEngine.ingestLive(event, giftMapping ?? null);

    // Vietnam Battle Arena - 5 ô di sản, kéo co và chiếm ô.
    const arena = arenaEngine.ingest(event, giftMapping ?? undefined);

    // Game Hub - Zombie Survival & Viewer Battle dùng chung sự kiện đã chuẩn hoá.
    hubManager.ingest({
      id: event.id,
      type: event.type,
      userId: event.viewerId,
      username: event.viewerName,
      nickname: event.viewerName,
      avatarUrl: event.avatar,
      comment: event.comment,
      likeCount: event.likeCount,
      giftId: event.giftId,
      giftName: event.giftName,
      giftCount: event.giftCount,
      diamondValue: event.diamondCount,
      repeatEnd: true,
      timestamp: event.ts,
    });

    // Spin Clash - quà/follow/like/share tiếp tục chảy vào đấu trường con quay.
    spinManager.ingest(event);

    // TIKPLAY ARCADE - 5 game dùng chung pipeline và bảng mapping riêng từng game.
    tikplayManager.ingest(event);

    run("UPDATE viewer_events SET processed = 1 WHERE id = ?", event.id);
    gameEvents.emitEvent(SOCKET_EVENTS.liveEvent, { event, giftMapping: giftMapping ?? null });
    gameEvents.emitEvent(SOCKET_EVENTS.liveState, this.getState());
    return { accepted: true, battle, drill, territory, arena };
  }

  private giftMappingFor(giftId: string, provider: LivestreamProvider): GiftMapping | null {
    const row = one<GiftRow>(
      `SELECT * FROM gifts WHERE gift_id = ? AND enabled = 1
       ORDER BY CASE WHEN provider = ? THEN 0 ELSE 1 END, updated_at DESC LIMIT 1`,
      giftId,
      provider,
    );
    if (!row) return null;
    return {
      id: row.id,
      provider: row.provider,
      giftId: row.gift_id,
      giftName: row.name,
      image: row.image,
      points: row.points,
      target: row.target as GiftMapping["target"],
      actionType: row.action_type as GiftMapping["actionType"],
      drillActionId: row.drill_action_id,
      enabled: row.enabled === 1,
    };
  }

  // ---- Demo tự động ----

  setAutoDemo(enabled: boolean, intervalSec?: number): { enabled: boolean; intervalSec: number } {
    if (!enabled) {
      if (this.autoTimer) clearInterval(this.autoTimer);
      this.autoTimer = null;
      this.autoEnabled = false;
      setSetting(SETTING_KEYS.autoDemo, false);
      return { enabled: false, intervalSec: this.autoIntervalSec };
    }
    if (this.state.status === "disconnected") this.connect("demo");
    this.autoIntervalSec = Math.max(2, Math.min(60, intervalSec ?? this.autoIntervalSec));
    this.autoEnabled = true;
    setSetting(SETTING_KEYS.autoDemo, true);
    setSetting(SETTING_KEYS.autoDemoIntervalSec, this.autoIntervalSec);
    if (this.autoTimer) clearInterval(this.autoTimer);
    this.autoTimer = setInterval(() => this.generateDemoEvent(), this.autoIntervalSec * 1000);
    if (typeof this.autoTimer === "object" && "unref" in this.autoTimer) this.autoTimer.unref();
    return { enabled: true, intervalSec: this.autoIntervalSec };
  }

  restoreAutoDemo(): void {
    if (getSetting<boolean>(SETTING_KEYS.autoDemo, false)) {
      this.setAutoDemo(true, getSetting<number>(SETTING_KEYS.autoDemoIntervalSec, 6));
    }
  }

  /**
   * Kết nối mặc định khi khởi động: LIVESTREAM_MODE=bridge thì nối thẳng vào
   * connector thật (tự thử lại nếu connector chưa chạy), ngược lại khôi phục demo.
   */
  restoreDefaultConnection(): void {
    if (config.livestreamMode === "bridge" && config.bridgeUrl) {
      this.connect("bridge");
      return;
    }
    this.restoreAutoDemo();
  }

  private generateDemoEvent(): void {
    if (this.state.status === "disconnected") return;
    const viewerId = this.demoViewerIds[Math.floor(Math.random() * this.demoViewerIds.length)]!;
    const viewerName = DEMO_NAMES[viewerId] ?? `Khán giả ${viewerId.slice(-2)}`;
    const roll = Math.random();
    if (roll < 0.45) {
      const province = PROVINCES[Math.floor(Math.random() * PROVINCES.length)]!;
      const keyword = province.aliases[0] ?? province.name;
      this.simulate({ type: "comment", viewerId, viewerName, comment: `${keyword} cố lên!` });
    } else if (roll < 0.7) {
      this.simulate({ type: "like", viewerId, viewerName, likeCount: 3 + Math.floor(Math.random() * 18) });
    } else if (roll < 0.9) {
      const gift = one<{ gift_id: string }>("SELECT gift_id FROM gifts WHERE enabled = 1 ORDER BY RANDOM() LIMIT 1");
      if (gift) this.simulate({ type: "gift", viewerId, viewerName, giftId: gift.gift_id, giftCount: 1 + Math.floor(Math.random() * 3) });
    } else if (roll < 0.97) {
      this.simulate({ type: "follow", viewerId, viewerName });
    } else {
      this.simulate({ type: "share", viewerId, viewerName });
    }
  }

  private patchState(partial: Partial<LivestreamConnectionState>): void {
    this.state = { ...this.state, ...partial };
    hubManager.updateSource({
      connected: this.state.status !== "disconnected",
      testMode: this.mode === "demo",
      liveUsername: this.mode === "demo" ? "DEMO" : this.mode === "bridge" ? "BRIDGE" : "",
    });
    gameEvents.emitEvent(SOCKET_EVENTS.liveState, this.getState());
  }
}

const DEMO_NAMES: Record<string, string> = {
  "demo-viewer-1": "Gió Miền Trung",
  "demo-viewer-2": "Cà Phê Sữa Đá",
  "demo-viewer-3": "Hoa Sen Hồng",
  "demo-viewer-4": "Sóng Biển Xanh",
  "demo-viewer-5": "Lúa Vàng",
  "demo-viewer-6": "Mây Lang Thang",
  "demo-viewer-7": "Rồng Đỏ",
  "demo-viewer-8": "Đèn Lồng",
  "demo-viewer-9": "Đá Quý",
  "demo-viewer-10": "Bình Minh",
};

export const livestreamManager = new LivestreamManager();

export type { LivestreamEventType };
