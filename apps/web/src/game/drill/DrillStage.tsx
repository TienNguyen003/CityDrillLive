import type { DrillSnapshot, OverlayConfig } from "@vlg/shared";
import { DrillCanvas } from "./DrillCanvas";
import { DepthCard, DrillTopChips, EffectsRow, GaugesCard, LogCard, ResourceCard } from "./DrillHud";
import { cx } from "../../lib/cx";

export interface DrillStageProps {
  snapshot: DrillSnapshot;
  variant?: "stage" | "overlay";
  options?: Partial<OverlayConfig>;
}

export const DrillStage = ({ snapshot, variant = "stage", options }: DrillStageProps) => {
  const overlay = variant === "overlay";
  const transparent = overlay && (options?.transparent ?? true);
  const showScore = options?.showScore ?? true;
  const showFeed = options?.showFeed ?? true;

  return (
    <div className="relative overflow-hidden font-sans" style={{ width: 1920, height: 1080, color: "#f4ecd8" }}>
      <Backdrop transparent={transparent} palette={snapshot.palette} />

      <div className="absolute left-[44px] top-[44px] h-[992px] w-[1240px] overflow-hidden rounded-[28px] border border-white/10 bg-ink-950 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)]">
        <DrillCanvas snapshot={snapshot} />
        <div className="pointer-events-none absolute inset-0 rounded-[28px] shadow-[inset_0_0_80px_rgba(0,0,0,0.55)]" />

        <div className="absolute left-5 top-5 flex items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full border border-jade-400/35 bg-ink-950/75 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-jade-300 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-jade-400" /> Deep Drill
          </span>
          <DrillTopChips snapshot={snapshot} />
          {overlay && (
            <span className="rounded-full border border-white/15 bg-ink-950/70 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-rice/40 backdrop-blur">
              Overlay
            </span>
          )}
        </div>

        <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
          <div className="rounded-2xl border border-white/10 bg-ink-950/70 px-5 py-3 backdrop-blur">
            <p className="text-[9px] font-bold uppercase tracking-[0.26em] text-rice/30">
              Tầng {String(snapshot.layerIndex + 1).padStart(2, "0")} · {snapshot.layerName}
            </p>
            <p className="tabular mt-0.5 font-display text-[30px] font-semibold leading-none text-rice">
              {Math.round(snapshot.machine.depth)} <span className="text-sm font-sans text-rice/35">m</span>
            </p>
          </div>
          <div className="flex max-w-[700px] flex-col items-end gap-2">
            <EffectsRow effects={snapshot.effects} />
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-ink-950/70 px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-rice/35 backdrop-blur">
              <span className="h-1 w-1 animate-pulse rounded-full bg-jade-400" />
              Đồng bộ realtime · 1920×1080
            </div>
          </div>
        </div>

        {snapshot.status === "paused" && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink-950/40">
            <div className="rounded-2xl border border-gold-400/30 bg-ink-950/85 px-10 py-6 text-center backdrop-blur">
              <p className="font-display text-3xl font-semibold text-gradient-gold">Tạm dừng</p>
              <p className="mt-1 text-xs uppercase tracking-[0.24em] text-rice/35">Máy khoan đang chờ</p>
            </div>
          </div>
        )}
      </div>

      <aside className="absolute right-[44px] top-[44px] flex h-[992px] w-[548px] flex-col gap-4">
        {showScore && <DepthCard snapshot={snapshot} />}
        <GaugesCard snapshot={snapshot} />
        <ResourceCard snapshot={snapshot} />
        {showFeed && <LogCard snapshot={snapshot} max={4} />}
      </aside>
    </div>
  );
};

const Backdrop = ({ transparent, palette }: { transparent: boolean; palette: [string, string, string] }) => {
  return (
    <div className="pointer-events-none absolute inset-0">
      {!transparent ? (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(1000px 520px at 30% 0%, ${palette[0]}55, transparent 65%),` +
              `radial-gradient(900px 500px at 95% 40%, rgba(245,196,81,0.10), transparent 60%),` +
              `radial-gradient(800px 500px at 10% 90%, rgba(45,212,191,0.10), transparent 60%),` +
              `linear-gradient(180deg, #090d17 0%, #070a12 60%, #05070d 100%)`,
          }}
        />
      ) : (
        <div
          className="absolute inset-0 opacity-70"
          style={{
            background: `radial-gradient(800px 400px at 20% 0%, ${palette[0]}44, transparent 65%),` +
              `radial-gradient(700px 400px at 95% 40%, rgba(245,196,81,0.08), transparent 60%)`,
          }}
        />
      )}
      <div className="drum-rings absolute -left-40 top-1/3 h-[760px] w-[760px] rounded-full opacity-20" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-jade-400/40 to-transparent" />
    </div>
  );
};

export const DrillMiniStatus = ({ snapshot }: { snapshot: DrillSnapshot }) => (
  <div className={cx("flex items-center gap-3 text-xs", snapshot.status === "running" ? "text-jade-300" : "text-rice/40")}>
    <span className={cx("h-2 w-2 rounded-full", snapshot.status === "running" ? "animate-pulse bg-jade-400" : "bg-rice/30")} />
    {snapshot.status === "running" ? `Đang khoan · ${Math.round(snapshot.machine.depth)} m` : "Chờ hoạt động"}
  </div>
);
