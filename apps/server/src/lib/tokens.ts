import { timingSafeEqual } from "node:crypto";

/** So sánh chuỗi theo thời gian hằng định để tránh dò token. */
export const safeEqual = (a: string, b: string): boolean => {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
};
