import { useEffect, useState } from "react";
import { TIKPLAY_EVENTS } from "@vlg/shared";
import type { LivestreamEvent, TikplayDashboard, TikplayGameId, TikplaySnapshot } from "@vlg/shared";
import { api } from "../../lib/api";
import { useSocketEvent } from "../../lib/socket";

/**
 * Trạng thái của MỘT game TIKPLAY: REST để có snapshot đầu tiên, sau đó
 * Socket.IO trên kênh riêng của game (tikplay:<game>:state).
 */
export const useTikPlayGame = (gameId: TikplayGameId) => {
  const [snapshot, setSnapshot] = useState<TikplaySnapshot | null>(null);

  useEffect(() => {
    let alive = true;
    setSnapshot(null);
    api
      .get<TikplaySnapshot>(`/${gameId}/state`)
      .then((data) => {
        if (alive) setSnapshot(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [gameId]);

  useSocketEvent<TikplaySnapshot>(TIKPLAY_EVENTS.state(gameId), setSnapshot);
  return snapshot;
};

/** Tổng quan 5 game cho hub và dashboard. */
export const useTikPlayDashboard = () => {
  const [dashboard, setDashboard] = useState<TikplayDashboard | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .get<TikplayDashboard>("/tikplay/dashboard")
      .then((data) => {
        if (alive) setDashboard(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useSocketEvent<TikplayDashboard>(TIKPLAY_EVENTS.dashboard, setDashboard);
  return dashboard;
};

/** Dòng sự kiện livestream thô (comment/quà...) cho admin. */
export const useLiveEvents = (enabled = true) => {
  const [liveEvents, setLiveEvents] = useState<LivestreamEvent[]>([]);
  useSocketEvent<{ event: LivestreamEvent }>("live:event", (payload) => {
    if (!enabled || !payload?.event) return;
    setLiveEvents((previous) => [payload.event, ...previous].slice(0, 80));
  });
  return liveEvents;
};
