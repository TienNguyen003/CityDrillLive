import type { LivestreamAdapter, AdapterCallbacks } from "./types.js";

/**
 * BRIDGE ADAPTER - kết nối WebSocket tới một dịch vụ cầu nối sự kiện livestream
 * đã được cấp quyền (ví dụ connector chạy server-side do đơn vị vận hành triển khai).
 *
 * Ứng dụng này KHÔNG tự đăng nhập TikTok và không gửi thông tin đăng nhập của streamer.
 * Nếu chưa cấu hình LIVESTREAM_BRIDGE_URL, adapter báo lỗi rõ ràng thay vì giả kết nối.
 */
export class BridgeAdapter implements LivestreamAdapter {
  readonly provider = "bridge" as const;
  readonly label = "Cầu nối sự kiện (Bridge)";
  private callbacks: AdapterCallbacks;
  private ws: WebSocket | null = null;
  private stopped = false;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly url: string;
  private readonly secret: string;

  constructor(callbacks: AdapterCallbacks, url: string, secret: string) {
    this.callbacks = callbacks;
    this.url = url;
    this.secret = secret;
  }

  start(): void {
    if (!this.url) {
      this.callbacks.onStatus(
        "error",
        "Chưa cấu hình LIVESTREAM_BRIDGE_URL. Không thể kết nối cầu nối sự kiện.",
      );
      return;
    }
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.ws?.close();
    this.ws = null;
    this.callbacks.onStatus("disconnected", "Đã ngắt cầu nối sự kiện.");
  }

  private connect(): void {
    if (this.stopped) return;
    this.callbacks.onStatus("connecting", this.attempt > 0 ? `Thử lại lần ${this.attempt}...` : "Đang kết nối...");
    try {
      const url = new URL(this.url);
      if (this.secret) url.searchParams.set("token", this.secret);
      url.searchParams.set("client", "vietnam-live-games");
      this.ws = new WebSocket(url.toString());
    } catch {
      this.callbacks.onStatus("error", "LIVESTREAM_BRIDGE_URL không hợp lệ.");
      return;
    }

    this.ws.onopen = () => {
      this.attempt = 0;
      this.callbacks.onStatus("connected", "Đã kết nối cầu nối sự kiện.");
    };
    this.ws.onmessage = (message) => {
      try {
        const data = JSON.parse(String(message.data)) as unknown;
        this.callbacks.onEvent(data as never);
      } catch {
        this.callbacks.onError("Cầu nối gửi dữ liệu không phải JSON hợp lệ.");
      }
    };
    this.ws.onerror = () => {
      this.callbacks.onStatus("error", "Lỗi kết nối cầu nối sự kiện.");
    };
    this.ws.onclose = () => {
      this.ws = null;
      if (this.stopped) return;
      this.attempt++;
      const delay = Math.min(30_000, 1000 * Math.pow(1.7, Math.min(8, this.attempt)));
      this.callbacks.onStatus("connecting", `Mất kết nối - tự thử lại sau ${Math.round(delay / 1000)}s.`);
      this.retryTimer = setTimeout(() => this.connect(), delay);
    };
  }
}
