import { StageScaler } from "../../game/StageScaler";
import { ArenaStage } from "../../game/arena/ArenaStage";
import { useArenaState } from "../../game/arena/useArenaState";
import { toArenaConnection, useLiveStatus } from "../../game/arena/useLiveStatus";
import { useOverlaySetup } from "../../game/overlay/useOverlaySetup";
import { OverlayError, OverlayLoading } from "../../game/overlay/OverlayChrome";

export const BattleOverlay = () => {
  const setup = useOverlaySetup("battle");
  const { snapshot } = useArenaState(setup.token);
  const liveStatus = useLiveStatus(setup.token);

  if (!setup.ready) return <OverlayLoading />;
  if (setup.error) return <OverlayError message={setup.error} />;

  return (
    <div className="overlay-stage">
      <StageScaler zoom={setup.config.scale}>
        <ArenaStage
          snapshot={snapshot}
          transparent={setup.config.transparent}
          connection={toArenaConnection(liveStatus)}
        />
      </StageScaler>
    </div>
  );
};
