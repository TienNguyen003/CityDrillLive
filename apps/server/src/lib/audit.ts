import { randomId } from "@vlg/shared";
import { run } from "../db/index.js";

export type LogLevel = "debug" | "info" | "warn" | "error";

export const logEvent = (
  category: string,
  message: string,
  options: { level?: LogLevel; payload?: unknown } = {},
): void => {
  const level = options.level ?? "info";
  try {
    run(
      "INSERT INTO event_logs (id, category, level, message, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      randomId("log"),
      category,
      level,
      message.slice(0, 500),
      options.payload === undefined ? null : JSON.stringify(options.payload),
      Date.now(),
    );
  } catch (error) {
    console.error("Không ghi được event log", error);
  }
  if (level === "error") console.error(`[${category}] ${message}`, options.payload ?? "");
  else if (level === "warn") console.warn(`[${category}] ${message}`, options.payload ?? "");
};

export const audit = (userId: string | null, action: string, details?: unknown): void => {
  run(
    "INSERT INTO audit_logs (id, user_id, action, details, created_at) VALUES (?, ?, ?, ?, ?)",
    randomId("audit"),
    userId,
    action,
    details === undefined ? null : JSON.stringify(details),
    Date.now(),
  );
};

export const logger = {
  info: (message: string, payload?: unknown) => console.log(`[vlg] ${message}`, payload ?? ""),
  warn: (message: string, payload?: unknown) => console.warn(`[vlg] ${message}`, payload ?? ""),
  error: (message: string, payload?: unknown) => console.error(`[vlg] ${message}`, payload ?? ""),
};
