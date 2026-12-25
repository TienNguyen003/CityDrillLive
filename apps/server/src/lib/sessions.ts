import { randomBytes } from "node:crypto";
import type { Response } from "express";
import { config } from "../config.js";
import { one, run } from "../db/index.js";

export interface AdminUser {
  id: string;
  username: string;
  role: string;
  displayName: string | null;
}

interface SessionRow {
  id: string;
  user_id: string;
  expires_at: number;
  username: string;
  role: string;
  display_name: string | null;
}

export const createSession = (userId: string, userAgent?: string): { id: string; expiresAt: number } => {
  const id = randomBytes(32).toString("hex");
  const now = Date.now();
  const expiresAt = now + config.sessionTtlMs;
  run(
    "INSERT INTO sessions (id, user_id, expires_at, created_at, user_agent) VALUES (?, ?, ?, ?, ?)",
    id,
    userId,
    expiresAt,
    now,
    userAgent?.slice(0, 300) ?? null,
  );
  return { id, expiresAt };
};

export const getSessionUser = (sessionId: string | undefined): AdminUser | null => {
  if (!sessionId) return null;
  const row = one<SessionRow>(
    `SELECT s.id, s.user_id, s.expires_at, u.username, u.role, u.display_name
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ?`,
    sessionId,
  );
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    run("DELETE FROM sessions WHERE id = ?", sessionId);
    return null;
  }
  return { id: row.user_id, username: row.username, role: row.role, displayName: row.display_name };
};

export const destroySession = (sessionId: string): void => {
  run("DELETE FROM sessions WHERE id = ?", sessionId);
};

export const setSessionCookie = (res: Response, sessionId: string): void => {
  const maxAge = Math.floor(config.sessionTtlMs / 1000);
  const secure = config.isProduction ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${config.cookieName}=${sessionId}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAge}${secure}`,
  );
};

export const clearSessionCookie = (res: Response): void => {
  res.setHeader("Set-Cookie", `${config.cookieName}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0`);
};

export const parseCookies = (header: string | undefined): Record<string, string> => {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
};

export const sessionIdFromCookieHeader = (cookieHeader: string | undefined): string | undefined =>
  parseCookies(cookieHeader)[config.cookieName];
