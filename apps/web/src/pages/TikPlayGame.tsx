import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Maximize, Minimize, MonitorPlay, Shield } from "lucide-react";
import { TIKPLAY_GAMES, TIKPLAY_GAME_IDS } from "@vlg/shared";
import type { TikplayGameId } from "@vlg/shared";
import { useTikPlayGame } from "../game/tikplay/useTikPlay";
import { TikPlayStage } from "../game/tikplay/TikPlayStage";
import { cx } from "../lib/cx";

/**
 * Sân khấu của một game TIKPLAY - tràn màn hình, có chế độ toàn màn hình
 * (nút bấm, phím F hoặc double-click), mỗi game một URL riêng.
 */
export const TikPlayGamePage = ({ gameId }: { gameId: TikplayGameId }) => {
  const snapshot = useTikPlayGame(gameId);
  const meta = TIKPLAY_GAMES[gameId];
  const stageRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void stageRef.current?.requestFullscreen?.().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
      if (event.key.toLowerCase() === "f") toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleFullscreen]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#04060b] text-rice">
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/" className="btn-ghost btn-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Trang chủ
          </Link>
          <span className="hidden h-4 w-px bg-white/10 sm:block" />
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-sm font-bold text-rice/90">{meta.name}</p>
            <p className="truncate text-[10px] uppercase tracking-[0.14em] text-rice/30">
              {meta.genre} · {meta.mode}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-rice/35 lg:inline">
            {fullscreen ? "F để thoát" : "F để toàn màn hình"}
          </span>
          <button type="button" className="btn-secondary btn-xs" onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
            {fullscreen ? "Thoát" : "Toàn màn hình"}
          </button>
          <Link to={`/admin/${gameId}`} className="btn-secondary btn-xs">
            <Shield className="h-3.5 w-3.5" /> Điều khiển
          </Link>
          <Link to={`/overlay/${gameId}`} target="_blank" className="btn-secondary btn-xs">
            <MonitorPlay className="h-3.5 w-3.5" /> Overlay
          </Link>
        </div>
      </header>

      <div
        ref={stageRef}
        className="relative min-h-0 flex-1 px-3 pb-2 md:px-5"
        onDoubleClick={toggleFullscreen}
        title="Double-click để bật/tắt toàn màn hình"
      >
        <div className="relative h-full w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-black">
          <TikPlayStage snapshot={snapshot} interactive />
        </div>
      </div>

      <nav className="flex items-center gap-1.5 overflow-x-auto px-4 py-2 md:px-6">
        {TIKPLAY_GAME_IDS.map((id) => (
          <Link
            key={id}
            to={`/${id}`}
            className={cx(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
              id === gameId
                ? "border-gold-400/35 bg-gold-400/10 text-gold-200"
                : "border-white/[0.07] text-rice/40 hover:text-rice/75",
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: TIKPLAY_GAMES[id].accent }} />
            {TIKPLAY_GAMES[id].name}
          </Link>
        ))}
        <Link to="/#games" className="ml-auto hidden shrink-0 text-[10px] uppercase tracking-wider text-rice/25 transition hover:text-rice/50 sm:block">
          Tất cả game →
        </Link>
      </nav>
    </div>
  );
};
