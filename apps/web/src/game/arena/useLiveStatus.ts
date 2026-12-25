import { useState } from "react";
import { SOCKET_EVENTS } from "@vlg/shared";
import type { ArenaSnapshot, LivestreamConnectionState } from "@vlg/shared";
import { useSocketEvent } from "../../lib/socket";

/** Trạng thái kết nối livestream (LIVE / DEMO / mất kết nối) để hiện ở góc phải. */
export const useLiveStatus = (token?: string): LivestreamConnectionState | null => {
  const [state, setState] = useState<LivestreamConnectionState | null>(null);
  useSocketEvent<LivestreamConnectionState>(SOCKET_EVENTS.liveState, setState, token);
  return state;
};

export const toArenaConnection = (
  state: LivestreamConnectionState | null,
): ArenaSnapshot["connection"] | undefined => {
  if (!state) return undefined;
  if (state.status === "connected") return "live";
  if (state.status === "demo") return "demo";
  return "reconnecting";
};
