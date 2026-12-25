import { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY_TERRITORY_SNAPSHOT, SOCKET_EVENTS } from "@vlg/shared";
import type { TerritoryFrame, TerritoryInit, TerritorySnapshot } from "@vlg/shared";
import { api } from "../../lib/api";
import { useSocketEvent } from "../../lib/socket";

type FrameListener = (frame: TerritoryFrame) => void;

/**
 * Trạng thái Territory War: snapshot chính thức (HUD) + luồng khung hình
 * (canvas). Khung hình không đi qua React state để giữ 60fps.
 */
export const useTerritory = (token?: string) => {
  const [snapshot, setSnapshot] = useState<TerritorySnapshot>(EMPTY_TERRITORY_SNAPSHOT);
  const [init, setInit] = useState<TerritoryInit | null>(null);
  const listeners = useRef<Set<FrameListener>>(new Set());

  useEffect(() => {
    let alive = true;
    api
      .get<TerritorySnapshot>("/territory/state")
      .then((data) => {
        if (alive) setSnapshot(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useSocketEvent<TerritorySnapshot>(SOCKET_EVENTS.territoryState, setSnapshot, token);
  useSocketEvent<TerritoryInit>(SOCKET_EVENTS.territoryInit, setInit, token);
  useSocketEvent<TerritoryFrame>(
    SOCKET_EVENTS.territoryFrame,
    (frame) => {
      for (const listener of listeners.current) listener(frame);
    },
    token,
  );

  const subscribe = useCallback((listener: FrameListener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  return { snapshot, init, subscribe, setSnapshot };
};
