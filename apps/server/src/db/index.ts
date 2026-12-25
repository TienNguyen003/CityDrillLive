import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { config, ensureRuntimeDirs } from "../config.js";

let instance: DatabaseSync | null = null;

export const getDb = (): DatabaseSync => {
  if (instance) return instance;
  ensureRuntimeDirs();
  instance = new DatabaseSync(config.databasePath);
  instance.exec("PRAGMA journal_mode = WAL;");
  instance.exec("PRAGMA foreign_keys = ON;");
  instance.exec("PRAGMA busy_timeout = 5000;");
  return instance;
};

export type SqlValue = string | number | bigint | null | Uint8Array;

export const all = <T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): T[] => {
  const stmt = getDb().prepare(sql);
  return stmt.all(...params) as T[];
};

export const one = <T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): T | undefined => {
  const stmt = getDb().prepare(sql);
  return stmt.get(...params) as T | undefined;
};

export const run = (sql: string, ...params: SqlValue[]): { changes: number; lastInsertRowid: number } => {
  const stmt = getDb().prepare(sql);
  const res = stmt.run(...params);
  return { changes: Number(res.changes), lastInsertRowid: Number(res.lastInsertRowid) };
};

export const exec = (sql: string): void => {
  getDb().exec(sql);
};

/** Chạy đồng bộ trong một transaction - rollback nếu lỗi. */
export const transaction = <T>(fn: () => T): T => {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
};

export const parseJson = <T>(value: string | null | undefined, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

export const toJson = (value: unknown): string => JSON.stringify(value);

/** Dọn bớt dữ liệu cũ để DB không phình vô hạn. */
export const pruneOldData = (): void => {
  const now = Date.now();
  const day = 86_400_000;
  run("DELETE FROM sessions WHERE expires_at < ?", now);
  run("DELETE FROM viewer_events WHERE received_at < ?", now - 7 * day);
  run("DELETE FROM event_logs WHERE created_at < ?", now - 30 * day);
  run("DELETE FROM match_events WHERE created_at < ?", now - 90 * day);
};

export const closeDb = (): void => {
  if (instance) {
    instance.close();
    instance = null;
  }
};

export const databaseFile = (): string => config.databasePath;
export const databaseDir = (): string => path.dirname(config.databasePath);
export const databaseExists = (): boolean => fs.existsSync(config.databasePath);
