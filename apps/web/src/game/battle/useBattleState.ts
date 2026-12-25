import { useEffect, useState } from "react";
import { EMPTY_BATTLE_SNAPSHOT, SOCKET_EVENTS } from "@vlg/shared";
import type { BattleSnapshot } from "@vlg/shared";
import { api } from "../../lib/api";
import { useSocketEvent } from "../../lib/socket";

export const useBattleState = (token?: string): BattleSnapshot => {
  const [snapshot, setSnapshot] = useState<BattleSnapshot>(EMPTY_BATTLE_SNAPSHOT);

  useEffect(() => {
    let alive = true;
    api
      .get<BattleSnapshot>("/battle/state")
      .then((data) => {
        if (alive) setSnapshot(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useSocketEvent<BattleSnapshot>(SOCKET_EVENTS.battleState, setSnapshot, token);
  useSocketEvent<BattleSnapshot["spotlight"]>(SOCKET_EVENTS.battleSpotlight, (spotlight) => {
    setSnapshot((prev) => (prev ? { ...prev, spotlight } : prev));
  }, token);

  return snapshot;
};
