import { useEffect, useMemo, useState } from "react";
import { ARENA_MATCH_DURATION_SEC, ARENA_PHASE_START_SEC } from "@vlg/shared";
import type { ArenaPhase, ArenaSnapshot, TeamSide } from "@vlg/shared";
import { buildMockArena } from "./buildMockArena";
import type { ArenaInjection } from "./buildMockArena";

/** Điểm bắt đầu hợp lý: đang ở giữa GIAO TRANH để thấy đủ mọi thành phần giao diện. */
const DEFAULT_START_SEC = 268;

export interface ArenaInjectionInput {
  side: TeamSide;
  tileIndex: number | null;
  power: number;
  viewerName: string;
  label: string;
}

export interface ArenaMockController {
  snapshot: ArenaSnapshot;
  elapsedSec: number;
  paused: boolean;
  soundOn: boolean;
  injections: ArenaInjection[];
  setElapsedSec: (value: number) => void;
  jumpToPhase: (phase: ArenaPhase) => void;
  togglePause: () => void;
  toggleSound: () => void;
  reset: () => void;
  inject: (input: ArenaInjectionInput) => void;
  clearInjections: () => void;
}

export const useArenaMock = (active: boolean, startAtSec: number = DEFAULT_START_SEC): ArenaMockController => {
  const initialSec = Math.max(0, Math.min(ARENA_MATCH_DURATION_SEC, Math.floor(startAtSec)));
  const [elapsedSec, setElapsedSec] = useState(initialSec);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [injections, setInjections] = useState<ArenaInjection[]>([]);
  const finished = elapsedSec >= ARENA_MATCH_DURATION_SEC;

  useEffect(() => {
    if (!active || paused || finished) return;
    const timer = window.setInterval(() => {
      setElapsedSec((value) => Math.min(ARENA_MATCH_DURATION_SEC, value + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, paused, finished]);

  const snapshot = useMemo(
    () => buildMockArena({ elapsedSec, paused, injections }),
    [elapsedSec, paused, injections],
  );

  const jumpToPhase = (phase: ArenaPhase) => {
    const start = ARENA_PHASE_START_SEC[phase];
    setElapsedSec(phase === "finished" ? ARENA_MATCH_DURATION_SEC : Math.min(ARENA_MATCH_DURATION_SEC, start + 2));
    setPaused(false);
  };

  return {
    snapshot,
    elapsedSec,
    paused,
    soundOn,
    injections,
    setElapsedSec,
    jumpToPhase,
    togglePause: () => setPaused((value) => !value),
    toggleSound: () => setSoundOn((value) => !value),
    reset: () => {
      setElapsedSec(initialSec);
      setPaused(false);
      setInjections([]);
    },
    inject: (input) =>
      setInjections((list) => [
        ...list,
        {
          ...input,
          id: `inj-${Date.now().toString(36)}-${list.length}`,
          atSec: Math.max(1, elapsedSec),
        },
      ]),
    clearInjections: () => setInjections([]),
  };
};
