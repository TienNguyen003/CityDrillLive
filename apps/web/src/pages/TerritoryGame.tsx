import { useEffect, useRef, useState } from "react";
import { Expand } from "lucide-react";
import type { TerritoryCatalog } from "@vlg/shared";
import { GameTopBar } from "../components/layout/GameTopBar";
import { ErrorBlock, LoadingBlock, StatusDot } from "../components/ui/Misc";
import { StageScaler } from "../game/StageScaler";
import { AdminAuthProvider, useAdminAuth } from "../lib/adminAuth";
import { useApiQuery } from "../lib/hooks";
import { useTerritory } from "../game/territory/useTerritory";
import { TerritoryStage } from "../game/territory/TerritoryStage";
import { TerritorySetup } from "../game/territory/TerritorySetup";
import { TerritoryControls } from "../game/territory/TerritoryControls";
import { TerritoryLeaderboard } from "../game/territory/TerritoryLeaderboard";
import { territoryAudio } from "../game/territory/territoryAudio";

export const TerritoryGamePage = () => (
  <AdminAuthProvider>
    <TerritoryGameInner />
  </AdminAuthProvider>
);

const TerritoryGameInner = () => {
  const { snapshot, init, subscribe, setSnapshot } = useTerritory();
  const catalog = useApiQuery<TerritoryCatalog>("/territory/catalog");
  const { user } = useAdminAuth();
  const frameRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => {
    try {
      return localStorage.getItem("territory.sound") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    territoryAudio.setEnabled(soundOn);
    try {
      localStorage.setItem("territory.sound", soundOn ? "1" : "0");
    } catch {
      /* trình duyệt chặn localStorage - bỏ qua */
    }
  }, [soundOn]);

  // Tiếng đếm ngược mỗi giây khi một đội đang giữ ngưỡng thắng.
  const lastCountdown = useRef<number | null>(null);
  useEffect(() => {
    if (!snapshot.holdTeamId || snapshot.status !== "running") {
      lastCountdown.current = null;
      return;
    }
    const second = Math.ceil(snapshot.holdRemainingMs / 1000);
    if (second !== lastCountdown.current) {
      lastCountdown.current = second;
      if (second > 0) territoryAudio.play("countdown", second);
    }
  }, [snapshot.holdTeamId, snapshot.holdRemainingMs, snapshot.status]);

  // Âm thanh chiến thắng một lần mỗi ván.
  const lastWinRound = useRef(0);
  useEffect(() => {
    if (snapshot.status === "finished" && snapshot.winnerTeamId && snapshot.roundNo !== lastWinRound.current) {
      lastWinRound.current = snapshot.roundNo;
      territoryAudio.play("win");
    }
  }, [snapshot.status, snapshot.winnerTeamId, snapshot.roundNo]);

  // Tiếng nổ/sét/tăng tốc/xoá + tiếng thả bóng từ luồng frame.
  const lastBallId = useRef(0);
  useEffect(() => {
    lastBallId.current = 0;
    lastWinRound.current = 0;
  }, [snapshot.matchId]);
  useEffect(
    () =>
      subscribe((frame) => {
        for (const fx of frame.fx) {
          if (fx.kind === "bomb") territoryAudio.play("bomb");
          else if (fx.kind === "lightning") territoryAudio.play("lightning");
          else if (fx.kind === "boost") territoryAudio.play("boost");
          else if (fx.kind === "clear") territoryAudio.play("clear");
        }
        let maxBallId = lastBallId.current;
        for (const [id] of frame.balls) if (id > maxBallId) maxBallId = id;
        if (maxBallId > lastBallId.current) territoryAudio.play("ball");
        lastBallId.current = maxBallId;
      }),
    [subscribe],
  );

  const toggleFullscreen = async () => {
    const el = frameRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      /* trình duyệt có thể chặn - bỏ qua */
    }
  };

  const status =
    snapshot.status === "running" ? "live" : snapshot.status === "paused" ? "warning" : snapshot.matchId ? "demo" : "idle";

  return (
    <div className="app-bg grain min-h-screen">
      <GameTopBar
        title="Territory War"
        subtitle="Tranh lãnh thổ · Việt Nam"
        right={
          <>
            <StatusDot
              status={status}
              label={
                snapshot.status === "running"
                  ? "Đang diễn ra"
                  : snapshot.status === "paused"
                    ? "Tạm dừng"
                    : snapshot.matchId
                      ? "Chờ ván mới"
                      : "Chờ trận"
              }
              pulse={snapshot.status === "running"}
            />
            {snapshot.matchId && (
              <button type="button" onClick={toggleFullscreen} className="btn-secondary btn-xs" title="Toàn màn hình">
                <Expand className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{fullscreen ? "Thoát" : "Toàn màn hình"}</span>
              </button>
            )}
          </>
        }
      />

      <div className="mx-auto max-w-[1720px] px-4 py-5 md:px-6 md:py-7">
        {snapshot.matchId ? (
          <>
            <div ref={frameRef} className="game-frame">
              <StageScaler>
                <TerritoryStage snapshot={snapshot} init={init} subscribe={subscribe} />
              </StageScaler>
            </div>
            <TerritoryLeaderboard snapshot={snapshot} />
            <TerritoryControls
              snapshot={snapshot}
              catalog={catalog.data}
              user={user}
              soundOn={soundOn}
              onToggleSound={() => setSoundOn((v) => !v)}
              onSnapshot={setSnapshot}
            />
          </>
        ) : catalog.loading ? (
          <LoadingBlock label="Đang tải dữ liệu Territory War..." />
        ) : catalog.error ? (
          <ErrorBlock message={catalog.error} onRetry={catalog.refetch} />
        ) : catalog.data ? (
          <TerritorySetup catalog={catalog.data} user={user} onStarted={setSnapshot} />
        ) : null}
      </div>
    </div>
  );
};
