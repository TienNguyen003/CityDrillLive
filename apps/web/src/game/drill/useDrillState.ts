import { useEffect, useState } from "react";
import { SOCKET_EVENTS } from "@vlg/shared";
import type { DrillSnapshot } from "@vlg/shared";
import { api } from "../../lib/api";
import { useSocketEvent } from "../../lib/socket";

const createEmpty = (): DrillSnapshot => ({
  sessionId: "",
  status: "idle",
  machine: {
    depth: 0,
    maxDepthReached: 0,
    fuel: 100,
    maxFuel: 100,
    durability: 120,
    maxDurability: 120,
    drillPower: 1.6,
    storage: 0,
    maxStorage: 60,
    health: 100,
    maxHealth: 100,
  },
  money: 0,
  resources: {},
  cargo: {},
  upgrades: { drill: 0, fuel: 0, storage: 0, durability: 0, health: 0, cargo: 0 },
  layerIndex: 0,
  layerName: "Lớp đất mặt",
  palette: ["#3b2a1e", "#2a1d14", "#1a120c"],
  discovered: [],
  cooldowns: {},
  effects: [],
  log: [],
  actionsEnabled: {},
  boss: null,
  startedAt: null,
  tick: 0,
  serverTime: Date.now(),
});

export const useDrillState = (token?: string): DrillSnapshot => {
  const [snapshot, setSnapshot] = useState<DrillSnapshot>(createEmpty);

  useEffect(() => {
    let alive = true;
    api
      .get<DrillSnapshot>("/drill/state")
      .then((data) => {
        if (alive) setSnapshot(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useSocketEvent<DrillSnapshot>(SOCKET_EVENTS.drillState, setSnapshot, token);
  return snapshot;
};
