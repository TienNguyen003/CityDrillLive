import { useRef, useState } from "react";
import { Check, Image as ImageIcon, Link2, Upload, X } from "lucide-react";
import type { ProvinceMediaItem, ProvinceMediaType } from "@vlg/province-data";
import { api, errorMessage } from "../../lib/api";
import { useToast } from "../ui/Toast";
import { cx } from "../../lib/cx";

const TYPE_LABEL: Record<ProvinceMediaType, string> = {
  landmark: "Địa danh",
  food: "Món ăn",
  culture: "Văn hoá",
  festival: "Lễ hội",
  specialty: "Đặc sản",
  hero: "Ảnh chính",
};

const TYPE_CHIP: Record<ProvinceMediaType, string> = {
  landmark: "border-sky-400/25 bg-sky-500/10 text-sky-300",
  food: "border-gold-400/25 bg-gold-400/10 text-gold-200",
  culture: "border-fuchsia-400/25 bg-fuchsia-500/10 text-fuchsia-300",
  festival: "border-jade-400/25 bg-jade-500/10 text-jade-300",
  specialty: "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
  hero: "border-white/15 bg-white/5 text-rice/60",
};

const TYPE_ORDER: ProvinceMediaType[] = ["landmark", "food", "festival", "culture", "specialty", "hero"];

interface MediaEditorProps {
  labels: Array<{ label: string; type: ProvinceMediaType }>;
  media: ProvinceMediaItem[];
  onChange: (media: ProvinceMediaItem[]) => void;
}

const isValidUrl = (value: string): boolean =>
  value.startsWith("/") || /^https?:\/\//i.test(value);

/**
 * Gắn ảnh thật cho từng mục nội dung của tỉnh (địa danh, món ăn...).
 * Ảnh có thể tải tệp lên máy chủ hoặc dán URL ảnh; tác giả & giấy phép được lưu cùng ảnh.
 */
export const MediaEditor = ({ labels, media, onChange }: MediaEditorProps) => {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<{ label: string; type: ProvinceMediaType } | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [linkTarget, setLinkTarget] = useState<string | null>(null);
  const [linkDraft, setLinkDraft] = useState("");
  const [extraLabels, setExtraLabels] = useState<Array<{ label: string; type: ProvinceMediaType }>>([]);
  const [filter, setFilter] = useState<ProvinceMediaType | "all">("all");
  const [newLabel, setNewLabel] = useState("");
  const [newType, setNewType] = useState<ProvinceMediaType>("specialty");

  // Gộp cả media đã lưu: nhãn tự thêm hoặc nhãn đã bị xoá khỏi nội dung tỉnh vẫn
  // mở lại chỉnh sửa được thay vì biến mất khỏi modal.
  const uniqueLabels = [...labels, ...extraLabels, ...media.map((item) => ({ label: item.label, type: item.type }))]
    .filter((item, i, arr) => arr.findIndex((x) => x.label === item.label && x.type === item.type) === i)
    .sort(
      (x, y) =>
        TYPE_ORDER.indexOf(x.type) - TYPE_ORDER.indexOf(y.type) ||
        x.label.localeCompare(y.label, "vi"),
    );

  const typeCounts = uniqueLabels.reduce<Partial<Record<ProvinceMediaType, number>>>((acc, item) => {
    acc[item.type] = (acc[item.type] ?? 0) + 1;
    return acc;
  }, {});

  const visibleLabels = uniqueLabels.filter((item) => filter === "all" || item.type === filter);

  const addLabel = () => {
    const label = newLabel.trim();
    if (!label) return;
    setExtraLabels((list) => [...list, { label, type: newType }]);
    setNewLabel("");
    setFilter(newType);
  };

  const upsert = (item: { label: string; type: ProvinceMediaType }, url: string, credit: string, license: string) => {
    const existing = media.find((m) => m.label === item.label);
    onChange(
      existing
        ? media.map((m) => (m.label === item.label ? { ...m, url, type: item.type } : m))
        : [...media, { label: item.label, type: item.type, url, credit, license }],
    );
  };

  const pickFile = (label: string, type: ProvinceMediaType) => {
    setTarget({ label, type });
    fileRef.current?.click();
  };

  const onFile = async (file: File) => {
    if (!target) return;
    setUploading(target.label);
    try {
      const { url } = await api.upload(file);
      upsert(target, url, "Ảnh do quản trị viên tải lên", "Do người vận hành chịu trách nhiệm");
      toast.success("Đã tải ảnh", target.label);
    } catch (error) {
      toast.error("Tải ảnh thất bại", errorMessage(error));
    } finally {
      setUploading(null);
      setTarget(null);
    }
  };

  const applyLink = (item: { label: string; type: ProvinceMediaType }) => {
    const url = linkDraft.trim();
    if (!isValidUrl(url)) {
      toast.error("URL không hợp lệ", "Dán link http(s):// hoặc đường dẫn nội bộ bắt đầu bằng /.");
      return;
    }
    upsert(item, url, "Ảnh từ URL bên ngoài", "Do người vận hành chịu trách nhiệm");
    toast.success("Đã gắn ảnh từ URL", item.label);
    setLinkTarget(null);
    setLinkDraft("");
  };

  const updateField = (label: string, field: "credit" | "license", value: string) => {
    onChange(media.map((m) => (m.label === label ? { ...m, [field]: value } : m)));
  };

  return (
    <div>
      <div className="mb-2 flex items-end justify-between">
        <div>
          <p className="text-sm font-semibold text-rice/85">Hình ảnh nội dung</p>
          <p className="mt-0.5 text-[11px] text-rice/35">
            Ảnh cho spotlight và 5 ô Arena: tải tệp lên hoặc dán URL. Tự luân phiên khi tỉnh dẫn đầu.
          </p>
        </div>
        <span className="chip text-[9px]">{media.length} ảnh</span>
      </div>

      <div className="mb-2 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cx(
            "rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-wider",
            filter === "all" ? "border-gold-400/50 bg-gold-400/15 text-gold-200" : "border-white/10 text-rice/40",
          )}
        >
          Tất cả ({uniqueLabels.length})
        </button>
        {TYPE_ORDER.filter((type) => (typeCounts[type] ?? 0) > 0).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setFilter(type)}
            className={cx(
              "rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-wider",
              TYPE_CHIP[type],
              filter === type && "ring-1 ring-gold-400/50",
            )}
          >
            {TYPE_LABEL[type]} ({typeCounts[type]})
          </button>
        ))}
      </div>

      <div className="mb-2 flex items-center gap-1.5">
        <input
          className="min-w-0 flex-1 rounded border border-white/10 bg-ink-950/60 px-2 py-1.5 text-[11px] text-rice/75 placeholder:text-rice/25 focus:border-gold-400/40 focus:outline-none"
          placeholder="Thêm nhãn mới (VD: Gốm Bát Tràng, Mắm Châu Đốc...)"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addLabel();
          }}
        />
        <select
          className="select h-[30px] w-[118px] py-0 text-[11px]"
          value={newType}
          onChange={(e) => setNewType(e.target.value as ProvinceMediaType)}
        >
          {TYPE_ORDER.filter((type) => type !== "hero").map((type) => (
            <option key={type} value={type}>
              {TYPE_LABEL[type]}
            </option>
          ))}
        </select>
        <button type="button" className="btn-secondary btn-xs shrink-0" onClick={addLabel} disabled={!newLabel.trim()}>
          Thêm
        </button>
      </div>

      <div className="scroll-thin grid max-h-[340px] gap-1.5 pr-1 sm:grid-cols-2">
        {visibleLabels.length === 0 && (
          <p className="rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-[11px] text-rice/30 sm:col-span-2">
            Chưa có mục nào cho loại này - thêm nhãn mới ở trên.
          </p>
        )}
        {visibleLabels.map((item) => {
          const { label, type } = item;
          const entry = media.find((m) => m.label === label);
          const busy = uploading === label;
          const linking = linkTarget === label;
          return (
            <div
              key={`${type}-${label}`}
              className={cx(
                "overflow-hidden rounded-lg border",
                entry ? "border-white/10 bg-white/[0.03]" : "border-dashed border-white/10 bg-ink-950/30",
              )}
            >
              <div className="flex items-center gap-2 p-2">
                <span className="flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/10 bg-ink-900">
                  {entry ? <img src={entry.url} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="h-3.5 w-3.5 text-rice/20" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-rice/75">{label}</p>
                  <span className={cx("mt-0.5 inline-block rounded border px-1 py-px text-[8px] uppercase tracking-wider", TYPE_CHIP[type])}>
                    {TYPE_LABEL[type]}
                  </span>
                </div>
                <button type="button" className="btn-secondary btn-xs shrink-0" onClick={() => pickFile(label, type)} disabled={busy}>
                  <Upload className="h-3 w-3" /> {busy ? "Đang tải..." : entry ? "Thay" : "Tải"}
                </button>
                <button
                  type="button"
                  className={cx("shrink-0 rounded-md border p-1.5 transition", linking ? "border-gold-400/40 text-gold-300" : "border-white/10 text-rice/40 hover:text-gold-300")}
                  onClick={() => {
                    setLinkTarget(linking ? null : label);
                    setLinkDraft(entry?.url.startsWith("http") ? entry.url : "");
                  }}
                  aria-label={`Dán URL ảnh cho ${label}`}
                  title="Dán URL ảnh"
                >
                  <Link2 className="h-3.5 w-3.5" />
                </button>
                {entry && (
                  <button
                    type="button"
                    className="shrink-0 rounded-md p-1.5 text-lacquer-300/60 transition hover:bg-lacquer-600/10 hover:text-lacquer-300"
                    onClick={() => onChange(media.filter((m) => m.label !== label))}
                    aria-label={`Xoá ảnh ${label}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {linking && (
                <div className="flex items-center gap-1.5 border-t border-white/[0.06] px-2 py-1.5">
                  <input
                    autoFocus
                    className="min-w-0 flex-1 rounded border border-white/10 bg-ink-950/60 px-2 py-1 text-[10px] text-rice/75 placeholder:text-rice/25 focus:border-gold-400/40 focus:outline-none"
                    value={linkDraft}
                    placeholder="https://... hoặc /uploads/..."
                    onChange={(e) => setLinkDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") applyLink(item);
                      if (e.key === "Escape") setLinkTarget(null);
                    }}
                  />
                  <button type="button" className="btn-primary btn-xs shrink-0" onClick={() => applyLink(item)}>
                    <Check className="h-3 w-3" /> Gắn
                  </button>
                </div>
              )}

              {entry && (
                <div className="grid grid-cols-2 gap-1.5 border-t border-white/[0.06] px-2 py-1.5">
                  <input
                    className="rounded border border-white/10 bg-ink-950/60 px-2 py-1 text-[10px] text-rice/70 placeholder:text-rice/25 focus:border-gold-400/30 focus:outline-none"
                    value={entry.credit}
                    placeholder="Tác giả / nguồn ảnh"
                    onChange={(e) => updateField(label, "credit", e.target.value)}
                  />
                  <input
                    className="rounded border border-white/10 bg-ink-950/60 px-2 py-1 text-[10px] text-rice/70 placeholder:text-rice/25 focus:border-gold-400/30 focus:outline-none"
                    value={entry.license}
                    placeholder="Giấy phép"
                    onChange={(e) => updateField(label, "license", e.target.value)}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
};
