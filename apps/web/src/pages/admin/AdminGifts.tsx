import { useRef, useState } from "react";
import { Gift as GiftIcon, Image as ImageIcon, Pencil, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { DRILL_ACTIONS, formatNumber } from "@vlg/shared";
import type { GiftActionType, GiftMapping } from "@vlg/shared";
import { api, errorMessage } from "../../lib/api";
import { useApiQuery } from "../../lib/hooks";
import { useToast } from "../../components/ui/Toast";
import { AdminPageHeader, AdminPanel } from "../../components/admin/AdminPage";
import { Modal } from "../../components/ui/Modal";
import { SelectField, TextField, Toggle } from "../../components/ui/Form";
import { EmptyState, ErrorBlock, LoadingBlock } from "../../components/ui/Misc";
import { timeAgo } from "../../lib/time";

interface GiftDraft {
  id?: string;
  giftId: string;
  giftName: string;
  points: number;
  target: "battle" | "drill" | "both";
  actionType: GiftActionType;
  drillActionId: string | null;
  enabled: boolean;
  image: string | null;
}

const emptyDraft = (): GiftDraft => ({
  giftId: "",
  giftName: "",
  points: 1,
  target: "both",
  actionType: "battle_points",
  drillActionId: null,
  enabled: true,
  image: null,
});

const ACTION_LABEL: Record<string, string> = {
  battle_points: "Điểm Vietnam Battle",
  drill_help: "Hỗ trợ Deep Drill",
  drill_harm: "Hiểm hoạ Deep Drill",
  neutral: "Trung tính",
};

const TARGET_LABEL: Record<string, string> = {
  battle: "Vietnam Battle",
  drill: "Deep Drill",
  both: "Cả hai game",
};

export const AdminGifts = () => {
  const toast = useToast();
  const query = useApiQuery<{ gifts: GiftMapping[] }>("/gifts");
  const [draft, setDraft] = useState<GiftDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: "delete" | "reset"; gift?: GiftMapping } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const gifts = query.data?.gifts ?? [];

  const openNew = () => setDraft(emptyDraft());
  const openEdit = (g: GiftMapping) =>
    setDraft({
      id: g.id,
      giftId: g.giftId,
      giftName: g.giftName,
      points: g.points,
      target: g.target,
      actionType: g.actionType,
      drillActionId: g.drillActionId,
      enabled: g.enabled,
      image: g.image,
    });

  const save = async () => {
    if (!draft) return;
    if (!draft.giftId.trim() || !draft.giftName.trim()) {
      toast.error("Thiếu thông tin", "Gift ID và tên quà tặng là bắt buộc.");
      return;
    }
    setSaving(true);
    const payload = {
      giftId: draft.giftId.trim(),
      giftName: draft.giftName.trim(),
      points: Math.max(0, Math.round(draft.points)),
      target: draft.target,
      actionType: draft.actionType,
      drillActionId: draft.actionType.startsWith("drill_") ? draft.drillActionId : null,
      enabled: draft.enabled,
      image: draft.image,
    };
    try {
      if (draft.id) await api.put(`/gifts/${draft.id}`, payload);
      else await api.post("/gifts", payload);
      toast.success(draft.id ? "Đã cập nhật quà tặng" : "Đã thêm quà tặng", payload.giftName);
      setDraft(null);
      query.refetch();
    } catch (error) {
      toast.error("Không lưu được quà tặng", errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (g: GiftMapping) => {
    try {
      await api.put(`/gifts/${g.id}`, { enabled: !g.enabled });
      query.refetch();
    } catch (error) {
      toast.error("Không đổi được trạng thái", errorMessage(error));
    }
  };

  const remove = async () => {
    const gift = confirm?.gift;
    setConfirm(null);
    if (!gift) return;
    try {
      await api.del(`/gifts/${gift.id}`);
      toast.success("Đã xoá quà tặng", gift.giftName);
      query.refetch();
    } catch (error) {
      toast.error("Không xoá được", errorMessage(error));
    }
  };

  const resetDefaults = async () => {
    setConfirm(null);
    try {
      const result = await api.post<{ inserted: number }>("/gifts/reset-defaults");
      toast.success("Đã khôi phục quà mặc định", `${result.inserted} mục được thêm.`);
      query.refetch();
    } catch (error) {
      toast.error("Không khôi phục được", errorMessage(error));
    }
  };

  const uploadImage = async (file: File) => {
    setUploading(true);
    try {
      const { url } = await api.upload(file);
      setDraft((prev) => (prev ? { ...prev, image: url } : prev));
      toast.success("Đã tải ảnh quà tặng");
    } catch (error) {
      toast.error("Tải ảnh thất bại", errorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="Quà tặng & mapping"
        title="Gift Manager"
        description="Ánh xạ quà tặng livestream sang điểm số Vietnam Battle hoặc hành động Deep Drill (tiếp tế / hiểm hoạ)."
        actions={
          <>
            <button type="button" className="btn-secondary btn-xs" onClick={() => setConfirm({ kind: "reset" })}>
              <RotateCcw className="h-3.5 w-3.5" /> Khôi phục mặc định
            </button>
            <button type="button" className="btn-primary btn-xs" onClick={openNew}>
              <Plus className="h-3.5 w-3.5" /> Thêm quà tặng
            </button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <span className="chip-gold">{gifts.length} quà tặng</span>
        <span className="chip-jade">{gifts.filter((g) => g.enabled).length} đang bật</span>
        <span className="chip">{gifts.filter((g) => g.actionType.startsWith("drill_")).length} gắn Deep Drill</span>
        <span className="chip">{gifts.filter((g) => g.target !== "battle").length} ảnh hưởng máy khoan</span>
      </div>

      <AdminPanel title="Danh sách quà tặng" icon={<GiftIcon className="h-4 w-4" />} bodyClassName="p-0">
        {query.error ? (
          <div className="p-5">
            <ErrorBlock message={query.error} onRetry={query.refetch} />
          </div>
        ) : query.loading && !gifts.length ? (
          <LoadingBlock />
        ) : gifts.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<GiftIcon className="h-7 w-7" />} title="Chưa có quà tặng" description="Thêm quà tặng hoặc khôi phục bộ mặc định." action={<button className="btn-primary btn-xs" onClick={openNew}>Thêm quà tặng</button>} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[860px]">
              <thead>
                <tr>
                  <th>Quà tặng</th>
                  <th>Điểm</th>
                  <th>Đích</th>
                  <th>Hành động</th>
                  <th>Đã nhận</th>
                  <th>Bật</th>
                  <th className="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {gifts.map((g) => {
                  const drillAction = g.drillActionId ? DRILL_ACTIONS.find((a) => a.id === g.drillActionId) : undefined;
                  return (
                    <tr key={g.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-ink-950/60">
                            {g.image ? <img src={g.image} alt="" className="h-full w-full object-cover" /> : <GiftIcon className="h-4 w-4 text-gold-300/70" />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-rice/80">{g.giftName}</p>
                            <p className="truncate font-mono text-[9px] text-rice/25">{g.giftId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="tabular font-semibold text-gold-200">{formatNumber(g.points)}</td>
                      <td>
                        <span className="chip text-[9px]">{TARGET_LABEL[g.target]}</span>
                      </td>
                      <td>
                        <div className="text-[11px] text-rice/60">{ACTION_LABEL[g.actionType]}</div>
                        {drillAction && <div className="mt-0.5 text-[9px] text-jade-300/60">↳ {drillAction.name}</div>}
                      </td>
                      <td className="tabular text-[11px] text-rice/40">{formatNumber(g.hitCount ?? 0)}</td>
                      <td>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={g.enabled}
                          aria-label={`Bật tắt ${g.giftName}`}
                          onClick={() => void toggleEnabled(g)}
                          className={`relative h-5 w-9 rounded-full border transition ${g.enabled ? "border-gold-400/50 bg-gold-400/70" : "border-white/10 bg-ink-600"}`}
                        >
                          <span className={`absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all ${g.enabled ? "left-[18px] bg-ink-950" : "left-0.5 bg-rice/60"}`} />
                        </button>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1.5">
                          <button type="button" className="btn-ghost btn-xs" onClick={() => openEdit(g)} aria-label={`Sửa ${g.giftName}`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" className="btn-ghost btn-xs text-lacquer-300/60 hover:text-lacquer-300" onClick={() => setConfirm({ kind: "delete", gift: g })} aria-label={`Xoá ${g.giftName}`}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminPanel>

      <div className="mt-4 panel p-4 text-[11px] leading-relaxed text-rice/35">
        <p className="mb-1 font-semibold uppercase tracking-[0.18em] text-gold-300/60">Cách mapping hoạt động</p>
        Khi một quà tặng được nhận, hệ thống tra bảng theo Gift ID. Với Vietnam Battle, điểm cộng cho đội mà khán giả ủng hộ gần nhất (hoặc chia đôi theo cấu hình). Với Deep Drill, hành động tương ứng được kích hoạt nếu đang bật và hết hồi chiêu trên máy chủ.
      </div>

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? "Sửa quà tặng" : "Thêm quà tặng"}
        description="Gift ID phải khớp với ID do nền tảng livestream gửi tới."
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setDraft(null)} disabled={saving}>
              Huỷ
            </button>
            <button type="button" className="btn-primary" onClick={() => void save()} disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu quà tặng"}
            </button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label="Gift ID" value={draft.giftId} disabled={!!draft.id} onChange={(e) => setDraft({ ...draft, giftId: e.target.value })} placeholder="rose" />
              <TextField label="Tên hiển thị" value={draft.giftName} onChange={(e) => setDraft({ ...draft, giftName: e.target.value })} placeholder="Hoa hồng" />
              <TextField
                label="Giá trị điểm"
                type="number"
                min={0}
                value={draft.points}
                onChange={(e) => setDraft({ ...draft, points: Number(e.target.value) })}
                hint="Điểm quy đổi cho mỗi đơn vị quà."
              />
              <SelectField label="Đích" value={draft.target} onChange={(e) => setDraft({ ...draft, target: e.target.value as GiftDraft["target"] })}>
                <option value="both">Cả hai game</option>
                <option value="battle">Chỉ Vietnam Battle</option>
                <option value="drill">Chỉ Deep Drill</option>
              </SelectField>
              <SelectField
                label="Loại hành động"
                value={draft.actionType}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    actionType: e.target.value as GiftActionType,
                    drillActionId: e.target.value.startsWith("drill_") ? draft.drillActionId ?? "drone" : null,
                  })
                }
              >
                {Object.entries(ACTION_LABEL).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Hành động Deep Drill"
                value={draft.drillActionId ?? ""}
                disabled={!draft.actionType.startsWith("drill_")}
                onChange={(e) => setDraft({ ...draft, drillActionId: e.target.value || null })}
              >
                <option value="">Chọn hành động...</option>
                {DRILL_ACTIONS.map((action) => (
                  <option key={action.id} value={action.id}>
                    {action.kind === "help" ? "＋" : "－"} {action.name}
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-ink-950/40 p-3">
              <span className="label">Ảnh quà tặng</span>
              <div className="flex items-center gap-2.5">
                <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-ink-900">
                  {draft.image ? <img src={draft.image} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="h-4 w-4 text-rice/25" />}
                </span>
                <button type="button" className="btn-secondary btn-xs" onClick={() => fileInput.current?.click()} disabled={uploading}>
                  <Upload className="h-3 w-3" /> {uploading ? "Đang tải..." : "Tải ảnh"}
                </button>
                {draft.image && (
                  <button type="button" className="btn-ghost btn-xs" onClick={() => setDraft({ ...draft, image: null })}>
                    Xoá ảnh
                  </button>
                )}
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadImage(file);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>

            <Toggle checked={draft.enabled} onChange={(v) => setDraft({ ...draft, enabled: v })} label="Bật quà tặng này" description="Khi tắt, sự kiện quà tặng vẫn được ghi nhận nhưng không cộng điểm / kích hoạt hành động." />
          </div>
        )}
      </Modal>

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.kind === "delete" ? "Xoá quà tặng?" : "Khôi phục quà mặc định?"}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setConfirm(null)}>
              Huỷ
            </button>
            <button type="button" className={confirm?.kind === "delete" ? "btn-danger" : "btn-primary"} onClick={() => void (confirm?.kind === "delete" ? remove() : resetDefaults())}>
              {confirm?.kind === "delete" ? "Xoá" : "Khôi phục"}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-rice/60">
          {confirm?.kind === "delete"
            ? `Quà "${confirm.gift?.giftName}" sẽ bị xoá khỏi bảng mapping. Lịch sử sự kiện đã ghi vẫn được giữ.`
            : "Các quà mặc định còn thiếu sẽ được thêm lại. Quà tuỳ chỉnh hiện có không bị ảnh hưởng."}
        </p>
        {confirm?.gift && <p className="mt-2 text-[10px] text-rice/25">Cập nhật lần cuối: {timeAgo(confirm.gift.updatedAt)}</p>}
      </Modal>
    </div>
  );
};
