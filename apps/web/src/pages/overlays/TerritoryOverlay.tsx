import { StageScaler } from "../../game/StageScaler";
import { TerritoryStage } from "../../game/territory/TerritoryStage";
import { useTerritory } from "../../game/territory/useTerritory";

/** Overlay OBS / TikTok LIVE Studio cho Territory War - khung 1920×1080. */
export const TerritoryOverlay = () => {
  const { snapshot, init, subscribe } = useTerritory();
  return (
    <div className="overlay-stage">
      {snapshot.matchId ? (
        <StageScaler>
          <TerritoryStage snapshot={snapshot} init={init} subscribe={subscribe} />
        </StageScaler>
      ) : (
        <div className="flex h-full items-center justify-center">
          <p className="text-xs uppercase tracking-[0.3em] text-rice/30">Chờ trận Territory War...</p>
        </div>
      )}
    </div>
  );
};
