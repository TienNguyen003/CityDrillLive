import type { LivestreamAdapter, AdapterCallbacks } from "./types.js";

/**
 * DEMO MODE - không kết nối tới nền tảng livestream nào.
 * Sự kiện mô phỏng đi qua đúng pipeline xử lý như sự kiện thật.
 */
export class DemoAdapter implements LivestreamAdapter {
  readonly provider = "demo" as const;
  readonly label = "Chế độ mô phỏng (Demo)";
  private callbacks: AdapterCallbacks;

  constructor(callbacks: AdapterCallbacks) {
    this.callbacks = callbacks;
  }

  start(): void {
    this.callbacks.onStatus("demo", "Không kết nối nền tảng thật - sự kiện do bạn mô phỏng.");
  }

  stop(): void {
    this.callbacks.onStatus("disconnected", "Đã dừng chế độ demo.");
  }
}
