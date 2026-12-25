import type { NextFunction, Request, Response } from "express";
import { forbidden, unauthorized } from "./http.js";
import { getSessionUser, sessionIdFromCookieHeader } from "./sessions.js";
import type { AdminUser } from "./sessions.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: AdminUser;
  }
}

/** Yêu cầu phiên admin hợp lệ. */
export const requireAdmin = (req: Request, _res: Response, next: NextFunction): void => {
  const user = getSessionUser(sessionIdFromCookieHeader(req.headers.cookie));
  if (!user) return next(unauthorized());
  req.user = user;
  next();
};

/** Chống CSRF: cookie SameSite=Strict + header tuỳ biến bắt buộc cho request thay đổi dữ liệu. */
export const requireCsrf = (req: Request, _res: Response, next: NextFunction): void => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.path.startsWith("/auth/login")) return next();
  if (req.headers["x-vlg-csrf"] !== "1") {
    return next(forbidden("Thiếu header chống CSRF (x-vlg-csrf)."));
  }
  next();
};

export const requireRole =
  (...roles: string[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
