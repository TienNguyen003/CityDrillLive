/** Giới hạn tần suất tối giản trong bộ nhớ (theo khoá, ví dụ IP). */
export interface RateLimiter {
  check: (key: string) => { allowed: boolean; retryAfterSec: number };
}

export const createRateLimiter = (max: number, windowMs: number): RateLimiter => {
  const buckets = new Map<string, number[]>();
  return {
    check(key: string) {
      const now = Date.now();
      const list = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
      if (list.length >= max) {
        const oldest = list[0] ?? now;
        buckets.set(key, list);
        return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - oldest)) / 1000) };
      }
      list.push(now);
      buckets.set(key, list);
      if (buckets.size > 5000) {
        // dọn rác
        for (const [k, v] of buckets) if (v.every((t) => now - t > windowMs)) buckets.delete(k);
      }
      return { allowed: true, retryAfterSec: 0 };
    },
  };
};
