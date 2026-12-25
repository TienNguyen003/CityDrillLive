import {
  DEFAULT_SPIN_BUFFS,
  DEFAULT_SPIN_GIFTS,
  DEFAULT_SPIN_SETTINGS,
  DEFAULT_SPIN_TOP_TYPES,
} from "@vlg/shared";
import type {
  SpinBuffDef,
  SpinConfigDocument,
  SpinGiftMapping,
  SpinSettings,
  SpinTopType,
} from "@vlg/shared";
import { one, parseJson, run, toJson } from "../../db/index.js";

const DOCUMENT_KEY = "document";

/**
 * Kho cấu hình Spin Clash trên SQLite dùng chung của nền tảng.
 * Toàn bộ tài liệu cấu hình được lưu dưới một khoá, đọc/ghi nguyên khối như
 * bản JSON store gốc nhưng nằm trong DB chung.
 */
export class SpinConfigStore {
  public readonly name = "sqlite";
  private cache: SpinConfigDocument | null = null;

  public ensureSeed(): void {
    if (this.readDocument() === null) {
      this.writeDocument({
        tops: structuredClone(DEFAULT_SPIN_TOP_TYPES),
        buffs: structuredClone(DEFAULT_SPIN_BUFFS),
        gifts: structuredClone(DEFAULT_SPIN_GIFTS),
        settings: structuredClone(DEFAULT_SPIN_SETTINGS),
      });
    }
  }

  private readDocument(): SpinConfigDocument | null {
    const row = one<{ value: string }>("SELECT value FROM spin_config WHERE key = ?", DOCUMENT_KEY);
    if (!row) return null;
    return parseJson<SpinConfigDocument | null>(row.value, null);
  }

  private writeDocument(document: SpinConfigDocument): void {
    run(
      `INSERT INTO spin_config (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      DOCUMENT_KEY,
      toJson(document),
      Date.now(),
    );
    this.cache = document;
  }

  private document(): SpinConfigDocument {
    if (this.cache) return this.cache;
    this.ensureSeed();
    this.cache = this.readDocument() ?? {
      tops: [],
      buffs: [],
      gifts: [],
      settings: structuredClone(DEFAULT_SPIN_SETTINGS),
    };
    return this.cache;
  }

  public load(): SpinConfigDocument {
    const doc = structuredClone(this.document());
    const settings = (doc.settings ?? {}) as Partial<SpinSettings>;
    for (const key of ["rounds", "arena", "tiktok"] as const) {
      settings[key] = { ...DEFAULT_SPIN_SETTINGS[key], ...(settings[key] ?? {}) } as never;
    }
    return {
      tops: doc.tops ?? [],
      buffs: doc.buffs ?? [],
      gifts: doc.gifts ?? [],
      settings: settings as SpinSettings,
    };
  }

  public saveSetting(key: string, value: unknown): void {
    const doc = structuredClone(this.document());
    (doc.settings as unknown as Record<string, unknown>)[key] = value;
    this.writeDocument(doc);
  }

  private upsert<T extends object>(section: "tops" | "buffs" | "gifts", idKey: string, item: T): void {
    const doc = structuredClone(this.document());
    const rows = doc[section] as unknown as Array<Record<string, unknown>>;
    const index = rows.findIndex((row) => row[idKey] === (item as Record<string, unknown>)[idKey]);
    if (index >= 0) rows[index] = item as unknown as Record<string, unknown>;
    else rows.push(item as unknown as Record<string, unknown>);
    this.writeDocument(doc);
  }

  private remove(section: "tops" | "buffs" | "gifts", idKey: string, value: string): void {
    const doc = structuredClone(this.document());
    (doc[section] as unknown as Array<Record<string, unknown>>) = (
      doc[section] as unknown as Array<Record<string, unknown>>
    ).filter((row) => row[idKey] !== value);
    this.writeDocument(doc);
  }

  public saveTop(item: SpinTopType): void {
    this.upsert("tops", "key", item);
  }

  public deleteTop(key: string): void {
    this.remove("tops", "key", key);
  }

  public saveBuff(item: SpinBuffDef): void {
    this.upsert("buffs", "key", item);
  }

  public deleteBuff(key: string): void {
    this.remove("buffs", "key", key);
  }

  public saveGift(item: SpinGiftMapping): void {
    this.upsert("gifts", "gift_key", item);
  }

  public deleteGift(giftKey: string): void {
    this.remove("gifts", "gift_key", giftKey);
  }

  public logEvent(event: Record<string, unknown>): void {
    run(
      `INSERT INTO spin_event_log (event_id, event_type, username, payload, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      String(event.event_id ?? "") || null,
      String(event.event_type ?? "chat").slice(0, 32),
      String(event.username ?? "").slice(0, 128),
      toJson(event),
      Date.now(),
    );
  }
}

export const spinStore = new SpinConfigStore();
