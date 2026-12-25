import { useEffect, useState } from "react";

export const formatCountdown = (ms: number): string => {
  if (!Number.isFinite(ms) || ms <= 0) return "Đang mở";
  const diff = new Date(Math.floor(ms) - Date.now());
  const total = Math.max(0, diff.getTime());
  const days = Math.floor(total / 86400000);
  const hours = Math.floor((total % 86400000) / 3600000);
  const minutes = Math.floor((total % 3600000) / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return days > 0 ? `${days} ngày ${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

/** Đếm ngược thời gian tới unlock_at; chỉ hiển thị khi có mốc hợp lệ. */
export const Countdown = ({ target, className = "" }: { target: number | null | undefined; className?: string }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target || target <= Date.now()) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [target]);
  if (!target || target <= now) return null;
  return <span className={`tabular-nums ${className}`}>{formatCountdown(target)}</span>;
};
