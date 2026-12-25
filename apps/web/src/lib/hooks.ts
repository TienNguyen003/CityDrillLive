import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "./api";

export interface QueryState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
  setData: (data: T | null) => void;
}

/** Tải dữ liệu REST đơn giản, có loading/error/refetch. */
export const useApiQuery = <T,>(path: string | null): QueryState<T> => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(!!path);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    api
      .get<T>(path)
      .then((result) => {
        if (alive.current) setData(result);
      })
      .catch((error: unknown) => {
        if (alive.current) setError(errorMessage(error));
      })
      .finally(() => {
        if (alive.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, version]);

  const refetch = useCallback(() => setVersion((v) => v + 1), []);
  return { data, loading, error, refetch, setData };
};

/** Đồng hồ đếm theo nhịp cho hiệu ứng đếm ngược phía client (server vẫn là nguồn chân lý). */
export const useNow = (intervalMs = 1000): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
};

export const useDebounced = <T,>(value: T, delayMs = 250): T => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
};
