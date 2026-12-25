import { useEffect, useState } from "react";
import { EMPTY_ARENA_SNAPSHOT, SOCKET_EVENTS } from "@vlg/shared";
import type { ArenaSnapshot } from "@vlg/shared";
import { api } from "../../lib/api";
import { useSocketEvent } from "../../lib/socket";

/** Trạng thái Arena thật từ máy chủ (nguồn chân lý) + cập nhật qua Socket.IO. */
export const useArenaState = (token?: string) => {
  const [snapshot, setSnapshot] = useState<ArenaSnapshot>(EMPTY_ARENA_SNAPSHOT);

  useEffect(() => {
    let alive = true;
    api
      .get<ArenaSnapshot>("/arena/state")
      .then((data) => {
        if (alive) setSnapshot(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useSocketEvent<ArenaSnapshot>(SOCKET_EVENTS.arenaState, setSnapshot, token);

  return { snapshot, setSnapshot };
};
