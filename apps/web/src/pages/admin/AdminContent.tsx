import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, MapPin, Save, Search, Sparkles, Utensils } from "lucide-react";
import { REGION_ORDER, REGION_SHORT } from "@vlg/province-data";
import type { Province } from "@vlg/province-data";
import { api, errorMessage } from "../../lib/api";
import { useApiQuery } from "../../lib/hooks";
import { useToast } from "../../components/ui/Toast";
import { AdminPageHeader, AdminPanel } from "../../components/admin/AdminPage";
import { TagListField, TextareaField } from "../../components/ui/Form";
import { ErrorBlock, LoadingBlock } from "../../components/ui/Misc";
import { ProvinceCrest, ProvinceScene } from "../../game/province/ProvinceArt";
import { cx } from "../../lib/cx";

interface Draft {
  id: string;
  short_description: string;
  landmarks: string[];
  local_foods: string[];
  culture: string[];
  festivals: string[];
  slogans: string[];
}

const toDraft = (p: Province): Draft => ({
  id: p.id,
  short_description: p.short_description,
  landmarks: [...p.landmarks],
  local_foods: [...p.local_foods],
  culture: [...p.culture],
  festivals: [...p.festivals],
  slogans: [...p.slogans],
});

export const AdminContent = () => {
  const toast = useToast();
  const query = useApiQuery<{ provinces: Province[] }>("/provinces");
  const provinces = query.data?.provinces ?? [];
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState<string>("all");
  const [selectedId, setSelectedId] = useState("ha-noi");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const selected = provinces.find((p) => p.id === selectedId);

  useEffect(() => {
    if (selected && (!draft || draft.id !== selected.id)) {
      setDraft(toDraft(selected));
      setDirty(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return provinces
      .filter((p) => region === "all" || p.region === region)
      .filter((p) => !term || p.name.toLowerCase().includes(term));
  }, [provinces, search, region]);

  const update = (patch: Partial<Draft>) => {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
    setDirty(true);
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await api.put(`/provinces/${draft.id}`, {
        short_description: draft.short_description,
        landmarks: draft.landmarks,
        local_foods: draft.local_foods,
        culture: draft.culture,
        festivals: draft.festivals,
        slogans: draft.slogans,
      });
      toast.success("Đã lưu nội dung", selected?.name);
      setDirty(false);
      query.refetch();
    } catch (error) {
      toast.error("Không lưu được nội dung", errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="Thư viện nội dung"
        title="Nội dung spotlight tỉnh thành"
        description="Chỉnh địa danh, món ăn, văn hoá và lễ hội hiển thị khi tỉnh thành dẫn đầu trong Vietnam Battle."
        actions={
          <>
            <span className="chip-gold">
              <Sparkles className="h-3 w-3" /> Spotlight
            </span>
            <Link to="/admin/provinces" className="btn-secondary btn-xs">
              Quản lý tỉnh thành
            </Link>
          </>
        }
      />

      {query.error ? (
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      ) : query.loading && !provinces.length ? (
        <div className="panel">
          <LoadingBlock />
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
          <AdminPanel title="Chọn tỉnh thành" subtitle={`${filtered.length} kết quả`} icon={<Search className="h-4 w-4" />} bodyClassName="p-3">
            <input className="input h-9 text-xs" placeholder="Tìm tỉnh..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="mt-2 flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setRegion("all")}
                className={cx("rounded px-2 py-1 text-[10px]", region === "all" ? "bg-gold-400/15 text-gold-200" : "text-rice/35 hover:text-rice/70")}
              >
                Tất cả
              </button>
              {REGION_ORDER.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegion(r)}
                  className={cx("rounded px-2 py-1 text-[10px]", region === r ? "bg-gold-400/15 text-gold-200" : "text-rice/35 hover:text-rice/70")}
                >
                  {REGION_SHORT[r]}
                </button>
              ))}
            </div>
            <div className="scroll-thin mt-2 max-h-[520px] pr-1">
              {filtered.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (dirty && !window.confirm("Bạn có thay đổi chưa lưu. Chuyển tỉnh và bỏ thay đổi?")) return;
                    setDraft(null);
                    setSelectedId(p.id);
                  }}
                  className={cx(
                    "mb-0.5 flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition",
                    p.id === selectedId ? "border border-gold-400/20 bg-gold-400/[0.08] text-gold-200" : "border border-transparent text-rice/55 hover:bg-white/[0.03]",
                  )}
                >
                  <ProvinceCrest province={p} className="h-7 w-7 shrink-0" showName={false} />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="shrink-0 text-[9px] text-rice/25">{REGION_SHORT[p.region]}</span>
                </button>
              ))}
            </div>
          </AdminPanel>

          <div className="min-w-0">
            {selected && draft ? (
              <>
                <div className="relative mb-4 h-[230px] overflow-hidden rounded-2xl border border-gold-400/15">
                  <ProvinceScene province={selected} />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/45 to-transparent" />
                  <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="chip-gold text-[9px] uppercase tracking-[0.2em]">Spotlight</span>
                        <span className="chip text-[9px]">{selected.region}</span>
                      </div>
                      <h2 className="mt-2 truncate font-display text-3xl font-semibold text-rice">{selected.name}</h2>
                      <p className="mt-1 line-clamp-1 text-xs" style={{ color: selected.secondary_color }}>
                        {draft.slogans[0] ?? selected.short_description}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {draft.landmarks.slice(0, 3).map((l) => (
                          <span key={l} className="flex items-center gap-1 rounded-full border border-white/10 bg-ink-950/60 px-2 py-0.5 text-[9px] text-rice/55">
                            <MapPin className="h-2.5 w-2.5 text-gold-300" /> {l}
                          </span>
                        ))}
                        {draft.local_foods.slice(0, 2).map((f) => (
                          <span key={f} className="flex items-center gap-1 rounded-full border border-white/10 bg-ink-950/60 px-2 py-0.5 text-[9px] text-rice/55">
                            <Utensils className="h-2.5 w-2.5 text-gold-300" /> {f}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ProvinceCrest province={selected} className="h-24 w-24 shrink-0" showName={false} />
                  </div>
                </div>

                <AdminPanel
                  title="Nội dung hiển thị"
                  subtitle={dirty ? "Có thay đổi chưa lưu" : "Đã đồng bộ"}
                  icon={<FileText className="h-4 w-4" />}
                  actions={
                    <button type="button" className="btn-primary btn-xs" onClick={() => void save()} disabled={saving || !dirty}>
                      <Save className="h-3 w-3" /> {saving ? "Đang lưu..." : "Lưu nội dung"}
                    </button>
                  }
                >
                  <TextareaField
                    label="Mô tả ngắn"
                    value={draft.short_description}
                    onChange={(e) => update({ short_description: e.target.value })}
                    maxLength={800}
                    hint="Hiển thị ở trang chủ, thẻ tỉnh và phần giới thiệu."
                  />
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <TagListField label="Địa danh" values={draft.landmarks} onChange={(v) => update({ landmarks: v })} max={12} />
                    <TagListField label="Món ăn" values={draft.local_foods} onChange={(v) => update({ local_foods: v })} max={12} />
                    <TagListField label="Văn hoá" values={draft.culture} onChange={(v) => update({ culture: v })} max={12} />
                    <TagListField label="Lễ hội" values={draft.festivals} onChange={(v) => update({ festivals: v })} max={12} />
                    <TagListField label="Khẩu hiệu" values={draft.slogans} onChange={(v) => update({ slogans: v })} max={6} />
                  </div>
                </AdminPanel>
              </>
            ) : (
              <div className="panel">
                <LoadingBlock label="Chọn một tỉnh để xem nội dung..." />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
