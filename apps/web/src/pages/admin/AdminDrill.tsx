import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpFromLine,
  Boxes,
  Drill,
  Fuel,
  Heart,
  MonitorPlay,
  Pause,
  Pickaxe,
  Play,
  RotateCcw,
  Settings2,
  Shield,
  ArrowUpToLine,
  Wrench,
  Zap,
} from "lucide-react";
import { DRILL_ACTIONS, DRILL_UPGRADES, formatNumber, RESOURCE_BY_ID, RESOURCE_CATALOG } from "@vlg/shared";
import type { DrillUpgradeId } from "@vlg/shared";
import { api, errorMessage } from "../../lib/api";
import { useToast } from "../../components/ui/Toast";
import { AdminPageHeader, AdminPanel } from "../../components/admin/AdminPage";
import { Modal } from "../../components/ui/Modal";
import { SelectField, TextField, Toggle } from "../../components/ui/Form";
import { DepthCard, GaugesCard, LogCard, ResourceCard, STATUS_LABEL } from "../../game/drill/DrillHud";
import { useDrillState } from "../../game/drill/useDrillState";
import { DrillStage } from "../../game/drill/DrillStage";
import { StageScaler } from "../../game/StageScaler";

const UPGRADE_ICON: Record<DrillUpgradeId, typeof Drill> = {
  drill: Drill,
  fuel: Fuel,
  storage: Boxes,
  durability: Shield,
  health: Heart,
  cargo: ArrowUpFromLine,
};

const upgradeCost = (id: DrillUpgradeId, level: number): number => {
  const def = DRILL_UPGRADES.find((u) => u.id === id);
  if (!def) return Infinity;
  return Math.round(def.baseCost * Math.pow(def.costScale, level));
};

export const AdminDrill = () => {
  const snapshot = useDrillState();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [depthInput, setDepthInput] = useState("");
  const [moneyInput, setMoneyInput] = useState("");
  const [resourceId, setResourceId] = useState("gold");
  const [resourceAmount, setResourceAmount] = useState("1");
  const [triggerId, setTriggerId] = useState("drone");

  const act = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
    } catch (error) {
      toast.error("Thao tác thất bại", errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const atBase = snapshot.status === "at-base";
  const active = snapshot.status === "running" || snapshot.status === "ascending";

  return (
    <div>
      <AdminPageHeader
        eyebrow="Deep Drill"
        title="Điều khiển máy khoan"
        description="Theo dõi phiên khoan theo thời gian thực, nâng cấp thiết bị và kích hoạt sự kiện từ khán giả."
        actions={
          <>
            <span className="chip-jade">{STATUS_LABEL[snapshot.status]}</span>
            <button type="button" className="btn-secondary btn-xs" onClick={() => setPreviewOpen(true)}>
              <MonitorPlay className="h-3.5 w-3.5" /> Xem trước
            </button>
            <Link to="/drill" className="btn-secondary btn-xs">
              Mở sân khấu
            </Link>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr_1fr]">
        <AdminPanel
          title="Trạng thái phiên khoan"
          subtitle={`Tầng ${snapshot.layerIndex + 1}/12 · ${snapshot.layerName}`}
          icon={<Pickaxe className="h-4 w-4" />}
          actions={
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="btn-primary btn-xs"
                disabled={!!busy || active || snapshot.status === "paused"}
                onClick={() => void act("start", () => api.post("/drill/start"), "Đã bắt đầu khoan")}
              >
                <Play className="h-3 w-3" /> Bắt đầu
              </button>
              {snapshot.status === "paused" ? (
                <button type="button" className="btn-secondary btn-xs" disabled={!!busy} onClick={() => void act("resume", () => api.post("/drill/resume"), "Đã tiếp tục")}>
                  <Play className="h-3 w-3" /> Tiếp tục
                </button>
              ) : (
                <button type="button" className="btn-secondary btn-xs" disabled={!!busy || !active} onClick={() => void act("pause", () => api.post("/drill/pause"), "Đã tạm dừng")}>
                  <Pause className="h-3 w-3" /> Tạm dừng
                </button>
              )}
              <button type="button" className="btn-secondary btn-xs" disabled={!!busy || snapshot.status === "at-base"} onClick={() => void act("ascend", () => api.post("/drill/ascend"), "Đang quay về căn cứ")}>
                <ArrowUpToLine className="h-3 w-3" /> Nâng lên
              </button>
              <button
                type="button"
                className="btn-danger btn-xs"
                disabled={!!busy}
                onClick={() => {
                  if (window.confirm("Đặt lại toàn bộ phiên khoan? Quặng, vàng và nâng cấp sẽ mất.")) {
                    void act("reset", () => api.post("/drill/reset"), "Đã tạo phiên khoan mới");
                  }
                }}
              >
                <RotateCcw className="h-3 w-3" /> Đặt lại
              </button>
            </div>
          }
        >
          <DepthCard snapshot={snapshot} />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" className="btn-secondary btn-xs flex-col py-3" disabled={!!busy || !atBase} onClick={() => void act("sell", () => api.post("/drill/sell"), "Đã bán toàn bộ quặng")}>
              <Zap className="h-4 w-4 text-gold-300" /> Bán quặng
            </button>
            <button type="button" className="btn-secondary btn-xs flex-col py-3" disabled={!!busy} onClick={() => void act("repair", () => api.post("/drill/repair"), "Đã sửa chữa máy khoan")}>
              <Wrench className="h-4 w-4 text-sky-300" /> Sửa chữa
            </button>
            <button type="button" className="btn-secondary btn-xs flex-col py-3" disabled={!!busy} onClick={() => void act("refuel", () => api.post("/drill/refuel"), "Đã nạp nhiên liệu")}>
              <Fuel className="h-4 w-4 text-gold-300" /> Nạp nhiên liệu
            </button>
          </div>
          {!atBase && <p className="mt-2 text-center text-[10px] text-rice/30">Bán quặng chỉ khả dụng khi máy khoan ở căn cứ (độ sâu 0 m).</p>}
        </AdminPanel>

        <GaugesCard snapshot={snapshot} />

        <AdminPanel title="Công cụ quản trị" icon={<Settings2 className="h-4 w-4" />}>
          <div className="space-y-3">
            <div>
              <span className="label">Đặt độ sâu</span>
              <div className="flex gap-2">
                <input className="input h-9 text-xs" type="number" min={0} max={1020} placeholder={`hiện tại ${Math.round(snapshot.machine.depth)} m`} value={depthInput} onChange={(e) => setDepthInput(e.target.value)} />
                <button
                  type="button"
                  className="btn-secondary btn-xs shrink-0"
                  disabled={!!busy || depthInput === ""}
                  onClick={() => void act("depth", () => api.post("/drill/admin/depth", { depth: Number(depthInput) }), "Đã đặt độ sâu")}
                >
                  Áp dụng
                </button>
              </div>
            </div>
            <div>
              <span className="label">Điều chỉnh vàng</span>
              <div className="flex gap-2">
                <input className="input h-9 text-xs" type="number" placeholder="ví dụ 500 hoặc -100" value={moneyInput} onChange={(e) => setMoneyInput(e.target.value)} />
                <button
                  type="button"
                  className="btn-secondary btn-xs shrink-0"
                  disabled={!!busy || moneyInput === ""}
                  onClick={() => void act("money", () => api.post("/drill/admin/money", { amount: Number(moneyInput) }), "Đã điều chỉnh vàng")}
                >
                  Áp dụng
                </button>
              </div>
            </div>
            <div>
              <span className="label">Thêm tài nguyên vào kho</span>
              <div className="flex gap-2">
                <select className="select h-9 flex-1 text-xs" value={resourceId} onChange={(e) => setResourceId(e.target.value)}>
                  {RESOURCE_CATALOG.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <input className="input h-9 w-16 text-xs" type="number" min={1} value={resourceAmount} onChange={(e) => setResourceAmount(e.target.value)} />
                <button
                  type="button"
                  className="btn-secondary btn-xs shrink-0"
                  disabled={!!busy}
                  onClick={() => void act("resource", () => api.post("/drill/admin/resource", { resourceId, amount: Number(resourceAmount) }), `Đã thêm ${RESOURCE_BY_ID[resourceId]?.name ?? resourceId}`)}
                >
                  Thêm
                </button>
              </div>
            </div>
            <div>
              <span className="label">Kích hoạt sự kiện</span>
              <div className="flex gap-2">
                <select className="select h-9 flex-1 text-xs" value={triggerId} onChange={(e) => setTriggerId(e.target.value)}>
                  {DRILL_ACTIONS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.kind === "help" ? "＋" : "－"} {a.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-secondary btn-xs shrink-0"
                  disabled={!!busy}
                  onClick={() => void act("trigger", () => api.post("/drill/admin/trigger", { actionId: triggerId }), "Đã kích hoạt sự kiện")}
                >
                  Chạy
                </button>
              </div>
            </div>
          </div>
        </AdminPanel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <AdminPanel title="Nâng cấp thiết bị" subtitle="Chỉ khả dụng tại căn cứ" icon={<Drill className="h-4 w-4" />}>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DRILL_UPGRADES.map((def) => {
              const Icon = UPGRADE_ICON[def.id];
              const level = snapshot.upgrades[def.id] ?? 0;
              const cost = upgradeCost(def.id, level);
              const maxed = level >= def.maxLevel;
              const affordable = snapshot.money >= cost;
              return (
                <div key={def.id} className="rounded-xl border border-white/[0.06] bg-ink-950/40 p-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold-400/20 bg-gold-400/[0.07]">
                      <Icon className="h-3.5 w-3.5 text-gold-300" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-rice/80">{def.name}</p>
                      <p className="text-[9px] text-rice/30">{def.perLevel}</p>
                    </div>
                    <span className="rounded bg-white/[0.04] px-1.5 py-0.5 text-[9px] tabular text-rice/45">
                      {level}/{def.maxLevel}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className={affordable ? "tabular text-[10px] font-semibold text-gold-300" : "tabular text-[10px] text-rice/30"}>
                      {maxed ? "Tối đa" : `${formatNumber(cost)} vàng`}
                    </span>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      disabled={!!busy || maxed || !atBase || !affordable}
                      onClick={() => void act(def.id, () => api.post("/drill/upgrade", { id: def.id }), `Đã nâng cấp ${def.name}`)}
                    >
                      Nâng cấp
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </AdminPanel>

        <AdminPanel title="Hành động từ khán giả" subtitle="Bật/tắt từng hành động" icon={<Zap className="h-4 w-4" />}>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {DRILL_ACTIONS.map((action) => (
              <div key={action.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-ink-950/40 px-2.5 py-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${action.kind === "help" ? "bg-jade-400" : "bg-lacquer-500"}`} />
                  <span className="truncate text-[11px] text-rice/60">{action.name}</span>
                </div>
                <Toggle
                  checked={snapshot.actionsEnabled[action.id] !== false}
                  onChange={(value) => void act(`toggle-${action.id}`, () => api.post("/drill/admin/action", { actionId: action.id, enabled: value }), `${value ? "Đã bật" : "Đã tắt"} ${action.name}`)}
                  label={<span className="sr-only">{action.name}</span>}
                  disabled={!!busy}
                />
              </div>
            ))}
          </div>
        </AdminPanel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <ResourceCard snapshot={snapshot} />
        <LogCard snapshot={snapshot} max={8} />
      </div>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Xem trước sân khấu Deep Drill" size="xl">
        <div className="game-frame">
          <StageScaler>
            <DrillStage snapshot={snapshot} />
          </StageScaler>
        </div>
        <p className="mt-3 text-center text-[11px] text-rice/30">Bản xem trước thu phóng từ khung thiết kế 1920×1080. Overlay thật trong suốt nền.</p>
      </Modal>
    </div>
  );
};
