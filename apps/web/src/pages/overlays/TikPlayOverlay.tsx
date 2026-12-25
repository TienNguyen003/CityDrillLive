import { useEffect } from "react";
import type { TikplayGameId } from "@vlg/shared";
import { useTikPlayGame } from "../../game/tikplay/useTikPlay";
import { TikPlayStage } from "../../game/tikplay/TikPlayStage";

/** Overlay OBS trong suốt cho một game TIKPLAY (/overlay/:gameId). */
export const TikPlayOverlay = ({ gameId }: { gameId: TikplayGameId }) => {
  const snapshot = useTikPlayGame(gameId);
  useEffect(() => {
    document.documentElement.classList.add("overlay-html");
    document.body.classList.add("overlay-body");
    return () => {
      document.documentElement.classList.remove("overlay-html");
      document.body.classList.remove("overlay-body");
    };
  }, []);

  return (
    <div className="overlay-stage">
      <TikPlayStage snapshot={snapshot} overlay />
    </div>
  );
};
