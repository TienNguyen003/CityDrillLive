import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Expand, FlaskConical } from "lucide-react";
import type { ArenaSnapshot } from "@vlg/shared";
import { GameTopBar } from "../components/layout/GameTopBar";
import { StatusDot } from "../components/ui/Misc";
import { StageScaler } from "../game/StageScaler";
import { ArenaStage } from "../game/arena/ArenaStage";
import { ArenaControls } from "../game/arena/ArenaControls";
import { ArenaMockToolbar } from "../game/arena/mock/ArenaMockToolbar";
import { useArenaMock } from "../game/arena/mock/useArenaMock";
import { useArenaState } from "../game/arena/useArenaState";
import { useArenaSound } from "../game/arena/useArenaSound";
import { toArenaConnection, useLiveStatus } from "../game/arena/useLiveStatus";
import { AdminAuthProvider, useAdminAuth } from "../lib/adminAuth";
import { api } from "../lib/api";

export const BattleGamePage = () => (
  <AdminAuthProvider>
    <BattleGameInner />
  </AdminAuthProvider>
);

const BattleGameInner = () => {
  const [searchParams] = useSearchParams();
  const preview = searchParams.get("mock") === "1";
  const atParam = Number(searchParams.get("at"));
  const mock = useArenaMock(
    preview,
    searchParams.get("at") && Number.isFinite(atParam) ? atParam : undefined,
  );
  const { snapshot, setSnapshot } = useArenaState();
  const liveStatus = useLiveStatus();
  const { user } = useAdminAuth();
  const frameRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const view = preview ? mock.snapshot : snapshot;
  useArenaSound(view, soundOn);
  const status = preview
    ? "demo"
    : snapshot.status === "running"
      ? "live"
      : snapshot.status === "paused"
        ? "warning"
        : snapshot.matchId
          ? "demo"
          : "idle";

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

  const restart = async () => {
    try {
      setSnapshot(await api.post<ArenaSnapshot>(snapshot.status === "finished" ? "/arena/next" : "/arena/reset"));
    } catch {
      /* bỏ qua */
    }
  };

  return (
    <div className="app-bg grain min-h-screen">
      <GameTopBar
        title="Vietnam Battle"
        subtitle="Đấu trường di sản · 63 tỉnh thành"
        right={
          <>
            <StatusDot
              status={status}
              label={
                preview
                  ? "Xem trước"
                  : snapshot.status === "running"
                    ? "Đang diễn ra"
                    : snapshot.status === "paused"
                      ? "Tạm dừng"
                      : snapshot.matchId
                        ? "Kết thúc"
                        : "Chờ trận"
              }
              pulse={preview || snapshot.status === "running"}
            />
            {preview && (
              <span className="chip-gold">
                <FlaskConical className="h-3 w-3" /> MOCK
              </span>
            )}
            <button type="button" onClick={toggleFullscreen} className="btn-secondary btn-xs" title="Toàn màn hình">
              <Expand className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{fullscreen ? "Thoát" : "Toàn màn hình"}</span>
            </button>
          </>
        }
      />

      <div className="mx-auto max-w-[1720px] px-4 py-5 md:px-6 md:py-7">
        <div ref={frameRef} className="game-frame">
          <StageScaler>
            <ArenaStage
              snapshot={view}
              mock={preview}
              soundOn={soundOn}
              onToggleSound={() => setSoundOn((value) => !value)}
              onRestart={preview ? mock.reset : user ? () => void restart() : undefined}
              connection={preview ? undefined : toArenaConnection(liveStatus)}
            />
          </StageScaler>
        </div>

        {preview ? (
          <ArenaMockToolbar mock={mock} />
        ) : (
          <ArenaControls snapshot={snapshot} user={user} onSnapshot={setSnapshot} />
        )}
      </div>
    </div>
  );
};
