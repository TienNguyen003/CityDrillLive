import { useEffect } from "react";
import { SpinStage } from "../SpinGame";

/** Overlay OBS trong suốt cho Spin Clash - không có thanh điều hướng. */
export const SpinOverlay = () => {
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
      <SpinStage showNav={false} />
    </div>
  );
};
