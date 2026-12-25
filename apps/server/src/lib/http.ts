import type { NextFunction, Request, RequestHandler, Response } from "express";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export const gameAction = <T>(fn: () => T): T => {
  try {
    return fn();
  } catch (error) {
    throw new ApiError(400, error instanceof Error ? error.message : "Thao tác thất bại.");
  }
};

export const badRequest = (message: string): ApiError => new ApiError(400, message);
export const unauthorized = (message = "Cần đăng nhập quản trị."): ApiError => new ApiError(401, message);
export const forbidden = (message = "Bạn không có quyền thực hiện thao tác này."): ApiError => new ApiError(403, message);
export const notFound = (message = "Không tìm thấy dữ liệu."): ApiError => new ApiError(404, message);
