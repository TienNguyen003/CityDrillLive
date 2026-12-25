import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Image, Map, Pencil, RotateCcw, Search, Upload } from "lucide-react";
import { HERITAGE_CATEGORY_KEYS, REGION_ORDER, REGION_SHORT, getHeritageFile, heritageMediaType } from "@vlg/province-data";
import type { Province, ProvinceMediaItem, ProvinceMediaType } from "@vlg/province-data";
import { MediaEditor } from "../../components/admin/MediaEditor";
import { api, errorMessage } from "../../lib/api";
import { useApiQuery } from "../../lib/hooks";
import { useToast } from "../../components/ui/Toast";
import { AdminPageHeader } from "../../components/admin/AdminPage";
import { Modal } from "../../components/ui/Modal";
import { ColorField, FormRow, SelectField, TagListField, TextField, TextareaField } from "../../components/ui/Form";
import { EmptyState, ErrorBlock, LoadingBlock } from "../../components/ui/Misc";
import { ProvinceCrest, ProvinceScene } from "../../game/province/ProvinceArt";
import { cx } from "../../lib/cx";

const MOTIFS = ["lake", "mountain", "beach", "delta", "temple", "cave", "forest", "city", "river", "island", "port", "waterfall", "highland", "pagoda"] as const;
const MOTIF_LABEL: Record<string, string> = {
  lake: "Hồ nước",
  mountain: "Núi",
  beach: "Biển",
  delta: "Đồng bằng",
  temple: "Đền/Tháp",
  cave: "Hang động",
  forest: "Rừng",
  city: "Đô thị",
  river: "Sông",
  island: "Đảo",
  port: "Cảng",
  waterfall: "Thác nước",
  highland: "Cao nguyên",
  pagoda: "Chùa",
};

interface EditState {
  id: string;
  name: string;
  region: string;
  historical_region: string;
  short_description: string;
  primary_color: string;
  secondary_color: string;
  motif: string;
  hero_image: string | null;
  thumbnail: string | null;
  landmarks: string[];
  local_foods: string[];
  specialties: string[];
  culture: string[];
  festivals: string[];
  slogans: string[];
  aliases: string[];
  media: ProvinceMediaItem[];
}

/** Nhãn di sản (JSON) để MediaEditor cũng gắn ảnh được cho các mục chưa nằm trong nội dung tỉnh. */
const heritageLabels = (provinceId: string): Array<{ label: string; type: ProvinceMediaType }> => {
  const file = getHeritageFile(provinceId);
  if (!file) return [];
  return HERITAGE_CATEGORY_KEYS.flatMap((category) =>
    file.heritage[category].map((item) => ({ label: item.name, type: heritageMediaType(category) })),
  );
};

const toEdit = (p: Province): EditState => ({
  id: p.id,
  name: p.name,
  region: p.region,
  historical_region: p.historical_region,
  short_description: p.short_description,
  primary_color: p.primary_color,
  secondary_color: p.secondary_color,
  motif: p.motif,
  hero_image: p.hero_image,
  thumbnail: p.thumbnail,
  landmarks: [...p.landmarks],
  local_foods: [...p.local_foods],
  specialties: [...(p.specialties ?? p.local_foods)],
  culture: [...p.culture],
  festivals: [...p.festivals],
  slogans: [...p.slogans],
  aliases: [...p.aliases],
  media: [...(p.media ?? [])],
});

export const AdminProvinces = () => {
  const toast = useToast();
  const query = useApiQuery<{ provinces: Province[]; total: number }>("/provinces");
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState<string>("all");
  const [editing, setEditing] = useState<EditState | null>(null);
  const [original, setOriginal] = useState<Province | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const heroInput = useRef<HTMLInputElement>(null);
  const thumbInput = useRef<HTMLInputElement>(null);

  const provinces = query.data?.provinces ?? [];
  const previewProvince: Province | null =
    editing && original
      ? {
          ...original,
          name: editing.name,
          region: editing.region as Province["region"],
          historical_region: editing.historical_region as Province["historical_region"],
          short_description: editing.short_description,
          primary_color: editing.primary_color,
          secondary_color: editing.secondary_color,
          motif: editing.motif as Province["motif"],
          hero_image: editing.hero_image,
          thumbnail: editing.thumbnail,
          landmarks: editing.landmarks,
          local_foods: editing.local_foods,
          specialties: editing.specialties,
          culture: editing.culture,
          festivals: editing.festivals,
          slogans: editing.slogans,
          aliases: editing.aliases,
          media: editing.media,
        }
      : null;
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return provinces
      .filter((p) => region === "all" || p.region === region)
      .filter((p) => !term || p.name.toLowerCase().includes(term) || p.aliases.some((a) => a.toLowerCase().includes(term)));
  }, [provinces, search, region]);

  const openEditor = (p: Province) => {
    setOriginal(p);
    setEditing(toEdit(p));
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await api.put(`/provinces/${editing.id}`, {
        name: editing.name,
        region: editing.region,
        historical_region: editing.historical_region,
        short_description: editing.short_description,
        primary_color: editing.primary_color,
        secondary_color: editing.secondary_color,
        motif: editing.motif,
        hero_image: editing.hero_image,
        thumbnail: editing.thumbnail,
        landmarks: editing.landmarks,
        local_foods: editing.local_foods,
        specialties: editing.specialties,
        culture: editing.culture,
        festivals: editing.festivals,
        slogans: editing.slogans,
        aliases: editing.aliases,
        media: editing.media,
      });
      toast.success("Đã lưu tỉnh thành", editing.name);
      setEditing(null);
      query.refetch();
    } catch (error) {
      toast.error("Không lưu được", errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!editing) return;
    setConfirmReset(false);
    setSaving(true);
    try {
      const result = await api.post<{ province: Province }>(`/provinces/${editing.id}/reset`);
      toast.success("Đã khôi phục dữ liệu gốc", result.province.name);
      setEditing(toEdit(result.province));
      setOriginal(result.province);
      query.refetch();
    } catch (error) {
      toast.error("Không khôi phục được", errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const uploadImage = async (file: File, field: "hero_image" | "thumbnail") => {
    setUploading(field);
    try {
      const { url } = await api.upload(file);
      setEditing((prev) => (prev ? { ...prev, [field]: url } : prev));
      toast.success("Đã tải ảnh lên", url);
    } catch (error) {
      toast.error("Tải ảnh thất bại", errorMessage(error));
    } finally {
      setUploading(null);
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="Dữ liệu lịch sử"
        title="Quản lý 63 tỉnh thành"
        description="63 đơn vị hành chính cấp tỉnh trước sáp nhập 2025 (58 tỉnh + 5 thành phố trực thuộc trung ương). Chỉnh nội dung, màu sắc và hình ảnh hiển thị trong game."
        actions={
          <>
            <span className="chip-gold">{provinces.length}/63 đơn vị</span>
            <Link to="/admin/content" className="btn-secondary btn-xs">
              <Map className="h-3.5 w-3.5" /> Thư viện nội dung
            </Link>
          </>
        }
      />

      <div className="panel mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rice/25" />
          <input
            className="input h-9 pl-9 text-xs"
            placeholder="Tìm theo tên hoặc từ khoá ủng hộ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1">
          <FilterChip active={region === "all"} onClick={() => setRegion("all")}>
            Tất cả
          </FilterChip>
          {REGION_ORDER.map((r) => (
            <FilterChip key={r} active={region === r} onClick={() => setRegion(r)}>
              {REGION_SHORT[r]}
            </FilterChip>
          ))}
        </div>
      </div>

      {query.error ? (
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      ) : query.loading && !provinces.length ? (
        <div className="panel">
          <LoadingBlock />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Map className="h-7 w-7" />} title="Không có tỉnh phù hợp" description="Thử từ khoá khác hoặc bỏ bộ lọc vùng." />
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => openEditor(p)}
              className="panel-hover group flex items-center gap-3 rounded-xl p-3 text-left"
            >
              <ProvinceCrest province={p} className="h-12 w-12 shrink-0" showName={false} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-rice/85">{p.name}</p>
                  {p.type === "city" && <span className="shrink-0 rounded border border-jade-400/25 bg-jade-500/10 px-1 py-0.5 text-[8px] uppercase text-jade-300">TP</span>}
                </div>
                <p className="truncate text-[10px] text-rice/30">
                  {REGION_SHORT[p.region]} · {p.aliases.slice(0, 3).join(", ")}
                </p>
              </div>
              <Pencil className="h-3.5 w-3.5 shrink-0 text-rice/20 transition group-hover:text-gold-300" />
            </button>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Chỉnh sửa · ${original?.name ?? editing.name}` : ""}
        description="Thay đổi áp dụng ngay cho sân khấu Vietnam Battle và spotlight."
        size="xl"
        footer={
          <>
            <button type="button" className="btn-danger mr-auto" onClick={() => setConfirmReset(true)} disabled={saving}>
              <RotateCcw className="h-3.5 w-3.5" /> Khôi phục gốc
            </button>
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)} disabled={saving}>
              Huỷ
            </button>
            <button type="button" className="btn-primary" onClick={() => void save()} disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </>
        }
      >
        {editing && original && (
          <div>
            <div className="relative mb-5 h-[150px] overflow-hidden rounded-xl border border-white/10">
              <ProvinceScene province={previewProvince ?? original} />
              <div className="absolute inset-0 bg-gradient-to-r from-ink-950/80 via-transparent to-transparent" />
              <div className="absolute inset-y-0 left-4 flex items-center gap-3">
                <ProvinceCrest province={previewProvince ?? original} className="h-20 w-20" showName={false} />
                <div>
                  <p className="font-display text-xl font-semibold text-rice">{editing.name}</p>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-rice/40">{editing.region}</p>
                </div>
              </div>
              <span className="absolute right-3 top-3 chip text-[9px]">Xem trước</span>
            </div>

            <FormRow>
              <TextField label="Tên hiển thị" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={80} />
              <SelectField label="Vùng địa lý" value={editing.region} onChange={(e) => setEditing({ ...editing, region: e.target.value })}>
                {REGION_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Miền lịch sử"
                value={editing.historical_region}
                onChange={(e) => setEditing({ ...editing, historical_region: e.target.value })}
              >
                {["Bắc Bộ", "Trung Bộ", "Nam Bộ"].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </SelectField>
              <SelectField label="Motif hình nền" value={editing.motif} onChange={(e) => setEditing({ ...editing, motif: e.target.value })}>
                {MOTIFS.map((m) => (
                  <option key={m} value={m}>
                    {MOTIF_LABEL[m] ?? m}
                  </option>
                ))}
              </SelectField>
            </FormRow>

            <TextareaField
              className="mt-4"
              label="Mô tả ngắn"
              value={editing.short_description}
              onChange={(e) => setEditing({ ...editing, short_description: e.target.value })}
              maxLength={800}
            />

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <ColorField label="Màu chính" value={editing.primary_color} onChange={(v) => setEditing({ ...editing, primary_color: v })} />
              <ColorField label="Màu phụ" value={editing.secondary_color} onChange={(v) => setEditing({ ...editing, secondary_color: v })} />
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <AssetField
                label="Hero image"
                value={editing.hero_image}
                busy={uploading === "hero_image"}
                onPick={() => heroInput.current?.click()}
                onClear={() => setEditing({ ...editing, hero_image: null })}
              />
              <AssetField
                label="Thumbnail"
                value={editing.thumbnail}
                busy={uploading === "thumbnail"}
                onPick={() => thumbInput.current?.click()}
                onClear={() => setEditing({ ...editing, thumbnail: null })}
              />
              <input
                ref={heroInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadImage(file, "hero_image");
                  e.target.value = "";
                }}
              />
              <input
                ref={thumbInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadImage(file, "thumbnail");
                  e.target.value = "";
                }}
              />
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <label className="block">
                <span className="label">Hero image - dán URL</span>
                <input
                  className="input h-9 text-xs"
                  value={editing.hero_image ?? ""}
                  onChange={(e) => setEditing({ ...editing, hero_image: e.target.value.trim() ? e.target.value : null })}
                  placeholder="https://... hoặc /uploads/..."
                />
              </label>
              <label className="block">
                <span className="label">Thumbnail - dán URL</span>
                <input
                  className="input h-9 text-xs"
                  value={editing.thumbnail ?? ""}
                  onChange={(e) => setEditing({ ...editing, thumbnail: e.target.value.trim() ? e.target.value : null })}
                  placeholder="https://... hoặc /uploads/..."
                />
              </label>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <TagListField label="Địa danh nổi bật" values={editing.landmarks} onChange={(v) => setEditing({ ...editing, landmarks: v })} max={12} />
              <TagListField label="Món ăn địa phương" values={editing.local_foods} onChange={(v) => setEditing({ ...editing, local_foods: v })} max={12} />
              <TagListField label="Đặc sản" values={editing.specialties} onChange={(v) => setEditing({ ...editing, specialties: v })} max={12} hint="Hiển thị ở ô Đặc sản và trong danh sách gắn ảnh bên dưới." />
              <TagListField label="Văn hoá" values={editing.culture} onChange={(v) => setEditing({ ...editing, culture: v })} max={12} />
              <TagListField label="Lễ hội" values={editing.festivals} onChange={(v) => setEditing({ ...editing, festivals: v })} max={12} />
              <TagListField label="Khẩu hiệu" values={editing.slogans} onChange={(v) => setEditing({ ...editing, slogans: v })} max={6} />
              <TagListField
                label="Từ khoá ủng hộ (aliases)"
                values={editing.aliases}
                onChange={(v) => setEditing({ ...editing, aliases: v })}
                max={30}
                hint="Dùng cho bình luận khán giả và tìm kiếm."
              />
            </div>

            <div className="mt-6 border-t border-white/[0.06] pt-5">
              <MediaEditor
                labels={[
                  ...editing.landmarks.map((label) => ({ label, type: "landmark" as const })),
                  ...editing.local_foods.map((label) => ({ label, type: "food" as const })),
                  ...editing.culture.map((label) => ({ label, type: "culture" as const })),
                  ...editing.festivals.map((label) => ({ label, type: "festival" as const })),
                  ...editing.specialties.map((label) => ({ label, type: "specialty" as const })),
                  ...heritageLabels(editing.id),
                ]}
                media={editing.media}
                onChange={(media) => setEditing({ ...editing, media })}
              />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Khôi phục dữ liệu gốc?"
        size="sm"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setConfirmReset(false)}>
              Huỷ
            </button>
            <button type="button" className="btn-danger" onClick={() => void reset()}>
              Khôi phục
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-rice/60">
          Mọi chỉnh sửa thủ công của <strong className="text-rice">{editing?.name}</strong> (nội dung, màu sắc, ảnh) sẽ được thay bằng dữ liệu từ bộ 63 đơn vị lịch sử.
        </p>
      </Modal>
    </div>
  );
};

const FilterChip = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className={cx(
      "rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition",
      active ? "border-gold-400/30 bg-gold-400/10 text-gold-200" : "border-white/[0.06] text-rice/35 hover:text-rice/70",
    )}
  >
    {children}
  </button>
);

const AssetField = ({
  label,
  value,
  busy,
  onPick,
  onClear,
}: {
  label: string;
  value: string | null;
  busy: boolean;
  onPick: () => void;
  onClear: () => void;
}) => (
  <div className="rounded-xl border border-white/[0.07] bg-ink-950/40 p-3">
    <div className="flex items-center justify-between">
      <span className="label !mb-0">{label}</span>
      <Image className="h-3.5 w-3.5 text-rice/25" />
    </div>
    <div className="mt-2 flex items-center gap-2">
      <div className="flex h-10 w-14 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-ink-900 text-[9px] text-rice/25">
        {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : "trống"}
      </div>
      <button type="button" className="btn-secondary btn-xs" onClick={onPick} disabled={busy}>
        <Upload className="h-3 w-3" /> {busy ? "Đang tải..." : "Tải ảnh"}
      </button>
      {value && (
        <button type="button" className="btn-ghost btn-xs" onClick={onClear} disabled={busy}>
          Xoá
        </button>
      )}
    </div>
    {value && <p className="mt-1.5 truncate text-[9px] text-rice/25">{value}</p>}
  </div>
);
