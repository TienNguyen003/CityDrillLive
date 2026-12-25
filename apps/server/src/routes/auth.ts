import { Router } from "express";
import { z } from "zod";
import { one, run } from "../db/index.js";
import { hashPassword, validatePasswordStrength, verifyPassword } from "../lib/password.js";
import {
  clearSessionCookie,
  createSession,
  destroySession,
  getSessionUser,
  sessionIdFromCookieHeader,
  setSessionCookie,
} from "../lib/sessions.js";
import { requireAdmin } from "../lib/auth.js";
import { asyncHandler, badRequest, unauthorized } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { createRateLimiter } from "../lib/rateLimit.js";

const router = Router();
const loginLimiter = createRateLimiter(10, 5 * 60_000);

const loginSchema = z.object({
  username: z.string().min(1).max(60),
  password: z.string().min(1).max(200),
});

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  role: string;
  display_name: string | null;
}

const publicUser = (u: UserRow) => ({
  id: u.id,
  username: u.username,
  role: u.role,
  displayName: u.display_name,
});

router.post(
  "/login",
  asyncHandler((req, res) => {
    const ip = req.ip ?? "unknown";
    const limit = loginLimiter.check(ip);
    if (!limit.allowed) {
      throw badRequest(`Quá nhiều lần đăng nhập. Thử lại sau ${limit.retryAfterSec}s.`);
    }
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Tên đăng nhập hoặc mật khẩu không hợp lệ.");
    const user = one<UserRow>("SELECT * FROM users WHERE username = ?", parsed.data.username);
    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      throw unauthorized("Sai tên đăng nhập hoặc mật khẩu.");
    }
    const session = createSession(user.id, req.headers["user-agent"]);
    setSessionCookie(res, session.id);
    run("UPDATE users SET last_login_at = ? WHERE id = ?", Date.now(), user.id);
    audit(user.id, "auth.login", { ip });
    res.json({ user: publicUser(user) });
  }),
);

router.post(
  "/logout",
  asyncHandler((req, res) => {
    const sessionId = sessionIdFromCookieHeader(req.headers.cookie);
    if (sessionId) destroySession(sessionId);
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

router.get(
  "/me",
  asyncHandler((req, res) => {
    const user = getSessionUser(sessionIdFromCookieHeader(req.headers.cookie));
    if (!user) {
      res.json({ user: null });
      return;
    }
    res.json({ user });
  }),
);

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
});

router.post(
  "/password",
  requireAdmin,
  asyncHandler((req, res) => {
    const parsed = passwordSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Dữ liệu mật khẩu không hợp lệ.");
    const user = one<UserRow>("SELECT * FROM users WHERE id = ?", req.user!.id);
    if (!user) throw unauthorized();
    if (!verifyPassword(parsed.data.currentPassword, user.password_hash)) {
      throw badRequest("Mật khẩu hiện tại không đúng.");
    }
    const weak = validatePasswordStrength(parsed.data.newPassword);
    if (weak) throw badRequest(weak);
    run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(parsed.data.newPassword), user.id);
    audit(user.id, "auth.password_changed");
    res.json({ ok: true });
  }),
);

export const authRouter = router;
