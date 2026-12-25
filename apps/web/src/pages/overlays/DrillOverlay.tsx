import { StageScaler } from "../../game/StageScaler";
import { DrillStage } from "../../game/drill/DrillStage";
import { useDrillState } from "../../game/drill/useDrillState";
import { useOverlaySetup } from "../../game/overlay/useOverlaySetup";
import { OverlayError, OverlayLoading } from "../../game/overlay/OverlayChrome";

export const DrillOverlay = () => {
  const setup = useOverlaySetup("drill");
  const snapshot = useDrillState(setup.token);

  if (!setup.ready) return <OverlayLoading />;
  if (setup.error) return <OverlayError message={setup.error} />;

  return (
    <div className="overlay-stage">
      <StageScaler zoom={setup.config.scale}>
        <DrillStage snapshot={snapshot} variant="overlay" options={setup.config} />
      </StageScaler>
    </div>
  );
};
