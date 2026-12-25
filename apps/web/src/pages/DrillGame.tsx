import { Link } from "react-router-dom";
import { Expand, Gem, Pickaxe, Settings2, ShieldAlert, ShieldCheck } from "lucide-react";
import { DRILL_ACTIONS, formatNumber, RESOURCE_BY_ID } from "@vlg/shared";
import { GameTopBar } from "../components/layout/GameTopBar";
import { StatusDot } from "../components/ui/Misc";
import { StageScaler } from "../game/StageScaler";
import { DrillStage } from "../game/drill/DrillStage";
import { useDrillState } from "../game/drill/useDrillState";
import { useRef, useState } from "react";

export const DrillGamePage = () => {
  const snapshot = useDrillState();
  const frameRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);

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
      /* bỏ qua */
    }
  };

  const help = DRILL_ACTIONS.filter((a) => a.kind === "help");
  const harm = DRILL_ACTIONS.filter((a) => a.kind === "harm");

  return (
    <div className="app-bg grain min-h-screen">
      <GameTopBar
        title="Deep Drill"
        subtitle="Khoan sâu · Sinh tồn · Nâng cấp"
        accent="jade"
        right={
          <>
            <StatusDot
              status={snapshot.status === "running" ? "online" : snapshot.status === "paused" ? "warning" : "idle"}
              label={snapshot.status === "running" ? "Đang khoan" : snapshot.status === "paused" ? "Tạm dừng" : "Chờ"}
              pulse
            />
            <button type="button" onClick={toggleFullscreen} className="btn-secondary btn-xs" title="Toàn màn hình">
              <Expand className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{fullscreen ? "Thoát" : "Toàn màn hình"}</span>
            </button>
          </>
        }
      />

      <div className="mx-auto max-w-[1720px] px-4 py-5 md:px-6 md:py-7">
        <div ref={frameRef} className="game-frame">
          <StageScaler>
            <DrillStage snapshot={snapshot} />
          </StageScaler>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          <div className="panel p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-jade-300" />
              <h2 className="text-sm font-semibold text-rice/85">Khán giả có thể giúp</h2>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-1.5">
              {help.map((action) => (
                <li key={action.id} className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-2 text-[11px] text-rice/55">
                  <span className={snapshot.actionsEnabled[action.id] === false ? "h-1.5 w-1.5 rounded-full bg-rice/20" : "h-1.5 w-1.5 rounded-full bg-jade-400"} />
                  <span className="truncate">{action.name}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-lacquer-300" />
              <h2 className="text-sm font-semibold text-rice/85">Hiểm hoạ từ quà tặng</h2>
            </div>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {harm.map((action) => (
                <li key={action.id} className="rounded-full border border-lacquer-500/20 bg-lacquer-600/[0.07] px-2.5 py-1 text-[10px] text-lacquer-300/80">
                  {action.name}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] leading-relaxed text-rice/30">
              Hành động được kích hoạt qua quà tặng theo bảng Gift Manager và có thời gian hồi chiêu trên máy chủ.
            </p>
          </div>

          <div className="panel p-5">
            <div className="flex items-center gap-2">
              <Gem className="h-4 w-4 text-gold-300" />
              <h2 className="text-sm font-semibold text-rice/85">Bộ sưu tập quặng</h2>
              <span className="ml-auto text-[10px] text-rice/30">{snapshot.discovered.length}/12 đã phát hiện</span>
            </div>
            <div className="mt-4 grid grid-cols-6 gap-2">
              {Object.values(RESOURCE_BY_ID).map((def) => {
                const found = snapshot.discovered.includes(def.id);
                return (
                  <div
                    key={def.id}
                    title={`${def.name}${found ? "" : " - chưa phát hiện"}`}
                    className="flex aspect-square items-center justify-center rounded-lg border border-white/[0.06] bg-ink-950/60"
                    style={{ opacity: found ? 1 : 0.25 }}
                  >
                    <span
                      className="h-3.5 w-3.5 rotate-45"
                      style={{ background: def.color, boxShadow: found ? `0 0 10px ${def.glow}` : "none" }}
                    />
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-rice/30">
              Mười hai loại tài nguyên trải dài 12 tầng địa chất, từ đá phổ thông tới tinh thể lõi huyền thoại ở độ sâu 1.020 m.
            </p>
          </div>

          <div className="panel p-5">
            <div className="flex items-center gap-2">
              <Pickaxe className="h-4 w-4 text-jade-300" />
              <h2 className="text-sm font-semibold text-rice/85">Phiên khoan hiện tại</h2>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                ["Độ sâu", `${Math.round(snapshot.machine.depth)} m`],
                ["Sâu nhất", `${Math.round(snapshot.machine.maxDepthReached)} m`],
                ["Vàng", formatNumber(snapshot.money)],
                ["Khoang chứa", `${snapshot.machine.storage}/${snapshot.machine.maxStorage}`],
                ["Nhiên liệu", `${Math.round(snapshot.machine.fuel)}/${snapshot.machine.maxFuel}`],
                ["Độ bền", `${Math.round(snapshot.machine.durability)}/${snapshot.machine.maxDurability}`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-white/[0.06] bg-ink-950/50 px-3 py-2.5">
                  <p className="text-[9px] uppercase tracking-[0.18em] text-rice/30">{label}</p>
                  <p className="tabular mt-1 text-sm font-bold text-rice/85">{value}</p>
                </div>
              ))}
            </div>
            <Link to="/admin/drill" className="btn-secondary btn-xs mt-4">
              <Settings2 className="h-3.5 w-3.5" /> Mở Drill Control
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
