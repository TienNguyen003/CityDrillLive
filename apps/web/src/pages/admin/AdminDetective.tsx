import { useEffect, useRef, useState } from "react";
import { Plus, Save, Trash2, Eye, Archive, Upload, Copy, X, AlertTriangle, CheckCircle2 } from "lucide-react";
import { api } from "../../lib/api";

const emptyCase = {
  slug: "vu-an-moi",
  code: "CASE-NEW",
  title: "Vụ án mới",
  subtitle: "",
  description: "",
  cover_image: "",
  thumb_image: "",
  location: "",
  time_label: "",
  difficulty: "medium",
  duration_minutes: 30,
  tags: [],
  status: "draft",
  is_daily: 0,
  is_featured: 0,
  sort_order: 0,
  unlock_at: null,
  briefing: { summary: "", mission: "", location: "", timeLabel: "", hook: "" },
  victim: { name: "", role: "", bio: "" },
  chapters: [],
  suspects: [],
  documents: [],
  evidence: [],
  dialogues: {},
  board_rules: [],
  timeline: [],
  hints: [],
  verdict_rules: { culpritId: "", motiveKeywords: [], methodKeywords: [], requiredEvidenceIds: [], minEvidenceToPass: 1 },
  solution: { culpritId: "", culpritName: "", motive: "", method: "", summary: "", keyContradictions: [], evidenceExplanations: [], timelineExplanation: "" },
  scoring: { total: 1000, evidence: 250, contradictions: 200, deduction: 250, verdict: 200, method: 100 },
};

type TabId = "form" | "json";
type Validation = { ok?: boolean; errors: string[]; warnings: string[] } | null;
type ContentTab = "chapters" | "documents" | "evidence" | "suspects" | "board" | "timeline" | "hints" | "verdict";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const splitTags = (text: string) => text.split(",").map(s => s.trim()).filter(Boolean);
const labelCls = "block text-xs font-medium text-rice/55";
const inputCls = "input mt-1.5 w-full";
const DOC_TYPES = ["report","statement","message","receipt","photo","map","diary","email","transcript","note","cctv","chat","camera","testimony","interrogation","newspaper","handwriting","audio"];
const DOC_TEMPLATES = ["a4","a4-statement","photo","chat","receipt","newspaper","handwriting","audio"];
const PAGES_SEP = "\n\n---\n\n";

/** Editor danh sách trang A4: mỗi trang cách nhau bằng một dòng chỉ có `---`. */
const PagesField = ({ value, onChange, className }: { value?: string[]; onChange: (pages: string[] | undefined) => void; className?: string }) => {
  const toText = (v?: string[]) => (Array.isArray(v) ? v : []).join(PAGES_SEP);
  const [text, setText] = useState(() => toText(value));
  const focusedRef = useRef(false);
  useEffect(() => { if (!focusedRef.current) setText(toText(value)); }, [value]);
  return (
    <textarea
      value={text}
      onFocus={() => { focusedRef.current = true; }}
      onBlur={() => { focusedRef.current = false; }}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const pages = raw.split(/\n\s*---\s*\n/).map(p => p.trim()).filter(Boolean);
        onChange(pages.length ? pages : undefined);
      }}
      className={className}
      placeholder={"Trang 1...\n\n---\n\nTrang 2..."}
    />
  );
};

export const AdminDetective = () => {
  const [cases, setCases] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<any>(null);
  const [jsonText, setJsonText] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [tab, setTab] = useState<TabId>("form");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [validation, setValidation] = useState<Validation>(null);
  const [preview, setPreview] = useState<any>(null);
  const [contentTab, setContentTab] = useState<ContentTab>("chapters");

  const setDraftField = (key: string, value: any) => {
    setDraft((prev: any) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      setJsonText(JSON.stringify(next, null, 2));
      return next;
    });
    setValidation(null); setMsg(null);
  };
  const updateListItem = (key: string, index: number, patch: any) => {
    const list = Array.isArray(draft?.[key]) ? [...draft[key]] : [];
    list[index] = { ...(list[index] ?? {}), ...patch };
    setDraftField(key, list);
  };
  const removeListItem = (key: string, index: number) => {
    const list = Array.isArray(draft?.[key]) ? [...draft[key]] : [];
    list.splice(index, 1);
    setDraftField(key, list);
  };
  const addListItem = (key: string, item: any) => {
    const list = Array.isArray(draft?.[key]) ? [...draft[key]] : [];
    list.push(item);
    setDraftField(key, list);
  };
  const moveListItem = (key: string, index: number, dir: -1 | 1) => {
    const list = Array.isArray(draft?.[key]) ? [...draft[key]] : [];
    const j = index + dir;
    if (j < 0 || j >= list.length) return;
    const t = list[index]; list[index] = list[j]; list[j] = t;
    setDraftField(key, list);
  };

  // ---- Flow v2: đoạn mở đầu (intro) + menu vụ án (menu), khai theo từng vụ ----
  const updateIntro = (patch: any) => setDraftField("intro", { ...(draft?.intro || {}), ...patch });
  const updateIntroLine = (index: number, patch: any) => {
    const lines = Array.isArray(draft?.intro?.lines) ? [...draft.intro.lines] : [];
    lines[index] = { ...(lines[index] ?? {}), ...patch };
    updateIntro({ lines });
  };
  const addIntroLine = () => {
    const lines = Array.isArray(draft?.intro?.lines) ? [...draft.intro.lines] : [];
    lines.push({ speaker: "", text: "" });
    updateIntro({ lines });
  };
  const removeIntroLine = (index: number) => {
    const lines = Array.isArray(draft?.intro?.lines) ? [...draft.intro.lines] : [];
    lines.splice(index, 1);
    updateIntro({ lines });
  };
  const moveIntroLine = (index: number, dir: -1 | 1) => {
    const lines = Array.isArray(draft?.intro?.lines) ? [...draft.intro.lines] : [];
    const j = index + dir;
    if (j < 0 || j >= lines.length) return;
    const t = lines[index]; lines[index] = lines[j]; lines[j] = t;
    updateIntro({ lines });
  };
  const updateMenu = (patch: any) => setDraftField("menu", { ...(draft?.menu || {}), ...patch });
  const updateGuide = (patch: any) => updateMenu({ guide: { ...(draft?.menu?.guide || {}), ...patch } });

  const applyRecord = (c: any) => {
    const obj = clone(c ?? emptyCase);
    setDraft(obj);
    setJsonText(JSON.stringify(obj, null, 2));
    setTagsText(Array.isArray(obj.tags) ? obj.tags.join(", ") : "");
    setValidation(null);
  };

  const load = async (opts?: { selectId?: string | null; pickFirst?: boolean }) => {
    setLoading(true);
    try {
      const res = await api.get<{ cases: any[] }>("/detective/admin/cases");
      const list = res.cases ?? [];
      setCases(list);
      const want = opts?.selectId !== undefined ? opts.selectId : selectedId;
      const target = (want ? list.find((c: any) => c.id === want) : null) ?? (opts?.pickFirst ? list[0] : null);
      if (target) { setSelectedId(target.id); applyRecord(target); }
      else { setSelectedId(null); applyRecord(null); }
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load({ pickFirst: true }); }, []);

  const selectCase = (c: any) => { setSelectedId(c.id); applyRecord(c); setMsg(null); setErr(null); setTab("form"); };

  const createNew = () => {
    setSelectedId(null);
    applyRecord({ ...emptyCase, slug: `vu-an-${Date.now().toString().slice(-5)}`, code: `CASE-${Date.now().toString().slice(-3)}` });
    setMsg(null); setErr(null); setTab("form");
  };

  const updateDraft = (patch: Record<string, any>) => {
    if (!draft) return;
    const next = { ...draft, ...patch };
    setDraft(next);
    setJsonText(JSON.stringify(next, null, 2));
    setValidation(null);
    setMsg(null);
  };

  const switchTab = (next: TabId) => {
    if (next === tab) return;
    if (next === "json" && tab === "form" && draft) {
      // Đồng bộ thẻ đang gõ dở vào JSON trước khi chuyển sang editor.
      const synced = { ...draft, tags: splitTags(tagsText) };
      setDraft(synced);
      setJsonText(JSON.stringify(synced, null, 2));
      setTagsText(synced.tags.join(", "));
      setTab("json");
      return;
    }
    if (tab === "json") {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("root");
        setDraft(parsed);
        setTagsText(Array.isArray(parsed.tags) ? parsed.tags.join(", ") : "");
      } catch {
        setTab("json");
        setErr("JSON chưa hợp lệ. Hãy sửa lỗi cú pháp trước khi chuyển tab.");
        return;
      }
    }
    setTab(next);
  };

  const onJsonChange = (value: string) => {
    setJsonText(value);
    setMsg(null);
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        setDraft(parsed);
        setTagsText(Array.isArray(parsed.tags) ? parsed.tags.join(", ") : "");
        setErr(prev => (prev?.startsWith("JSON chưa hợp lệ") ? null : prev));
      }
    } catch {
      /* Giữ draft cũ cho tới khi JSON hợp lệ; lỗi sẽ hiện khi lưu/chuyển tab. */
    }
  };

  /** Tạo payload từ editor hiện tại (form dùng draft + tagsText, JSON dùng jsonText). */
  const buildPayload = (): any => {
    if (tab === "json") {
      let parsed: any;
      try { parsed = JSON.parse(jsonText); } catch { throw new Error("JSON không hợp lệ. Hãy sửa lỗi cú pháp trước khi lưu."); }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("JSON gốc phải là một object vụ án.");
      return parsed;
    }
    if (!draft) throw new Error("Chưa có dữ liệu vụ án.");
    return { ...draft, tags: splitTags(tagsText) };
  };

  const persist = async (): Promise<string> => {
    const payload = buildPayload();
    const res = selectedId
      ? await api.put<{ case: any }>(`/detective/admin/cases/${selectedId}`, payload)
      : await api.post<{ case: any }>("/detective/admin/cases", payload);
    return res.case.id as string;
  };

  const runAction = async (fn: () => Promise<void>) => {
    setSaving(true); setMsg(null); setErr(null);
    try { await fn(); }
    catch (e: any) { setErr(e.message ?? "Thao tác thất bại."); }
    finally { setSaving(false); }
  };

  const handleSave = () => runAction(async () => {
    const id = await persist();
    await load({ selectId: id });
    setMsg("Đã lưu vụ án.");
  });

  const handleValidate = () => runAction(async () => {
    const id = await persist();
    const res = await api.get<{ validation: Validation }>(`/detective/admin/cases/${id}/validation`);
    await load({ selectId: id });
    setValidation(res.validation);
    setTab("form");
  });

  const handlePreview = () => runAction(async () => {
    const id = await persist();
    const res = await api.get<{ case: any }>(`/detective/admin/cases/${id}/preview`);
    await load({ selectId: id });
    setPreview(res.case);
  });

  const handlePublish = () => runAction(async () => {
    const id = await persist();
    try {
      const res = await api.post<{ validation?: Validation }>(`/detective/admin/cases/${id}/publish`);
      await load({ selectId: id });
      if (res.validation) setValidation(res.validation);
      setMsg("Đã xuất bản vụ án.");
    } catch (e) {
      const v = await api.get<{ validation: Validation }>(`/detective/admin/cases/${id}/validation`).catch(() => null);
      await load({ selectId: id });
      if (v) setValidation(v.validation);
      throw e;
    }
  });

  const handleArchive = () => runAction(async () => {
    if (!selectedId) return;
    await api.post(`/detective/admin/cases/${selectedId}/archive`);
    await load({ selectId: selectedId });
    setMsg("Đã lưu trữ vụ án.");
  });

  const handleDuplicate = () => runAction(async () => {
    if (!selectedId) return;
    const res = await api.post<{ case: any }>(`/detective/admin/cases/${selectedId}/duplicate`);
    await load({ selectId: res.case.id });
    setMsg(`Đã tạo bản sao nháp: ${res.case.code}.`);
  });

  const handleDelete = () => {
    if (!selectedId) return;
    if (!confirm("Xóa vĩnh viễn vụ án này? Hành động không thể hoàn tác.")) return;
    void runAction(async () => {
      await api.del(`/detective/admin/cases/${selectedId}`);
      setSelectedId(null);
      await load({ selectId: null, pickFirst: true });
      setMsg("Đã xóa vụ án.");
    });
  };

  const uploadImage = async (field: "cover_image" | "thumb_image", file: File | null) => {
    if (!file) return;
    setSaving(true); setErr(null);
    try {
      const { url } = await api.upload(file);
      updateDraft({ [field]: url });
      setMsg("Đã tải ảnh lên.");
    } catch (e: any) { setErr(e.message ?? "Tải ảnh thất bại."); }
    finally { setSaving(false); }
  };

  const num = (v: string) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const selectedStatus = cases.find((c: any) => c.id === selectedId)?.status;
  const d = draft ?? emptyCase;
  const canPublish = validation ? validation.errors.length === 0 : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow mb-2">Game mới</p>
          <h1 className="font-display text-2xl font-semibold text-rice">Detective Case Room</h1>
          <p className="mt-2 text-sm text-rice/45">Quản lý vụ án, nội dung, đáp án và trạng thái xuất bản. Biểu mẫu cho thông tin chung, JSON editor cho toàn bộ nội dung game.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={createNew} className="btn-secondary"><Plus className="h-4 w-4" /> Tạo vụ án</button>
          <button onClick={() => void handleSave()} disabled={saving || !draft} className="btn-primary"><Save className="h-4 w-4" /> {saving ? "Đang lưu..." : "Lưu"}</button>
        </div>
      </div>

      {msg && <div className="rounded-xl border border-jade-400/30 bg-jade-500/10 px-4 py-3 text-sm text-jade-200">{msg}</div>}
      {err && <div className="rounded-xl border border-lacquer-500/30 bg-lacquer-600/10 px-4 py-3 text-sm text-lacquer-200">{err}</div>}

      {validation && (
        <div className={`rounded-xl border px-4 py-4 ${canPublish ? "border-jade-400/30 bg-jade-500/[0.07]" : "border-lacquer-500/30 bg-lacquer-600/[0.08]"}`}>
          <div className="flex items-center gap-2 text-sm font-medium">
            {canPublish ? <CheckCircle2 className="h-4 w-4 text-jade-300" /> : <AlertTriangle className="h-4 w-4 text-lacquer-300" />}
            <span className={canPublish ? "text-jade-200" : "text-lacquer-200"}>{canPublish ? "Nội dung đủ điều kiện xuất bản." : `Chưa thể xuất bản: ${validation.errors.length} lỗi cần sửa.`}</span>
          </div>
          {validation.errors.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-lacquer-100/90">
              {validation.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}
          {validation.warnings.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-300/80">Cảnh báo ({validation.warnings.length})</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-rice/55">
                {validation.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-rice">Danh sách vụ án</h2>
            <span className="text-xs text-rice/35">{cases.length}</span>
          </div>
          <div className="mt-4 space-y-2 overflow-auto pr-1">
            {loading ? <p className="text-sm text-rice/40">Đang tải...</p> : cases.length === 0 ? <p className="text-sm text-rice/40">Chưa có vụ án. Nhấn "Tạo vụ án" để bắt đầu.</p> : cases.map((c: any) => (
              <button key={c.id} onClick={() => selectCase(c)} className={`w-full rounded-xl border px-3 py-3 text-left transition ${selectedId === c.id ? "border-gold-400/30 bg-gold-400/[0.08]" : "border-white/[0.06] bg-white/[0.02] hover:border-gold-400/20"}`}>
                <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-rice/90">{c.code}</p><span className={`text-[10px] uppercase tracking-wider ${c.status === "published" ? "text-jade-300" : c.status === "draft" ? "text-gold-300" : c.status === "in_review" ? "text-sky-300" : "text-rice/35"}`}>{c.status}</span></div>
                <p className="mt-1 text-sm text-rice/70">{c.title}</p>
                <p className="mt-1 text-[11px] text-rice/35">{c.difficulty} · {c.suspects?.length ?? 0} nghi phạm · {c.documents?.length ?? 0} tài liệu</p>
              </button>
            ))}
          </div>
        </div>

        <div className="panel p-4 md:p-5">
          <div className="flex flex-col gap-4 border-b border-white/[0.06] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1">
              <button onClick={() => switchTab("form")} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${tab === "form" ? "bg-gold-400/15 text-gold-200" : "text-rice/50 hover:text-rice"}`}>Thông tin chung</button>
              <button onClick={() => switchTab("json")} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${tab === "json" ? "bg-gold-400/15 text-gold-200" : "text-rice/50 hover:text-rice"}`}>Nội dung nâng cao (JSON)</button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void handleValidate()} disabled={saving || !draft} className="btn-secondary btn-xs"><CheckCircle2 className="h-3.5 w-3.5" /> Kiểm tra</button>
              <button onClick={() => void handlePreview()} disabled={saving || !draft} className="btn-secondary btn-xs"><Eye className="h-3.5 w-3.5" /> Xem trước</button>
              <button onClick={() => void handlePublish()} disabled={saving || !draft} className="btn-jade btn-xs"><Upload className="h-3.5 w-3.5" /> Xuất bản</button>
              <button onClick={() => void handleArchive()} disabled={saving || !selectedId} className="btn-secondary btn-xs"><Archive className="h-3.5 w-3.5" /> Lưu trữ</button>
              <button onClick={() => void handleDuplicate()} disabled={saving || !selectedId} className="btn-secondary btn-xs"><Copy className="h-3.5 w-3.5" /> Nhân bản</button>
              <button onClick={handleDelete} disabled={saving || !selectedId} className="btn-danger btn-xs"><Trash2 className="h-3.5 w-3.5" /> Xóa</button>
            </div>
          </div>

          {tab === "form" ? (
            <div className="mt-5 space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-rice/40">
                <span className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-1">ID: {selectedId ?? "chưa lưu"}</span>
                {selectedStatus && <span className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-1">Trạng thái đã lưu: {selectedStatus}</span>}
                {selectedStatus === "published" && <a href="/detective/cases" target="_blank" rel="noreferrer" className="text-gold-300 underline">Xem trang công khai</a>}
              </div>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-300/80">Nhận diện vụ án</h3>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <label className={labelCls}>Tiêu đề
                    <input value={d.title ?? ""} onChange={e => updateDraft({ title: e.target.value })} className={inputCls} />
                  </label>
                  <label className={labelCls}>Phụ đề
                    <input value={d.subtitle ?? ""} onChange={e => updateDraft({ subtitle: e.target.value })} className={inputCls} />
                  </label>
                  <label className={labelCls}>Mã vụ án (code)
                    <input value={d.code ?? ""} onChange={e => updateDraft({ code: e.target.value })} className={inputCls} />
                  </label>
                  <label className={labelCls}>Slug (URL)
                    <input value={d.slug ?? ""} onChange={e => updateDraft({ slug: e.target.value })} className={inputCls} placeholder="can-phong-khoa-kin" />
                  </label>
                  <label className={`${labelCls} md:col-span-2`}>Mô tả ngắn (hiển thị ở thư viện)
                    <textarea value={d.description ?? ""} onChange={e => updateDraft({ description: e.target.value })} className={`${inputCls} min-h-[84px]`} />
                  </label>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-300/80">Phân loại & hiển thị</h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className={labelCls}>Độ khó
                    <select value={d.difficulty ?? "medium"} onChange={e => updateDraft({ difficulty: e.target.value })} className={inputCls}>
                      <option value="easy">Dễ</option>
                      <option value="medium">Trung bình</option>
                      <option value="hard">Khó</option>
                    </select>
                  </label>
                  <label className={labelCls}>Thời lượng (phút)
                    <input type="number" min={5} max={300} value={d.duration_minutes ?? 30} onChange={e => updateDraft({ duration_minutes: num(e.target.value) })} className={inputCls} />
                  </label>
                  <label className={`${labelCls} sm:col-span-2`}>Giờ mở hồ sơ (epoch ms; để niêm phong)
                    <input type="number" value={d.unlock_at ? String(d.unlock_at) : ""} onChange={e => { const v = e.target.value; updateDraft({ unlock_at: v && Number.isFinite(Number(v)) ? Number(v) : null }); }} className={inputCls} placeholder="ví dụ: 1767139200000" />
                  </label>
                  <label className={labelCls}>Thứ tự sắp xếp
                    <input type="number" value={d.sort_order ?? 0} onChange={e => updateDraft({ sort_order: num(e.target.value) })} className={inputCls} />
                  </label>
                  <label className={labelCls}>Trạng thái
                    <select value={d.status ?? "draft"} onChange={e => updateDraft({ status: e.target.value })} className={inputCls}>
                      <option value="draft">Bản nháp</option>
                      <option value="in_review">Chờ duyệt</option>
                      <option value="published">Xuất bản</option>
                      <option value="archived">Lưu trữ</option>
                    </select>
                  </label>
                  <label className={`${labelCls} sm:col-span-2`}>Thẻ (phân tách bằng dấu phẩy)
                    <input value={tagsText} onChange={e => setTagsText(e.target.value)} onBlur={() => updateDraft({ tags: splitTags(tagsText) })} className={inputCls} placeholder="khóa kín, thừa kế, giả mạo" />
                  </label>
                  <div className="flex items-end gap-5 sm:col-span-2">
                    <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm text-rice/75">
                      <input type="checkbox" checked={Boolean(d.is_daily)} onChange={e => updateDraft({ is_daily: e.target.checked ? 1 : 0 })} className="accent-gold-400" /> Vụ án hằng ngày
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm text-rice/75">
                      <input type="checkbox" checked={Boolean(d.is_featured)} onChange={e => updateDraft({ is_featured: e.target.checked ? 1 : 0 })} className="accent-gold-400" /> Nổi bật
                    </label>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-300/80">Bối cảnh & hình ảnh</h3>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <label className={labelCls}>Địa điểm
                    <input value={d.location ?? ""} onChange={e => updateDraft({ location: e.target.value })} className={inputCls} />
                  </label>
                  <label className={labelCls}>Mốc thời gian
                    <input value={d.time_label ?? ""} onChange={e => updateDraft({ time_label: e.target.value })} className={inputCls} />
                  </label>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {([
                    { field: "cover_image" as const, title: "Ảnh bìa" },
                    { field: "thumb_image" as const, title: "Ảnh thu nhỏ" },
                  ]).map(({ field, title }) => (
                    <div key={field} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <p className="text-xs font-medium text-rice/60">{title}</p>
                      <input value={d[field] ?? ""} onChange={e => updateDraft({ [field]: e.target.value })} className={`${inputCls} !text-xs`} placeholder="/uploads/..." />
                      <div className="mt-3 flex items-center gap-3">
                        {d[field] ? <img src={d[field]} alt={title} className="h-14 w-20 rounded-lg object-cover" /> : <div className="flex h-14 w-20 items-center justify-center rounded-lg border border-dashed border-white/10 text-[10px] text-rice/30">Chưa có ảnh</div>}
                        <label className="btn-secondary btn-xs cursor-pointer">
                          <Upload className="h-3.5 w-3.5" /> Tải ảnh
                          <input type="file" accept="image/*" className="hidden" onChange={e => { void uploadImage(field, e.target.files?.[0] ?? null); e.target.value = ""; }} />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-300/80">Đoạn mở đầu (flow 2)</h3>
                  {d.intro ? (
                    <button onClick={() => setDraftField("intro", null)} className="btn-danger btn-xs">Xóa đoạn mở đầu</button>
                  ) : (
                    <button onClick={() => updateIntro({ lines: [{ speaker: "", text: "" }] })} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5" /> Thêm đoạn mở đầu</button>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-rice/35">Chỉ áp dụng cho vụ flow 2. Vụ không khai đoạn mở đầu thì vào thẳng menu. Thiếu ảnh nền/âm thanh, trình phát vẫn chạy với nền tối và im lặng. Âm thanh chỉ phát sau khi người chơi bấm.</p>
                {d.intro ? (
                  <div className="mt-3 space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                    <div className="grid gap-3 md:grid-cols-2">
                      <label className={labelCls}>Nhãn bối cảnh (sceneLabel)
                        <input value={d.intro?.sceneLabel ?? ""} onChange={e => updateIntro({ sceneLabel: e.target.value })} className={inputCls} placeholder="Tổng đài 113 · 03/03, sáng sớm" />
                      </label>
                      <label className={labelCls}>Thời lượng mặc định mỗi câu (giây, tùy chọn)
                        <input type="number" min={0} step={0.1} value={d.intro?.lineDurationSeconds ?? ""} onChange={e => updateIntro({ lineDurationSeconds: e.target.value ? Number(e.target.value) : undefined })} className={inputCls} placeholder="Tự ước lượng theo độ dài câu" />
                      </label>
                      <label className={labelCls}>Ảnh nền toàn màn hình (1920×1080, JPG/WebP ≤ 600 KB)
                        <input value={d.intro?.backgroundImage ?? ""} onChange={e => updateIntro({ backgroundImage: e.target.value })} className={inputCls} placeholder={`/img/${d.slug || "slug"}/intro-bg.jpg`} />
                      </label>
                      <label className={labelCls}>Âm thanh (MP3 128 kbps, 30–60 giây)
                        <input value={d.intro?.audioUrl ?? ""} onChange={e => updateIntro({ audioUrl: e.target.value })} className={inputCls} placeholder={`/audio/${d.slug || "slug"}/intro.mp3`} />
                      </label>
                      <label className={labelCls}>Thời lượng âm thanh (giây, tùy chọn)
                        <input type="number" min={0} value={d.intro?.audioDurationSeconds ?? ""} onChange={e => updateIntro({ audioDurationSeconds: e.target.value ? Number(e.target.value) : undefined })} className={inputCls} placeholder="45" />
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <label className={labelCls}>Nhãn nút bắt đầu phát
                          <input value={d.intro?.startLabel ?? ""} onChange={e => updateIntro({ startLabel: e.target.value })} className={inputCls} placeholder="Bắt đầu phát" />
                        </label>
                        <label className={labelCls}>Nhãn nút bỏ qua
                          <input value={d.intro?.skipLabel ?? ""} onChange={e => updateIntro({ skipLabel: e.target.value })} className={inputCls} placeholder="Bỏ qua" />
                        </label>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-gold-200/90">Câu thoại ({d.intro?.lines?.length ?? 0})</p>
                        <button onClick={addIntroLine} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5" /> Thêm câu thoại</button>
                      </div>
                      {(d.intro?.lines || []).map((ln: any, i: number) => (
                        <div key={i} className="rounded-xl border border-white/[0.06] bg-black/10 p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-gold-200/90">Câu #{i + 1}</p>
                            <div className="flex gap-2">
                              <button onClick={() => moveIntroLine(i, -1)} className="btn-secondary btn-xs">Lên</button>
                              <button onClick={() => moveIntroLine(i, 1)} className="btn-secondary btn-xs">Xuống</button>
                              <button onClick={() => removeIntroLine(i)} className="btn-danger btn-xs">Xóa</button>
                            </div>
                          </div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>Người nói
                              <input value={ln.speaker ?? ""} onChange={e => updateIntroLine(i, { speaker: e.target.value })} className={inputCls} placeholder="Khoa" />
                            </label>
                            <label className={labelCls}>Vai trò (tùy chọn)
                              <input value={ln.role ?? ""} onChange={e => updateIntroLine(i, { role: e.target.value })} className={inputCls} />
                            </label>
                            <label className={labelCls}>Avatar URL (tùy chọn)
                              <input value={ln.avatar ?? ""} onChange={e => updateIntroLine(i, { avatar: e.target.value })} className={inputCls} placeholder="/img/..." />
                            </label>
                            <label className={labelCls}>Thời lượng câu (giây, tùy chọn)
                              <input type="number" min={0} step={0.1} value={ln.durationSeconds ?? ""} onChange={e => updateIntroLine(i, { durationSeconds: e.target.value ? Number(e.target.value) : undefined })} className={inputCls} />
                            </label>
                          </div>
                          <label className={labelCls}>Lời thoại
                            <textarea value={ln.text ?? ""} onChange={e => updateIntroLine(i, { text: e.target.value })} className={`${inputCls} min-h-[60px]`} />
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>

              <section>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-300/80">Menu vụ án (flow 2)</h3>
                  {d.menu ? (
                    <button onClick={() => setDraftField("menu", null)} className="btn-danger btn-xs">Xóa nội dung menu (dùng mặc định)</button>
                  ) : (
                    <button onClick={() => updateMenu({})} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5" /> Thêm nội dung menu</button>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-rice/35">Mọi nhãn đều tùy chọn — để trống sẽ dùng mặc định (Bắt đầu / Tiếp tục điều tra / Bắt đầu lại / Xem lại đoạn mở đầu / Thoát) và ảnh bìa vụ án. Vụ chưa có tiến độ sẽ hiện nút đầu là "Bắt đầu".</p>
                {d.menu ? (
                  <div className="mt-3 space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                    <div className="grid gap-3 md:grid-cols-2">
                      <label className={labelCls}>Ảnh bìa menu (1200×675, JPG/WebP ≤ 400 KB — thiếu thì dùng ảnh bìa vụ)
                        <input value={d.menu?.coverImage ?? ""} onChange={e => updateMenu({ coverImage: e.target.value })} className={inputCls} placeholder={`/img/${d.slug || "slug"}/menu-cover.jpg`} />
                      </label>
                      <label className={labelCls}>Tiêu đề menu (mặc định: tên vụ)
                        <input value={d.menu?.title ?? ""} onChange={e => updateMenu({ title: e.target.value })} className={inputCls} placeholder={d.title ?? ""} />
                      </label>
                      <label className={`${labelCls} md:col-span-2`}>Lời dẫn ngắn (tagline, mặc định: phụ đề vụ)
                        <input value={d.menu?.tagline ?? ""} onChange={e => updateMenu({ tagline: e.target.value })} className={inputCls} />
                      </label>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      <label className={labelCls}>Nhãn "Bắt đầu"
                        <input value={d.menu?.startLabel ?? ""} onChange={e => updateMenu({ startLabel: e.target.value })} className={inputCls} placeholder="Bắt đầu" />
                      </label>
                      <label className={labelCls}>Nhãn "Tiếp tục điều tra"
                        <input value={d.menu?.continueLabel ?? ""} onChange={e => updateMenu({ continueLabel: e.target.value })} className={inputCls} placeholder="Tiếp tục điều tra" />
                      </label>
                      <label className={labelCls}>Nhãn "Bắt đầu lại"
                        <input value={d.menu?.restartLabel ?? ""} onChange={e => updateMenu({ restartLabel: e.target.value })} className={inputCls} placeholder="Bắt đầu lại" />
                      </label>
                      <label className={labelCls}>Nhãn "Xem lại đoạn mở đầu"
                        <input value={d.menu?.replayIntroLabel ?? ""} onChange={e => updateMenu({ replayIntroLabel: e.target.value })} className={inputCls} placeholder="Xem lại đoạn mở đầu" />
                      </label>
                      <label className={labelCls}>Nhãn "Thoát"
                        <input value={d.menu?.exitLabel ?? ""} onChange={e => updateMenu({ exitLabel: e.target.value })} className={inputCls} placeholder="Thoát" />
                      </label>
                      <label className={labelCls}>Hỏi xác nhận khi bắt đầu lại
                        <input value={d.menu?.restartConfirm ?? ""} onChange={e => updateMenu({ restartConfirm: e.target.value })} className={inputCls} placeholder="Mặc định: Toàn bộ tiến độ hiện tại…" />
                      </label>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-black/10 p-3 space-y-3">
                      <p className="text-[11px] text-rice/40">Hướng dẫn chơi (để trống sẽ dùng hướng dẫn mặc định của luồng flow 2).</p>
                      <label className={labelCls}>Tiêu đề hướng dẫn
                        <input value={d.menu?.guide?.title ?? ""} onChange={e => updateGuide({ title: e.target.value })} className={inputCls} placeholder="Hướng dẫn chơi" />
                      </label>
                      <label className={labelCls}>Các bước (mỗi dòng một bước)
                        <textarea
                          value={Array.isArray(d.menu?.guide?.steps) ? d.menu.guide.steps.join("\n") : ""}
                          onChange={e => { const steps = e.target.value.split("\n").map((s: string) => s.trim()).filter(Boolean); updateMenu({ guide: { ...(d.menu?.guide || {}), steps } }); }}
                          className={`${inputCls} min-h-[110px]`}
                          placeholder={"Mở bảng điều tra...\nBấm vào thẻ tài liệu để đọc..."}
                        />
                      </label>
                    </div>
                  </div>
                ) : null}
              </section>

              <section>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-300/80">Cấu trúc nội dung</h3>
                  <button onClick={() => switchTab("json")} className="text-xs text-gold-300 underline">Mở JSON editor (nâng cao)</button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ["Chương", d.chapters?.length ?? 0],
                    ["Nghi phạm", d.suspects?.length ?? 0],
                    ["Tài liệu", d.documents?.length ?? 0],
                    ["Chứng cứ", d.evidence?.length ?? 0],
                    ["Sự kiện", d.timeline?.length ?? 0],
                    ["Luật bảng", d.board_rules?.length ?? 0],
                  ].map(([label, value]) => (
                    <div key={label as string} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-3">
                      <p className="font-display text-xl font-semibold text-rice">{value as number}</p>
                      <p className="mt-0.5 text-[11px] text-rice/40">{label as string}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1">
                  {([
                    ["chapters","Chương"],
                    ["documents","Tài liệu"],
                    ["evidence","Chứng cứ"],
                    ["suspects","Nghi phạm"],
                    ["board","Luật bảng"],
                    ["timeline","Timeline"],
                    ["hints","Gợi ý"],
                    ["verdict","Kết luận/Chấm điểm"],
                  ] as [ContentTab,string][]).map(([id,label]) => (
                    <button key={id} onClick={()=>setContentTab(id)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${contentTab===id?"bg-gold-400/15 text-gold-200":"text-rice/50 hover:text-rice"}`}>{label}</button>
                  ))}
                </div>

                <div className="mt-4 space-y-3">
                  {contentTab === "documents" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2"><p className="text-xs text-rice/45">Tài liệu/hồ sơ. Nội dung hỗ trợ xuống dòng.</p><button onClick={()=>addListItem('documents',{id:`d${(d.documents?.length??0)+1}`,title:'Tài liệu mới',type:'report',chapter:1,description:'',content:'',evidenceIds:[]})} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5"/>Thêm tài liệu</button></div>
                      {(d.documents||[]).map((doc:any, i:number)=> (
                        <div key={i} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold text-gold-200/90">Tài liệu #{i+1} <span className="text-rice/35">({doc.id||'?'})</span></p><div className="flex gap-2"><button onClick={()=>moveListItem('documents',i,-1)} className="btn-secondary btn-xs">Lên</button><button onClick={()=>moveListItem('documents',i,1)} className="btn-secondary btn-xs">Xuống</button><button onClick={()=>removeListItem('documents',i)} className="btn-danger btn-xs">Xóa</button></div></div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>ID<input value={doc.id??''} onChange={e=>updateListItem('documents',i,{id:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Tiêu đề<input value={doc.title??''} onChange={e=>updateListItem('documents',i,{title:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Loại<select value={doc.type??'report'} onChange={e=>updateListItem('documents',i,{type:e.target.value})} className={inputCls}>{DOC_TYPES.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
                            <label className={labelCls}>Chương<input type="number" value={doc.chapter??1} onChange={e=>updateListItem('documents',i,{chapter:Number(e.target.value||1)})} className={inputCls}/></label>
                          </div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>Mã hồ sơ (code)<input value={doc.code??''} onChange={e=>updateListItem('documents',i,{code:e.target.value})} className={inputCls} placeholder="CASE-006-TL01"/></label>
                            <label className={labelCls}>Mẫu trình bày (template)<select value={doc.template??''} onChange={e=>updateListItem('documents',i,{template:e.target.value||undefined})} className={inputCls}><option value="">— Tự động theo loại —</option>{DOC_TEMPLATES.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
                            <label className={labelCls}>Người khai (declarantId)<select value={doc.declarantId??''} onChange={e=>updateListItem('documents',i,{declarantId:e.target.value||undefined})} className={inputCls}><option value="">— Không / suy từ tiêu đề —</option>{[...(d.suspects||[]).map((s:any)=>({id:s.id,name:s.name})), ...(doc.declarantId && !(d.suspects||[]).some((s:any)=>s.id===doc.declarantId) ? [{id:doc.declarantId,name:doc.declarantId}] : [])].map((s:any)=><option key={s.id} value={s.id}>{s.id} · {s.name}</option>)}</select></label>
                            <label className={labelCls}>Ảnh (cho photo/card)<input value={doc.image??''} onChange={e=>updateListItem('documents',i,{image:e.target.value})} className={inputCls} placeholder="/img/case7/FINAL_LAST.png"/></label>
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <label className={labelCls}>Mô tả ngắn<input value={doc.description??''} onChange={e=>updateListItem('documents',i,{description:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Evidence IDs (phẩy)<input value={Array.isArray(doc.evidenceIds)?doc.evidenceIds.join(', '):(doc.evidenceIds??'')} onChange={e=>updateListItem('documents',i,{evidenceIds:splitTags(e.target.value)})} className={inputCls} placeholder="e1, e2"/></label>
                          </div>
                          <label className={labelCls}>Nội dung<textarea value={doc.content??''} onChange={e=>updateListItem('documents',i,{content:e.target.value})} className={`${inputCls} min-h-[140px] font-mono text-xs`} /></label>
                          <label className={labelCls}>Các trang tùy chỉnh (tùy chọn — mỗi trang cách nhau bằng dòng <code>---</code>; để trống sẽ tự chia trang)<PagesField key={`pages-${i}-${doc.id??''}`} value={doc.pages} onChange={(pages)=>updateListItem('documents',i,{pages})} className={`${inputCls} min-h-[110px] font-mono text-xs`} /></label>
                          {(doc.template === 'audio' || doc.type === 'audio' || doc.audioUrl) && (
                            <div className="grid gap-3 md:grid-cols-2">
                              <label className={labelCls}>Audio URL<input value={doc.audioUrl??''} onChange={e=>updateListItem('documents',i,{audioUrl:e.target.value})} className={inputCls} placeholder="/audio/case-id/doc.mp3"/></label>
                              <label className={labelCls}>Thời lượng (giây)<input type="number" min={0} value={doc.audioDurationSeconds??''} onChange={e=>updateListItem('documents',i,{audioDurationSeconds:e.target.value ? Number(e.target.value) : undefined})} className={inputCls} placeholder="120"/></label>
                            </div>
                          )}
                          {(doc.template === 'newspaper' || doc.type === 'newspaper' || doc.newspaper) && (
                            <div className="rounded-lg border border-white/[0.06] bg-black/10 p-3">
                              <p className="mb-2 text-[11px] text-rice/40">Báo giấy (newspaper)</p>
                              <div className="grid gap-3 md:grid-cols-3">
                                {([['masthead','Tên báo'],['issue','Số/Kỳ'],['headline','Tiêu đề lớn'],['subhead','Tiêu đề phụ'],['byline','Tác giả'],['dateline','Địa danh/Ngày']] as const).map(([k,label]) => (
                                  <label key={k} className={labelCls}>{label}<input value={doc.newspaper?.[k]??''} onChange={e=>updateListItem('documents',i,{newspaper:{...(doc.newspaper||{}), [k]:e.target.value}})} className={inputCls}/></label>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {contentTab === "evidence" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2"><p className="text-xs text-rice/45"><code>sourceExcerpt</code> phải trích nguyên văn từ nội dung tài liệu nguồn.</p><button onClick={()=>addListItem('evidence',{id:`e${(d.evidence?.length??0)+1}`,label:'Chứng cứ mới',description:'',icon:'file',sourceDocId:'',chapter:1,pointValue:10,critical:false,sourceExcerpt:''})} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5"/>Thêm chứng cứ</button></div>
                      {(d.evidence||[]).map((ev:any,i:number)=>(
                        <div key={i} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-gold-200/90">Chứng cứ #{i+1} <span className="text-rice/35">({ev.id||'?'})</span></p><div className="flex gap-2"><button onClick={()=>moveListItem('evidence',i,-1)} className="btn-secondary btn-xs">Lên</button><button onClick={()=>moveListItem('evidence',i,1)} className="btn-secondary btn-xs">Xuống</button><button onClick={()=>removeListItem('evidence',i)} className="btn-danger btn-xs">Xóa</button></div></div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>ID<input value={ev.id??''} onChange={e=>updateListItem('evidence',i,{id:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Label<input value={ev.label??''} onChange={e=>updateListItem('evidence',i,{label:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Source Doc ID<input value={ev.sourceDocId??''} onChange={e=>updateListItem('evidence',i,{sourceDocId:e.target.value})} className={inputCls} placeholder="d1"/></label>
                            <label className={labelCls}>Chương<input type="number" value={ev.chapter??1} onChange={e=>updateListItem('evidence',i,{chapter:Number(e.target.value||1)})} className={inputCls}/></label>
                          </div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>Icon<input value={ev.icon??''} onChange={e=>updateListItem('evidence',i,{icon:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Điểm<input type="number" value={ev.pointValue??0} onChange={e=>updateListItem('evidence',i,{pointValue:Number(e.target.value||0)})} className={inputCls}/></label>
                            <label className="flex items-end gap-2 pb-2 text-sm text-rice/75"><input type="checkbox" checked={!!ev.critical} onChange={e=>updateListItem('evidence',i,{critical:e.target.checked})} className="accent-gold-400"/>Quan trọng</label>
                          </div>
                          <label className={labelCls}>Mô tả<input value={ev.description??''} onChange={e=>updateListItem('evidence',i,{description:e.target.value})} className={inputCls}/></label>
                          <label className={labelCls}>Source excerpt (nguyên văn)<textarea value={ev.sourceExcerpt??''} onChange={e=>updateListItem('evidence',i,{sourceExcerpt:e.target.value})} className={`${inputCls} min-h-[90px] font-mono text-xs`} /></label>
                        </div>
                      ))}
                    </div>
                  )}

                  {contentTab === "suspects" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2"><p className="text-xs text-rice/45">Nghi phạm.</p><button onClick={()=>addListItem('suspects',{id:`s${(d.suspects?.length??0)+1}`,name:'Nghi phạm mới',age:30,role:'',avatar:'',bio:'',alibi:'',motive:'',traits:[]})} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5"/>Thêm nghi phạm</button></div>
                      {(d.suspects||[]).map((sp:any,i:number)=>(
                        <div key={i} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-gold-200/90">Nghi phạm #{i+1} <span className="text-rice/35">({sp.id||'?'})</span></p><div className="flex gap-2"><button onClick={()=>moveListItem('suspects',i,-1)} className="btn-secondary btn-xs">Lên</button><button onClick={()=>moveListItem('suspects',i,1)} className="btn-secondary btn-xs">Xuống</button><button onClick={()=>removeListItem('suspects',i)} className="btn-danger btn-xs">Xóa</button></div></div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>ID<input value={sp.id??''} onChange={e=>updateListItem('suspects',i,{id:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Tên<input value={sp.name??''} onChange={e=>updateListItem('suspects',i,{name:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Tuổi<input type="number" value={sp.age??0} onChange={e=>updateListItem('suspects',i,{age:Number(e.target.value||0)})} className={inputCls}/></label>
                            <label className={labelCls}>Vai trò<input value={sp.role??''} onChange={e=>updateListItem('suspects',i,{role:e.target.value})} className={inputCls}/></label>
                          </div>
                          <label className={labelCls}>Avatar URL<input value={sp.avatar??''} onChange={e=>updateListItem('suspects',i,{avatar:e.target.value})} className={inputCls}/></label>
                          <div className="grid gap-3 md:grid-cols-2">
                            <label className={labelCls}>Tiểu sử<textarea value={sp.bio??''} onChange={e=>updateListItem('suspects',i,{bio:e.target.value})} className={`${inputCls} min-h-[72px]`}/></label>
                            <label className={labelCls}>Alibi<textarea value={sp.alibi??''} onChange={e=>updateListItem('suspects',i,{alibi:e.target.value})} className={`${inputCls} min-h-[72px]`}/></label>
                          </div>
                          <label className={labelCls}>Động cơ<textarea value={sp.motive??''} onChange={e=>updateListItem('suspects',i,{motive:e.target.value})} className={`${inputCls} min-h-[60px]`}/></label>
                          <label className={labelCls}>Traits (phẩy)<input value={Array.isArray(sp.traits)?sp.traits.join(', '):(sp.traits??'')} onChange={e=>updateListItem('suspects',i,{traits:splitTags(e.target.value)})} className={inputCls}/></label>
                        </div>
                      ))}
                    </div>
                  )}

                  {contentTab === "board" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2"><p className="text-xs text-rice/45">Luật liên kết bảng (board_rules).</p><button onClick={()=>addListItem('board_rules',{id:`r${(d.board_rules?.length??0)+1}`,a:'',b:'',explanation:'',unlockNote:'',points:10})} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5"/>Thêm luật</button></div>
                      {(d.board_rules||[]).map((r:any,i:number)=>(
                        <div key={i} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-gold-200/90">Luật #{i+1}</p><div className="flex gap-2"><button onClick={()=>removeListItem('board_rules',i)} className="btn-danger btn-xs">Xóa</button></div></div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>ID<input value={r.id??''} onChange={e=>updateListItem('board_rules',i,{id:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>A (evidence ID)<input value={r.a??''} onChange={e=>updateListItem('board_rules',i,{a:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>B (evidence ID)<input value={r.b??''} onChange={e=>updateListItem('board_rules',i,{b:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Điểm<input type="number" value={r.points??0} onChange={e=>updateListItem('board_rules',i,{points:Number(e.target.value||0)})} className={inputCls}/></label>
                          </div>
                          <label className={labelCls}>Giải thích<input value={r.explanation??''} onChange={e=>updateListItem('board_rules',i,{explanation:e.target.value})} className={inputCls}/></label>
                          <label className={labelCls}>Unlock note<input value={r.unlockNote??''} onChange={e=>updateListItem('board_rules',i,{unlockNote:e.target.value})} className={inputCls}/></label>
                        </div>
                      ))}
                    </div>
                  )}

                  {contentTab === "timeline" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2"><p className="text-xs text-rice/45">Sự kiện timeline.</p><button onClick={()=>addListItem('timeline',{id:`t${(d.timeline?.length??0)+1}`,label:'Sự kiện',time:'',order:(d.timeline?.length??0)+1,detail:''})} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5"/>Thêm sự kiện</button></div>
                      {(d.timeline||[]).map((t:any,i:number)=>(
                        <div key={i} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-gold-200/90">Sự kiện #{i+1}</p><div className="flex gap-2"><button onClick={()=>moveListItem('timeline',i,-1)} className="btn-secondary btn-xs">Lên</button><button onClick={()=>moveListItem('timeline',i,1)} className="btn-secondary btn-xs">Xuống</button><button onClick={()=>removeListItem('timeline',i)} className="btn-danger btn-xs">Xóa</button></div></div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>ID<input value={t.id??''} onChange={e=>updateListItem('timeline',i,{id:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Nhãn<input value={t.label??''} onChange={e=>updateListItem('timeline',i,{label:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Thời gian<input value={t.time??''} onChange={e=>updateListItem('timeline',i,{time:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Thứ tự<input type="number" value={t.order??(i+1)} onChange={e=>updateListItem('timeline',i,{order:Number(e.target.value||0)})} className={inputCls}/></label>
                          </div>
                          <label className={labelCls}>Chi tiết<input value={t.detail??''} onChange={e=>updateListItem('timeline',i,{detail:e.target.value})} className={inputCls}/></label>
                        </div>
                      ))}
                    </div>
                  )}

                  {contentTab === "hints" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2"><p className="text-xs text-rice/45">Gợi ý.</p><button onClick={()=>addListItem('hints',{id:`h${(d.hints?.length??0)+1}`,level:1,text:'',cost:10,chapter:1})} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5"/>Thêm gợi ý</button></div>
                      {(d.hints||[]).map((h:any,i:number)=>(
                        <div key={i} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-gold-200/90">Gợi ý #{i+1}</p><div className="flex gap-2"><button onClick={()=>removeListItem('hints',i)} className="btn-danger btn-xs">Xóa</button></div></div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>ID<input value={h.id??''} onChange={e=>updateListItem('hints',i,{id:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Level<input type="number" value={h.level??1} onChange={e=>updateListItem('hints',i,{level:Number(e.target.value||1)})} className={inputCls}/></label>
                            <label className={labelCls}>Cost<input type="number" value={h.cost??0} onChange={e=>updateListItem('hints',i,{cost:Number(e.target.value||0)})} className={inputCls}/></label>
                            <label className={labelCls}>Chương<input type="number" value={h.chapter??1} onChange={e=>updateListItem('hints',i,{chapter:Number(e.target.value||1)})} className={inputCls}/></label>
                          </div>
                          <label className={labelCls}>Nội dung<textarea value={h.text??''} onChange={e=>updateListItem('hints',i,{text:e.target.value})} className={`${inputCls} min-h-[72px]`}/></label>
                        </div>
                      ))}
                    </div>
                  )}

                  {contentTab === "chapters" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2"><p className="text-xs text-rice/45">Chương / gate / bundle. Phần gate nâng cao có thể dùng JSON editor.</p><button onClick={()=>addListItem('chapters',{id:`c${(d.chapters?.length??0)+1}`,order:(d.chapters?.length??0)+1,title:'Chương mới',objective:'',unlockNote:'',unlocks:{docIds:[],suspectIds:[],board:true,notebook:true,hints:true}})} className="btn-secondary btn-xs"><Plus className="h-3.5 w-3.5"/>Thêm chương</button></div>
                      {(d.chapters||[]).map((ch:any,i:number)=>(
                        <div key={i} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-gold-200/90">Chương #{i+1} <span className="text-rice/35">({ch.id||'?'})</span></p><div className="flex gap-2"><button onClick={()=>moveListItem('chapters',i,-1)} className="btn-secondary btn-xs">Lên</button><button onClick={()=>moveListItem('chapters',i,1)} className="btn-secondary btn-xs">Xuống</button><button onClick={()=>removeListItem('chapters',i)} className="btn-danger btn-xs">Xóa</button></div></div>
                          <div className="grid gap-3 md:grid-cols-4">
                            <label className={labelCls}>ID<input value={ch.id??''} onChange={e=>updateListItem('chapters',i,{id:e.target.value})} className={inputCls}/></label>
                            <label className={labelCls}>Thứ tự<input type="number" value={ch.order??(i+1)} onChange={e=>updateListItem('chapters',i,{order:Number(e.target.value||0)})} className={inputCls}/></label>
                            <label className={`${labelCls} md:col-span-2`}>Tiêu đề<input value={ch.title??''} onChange={e=>updateListItem('chapters',i,{title:e.target.value})} className={inputCls}/></label>
                          </div>
                          <label className={labelCls}>Mục tiêu<textarea value={ch.objective??''} onChange={e=>updateListItem('chapters',i,{objective:e.target.value})} className={`${inputCls} min-h-[60px]`}/></label>
                          <label className={labelCls}>Thông báo mở khóa<input value={ch.unlockNote??''} onChange={e=>updateListItem('chapters',i,{unlockNote:e.target.value})} className={inputCls}/></label>
                          <div className="grid gap-3 md:grid-cols-3">
                            <label className={labelCls}>Unlock doc IDs (phẩy)<input value={Array.isArray(ch.unlocks?.docIds)?ch.unlocks.docIds.join(', '):''} onChange={e=>updateListItem('chapters',i,{unlocks:{...(ch.unlocks||{}), docIds:splitTags(e.target.value)}})} className={inputCls}/></label>
                            <label className={labelCls}>Unlock suspect IDs (phẩy)<input value={Array.isArray(ch.unlocks?.suspectIds)?ch.unlocks.suspectIds.join(', '):''} onChange={e=>updateListItem('chapters',i,{unlocks:{...(ch.unlocks||{}), suspectIds:splitTags(e.target.value)}})} className={inputCls}/></label>
                            <label className={labelCls}>Gate read doc IDs (phẩy)<input value={Array.isArray(ch.gate?.readDocIds)?ch.gate.readDocIds.join(', '):''} onChange={e=>updateListItem('chapters',i,{gate:{...(ch.gate||{}), readDocIds:splitTags(e.target.value)}})} className={inputCls}/></label>
                          </div>
                          <div className="grid gap-3 md:grid-cols-4">
                            {([['board','Board'],['timeline','Timeline'],['report','Report'],['notebook','Notebook'],['hints','Gợi ý']] as const).map(([k,label])=> (
                              <label key={k} className="flex items-center gap-2 text-sm text-rice/75"><input type="checkbox" checked={!!ch.unlocks?.[k]} onChange={e=>updateListItem('chapters',i,{unlocks:{...(ch.unlocks||{}), [k]:e.target.checked}})} className="accent-gold-400"/>{label}</label>
                            ))}
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <label className={labelCls}>Briefing speaker<input value={ch.briefingLine?.speaker??''} onChange={e=>updateListItem('chapters',i,{briefingLine:{...(ch.briefingLine||{}), speaker:e.target.value}})} className={inputCls}/></label>
                            <label className={labelCls}>Briefing role<input value={ch.briefingLine?.role??''} onChange={e=>updateListItem('chapters',i,{briefingLine:{...(ch.briefingLine||{}), role:e.target.value}})} className={inputCls}/></label>
                          </div>
                          <label className={labelCls}>Briefing text<textarea value={ch.briefingLine?.text??''} onChange={e=>updateListItem('chapters',i,{briefingLine:{...(ch.briefingLine||{}), text:e.target.value}})} className={`${inputCls} min-h-[60px]`}/></label>
                          <div className="rounded-lg border border-white/[0.06] bg-black/10 p-3 space-y-3">
                            <p className="text-[11px] text-rice/40">Màn chuyển chương (transition) — để trống sẽ tự dùng unlockNote/briefingLine/objective làm lời dẫn và ảnh bìa vụ án làm nền.</p>
                            <div className="grid gap-3 md:grid-cols-2">
                              <label className={labelCls}>Tiêu đề chuyển chương<input value={ch.transition?.title??''} onChange={e=>updateListItem('chapters',i,{transition:{...(ch.transition||{}), title:e.target.value}})} className={inputCls} placeholder={ch.title??'Chương mới'}/></label>
                              <label className={labelCls}>Ảnh nền (1920×1080, JPG/WebP ≤ 500 KB)<input value={ch.transition?.backgroundImage??''} onChange={e=>updateListItem('chapters',i,{transition:{...(ch.transition||{}), backgroundImage:e.target.value}})} className={inputCls} placeholder="/img/{slug}/chapter-{id}.jpg"/></label>
                            </div>
                            <label className={labelCls}>Lời dẫn ngắn<textarea value={ch.transition?.narrative??''} onChange={e=>updateListItem('chapters',i,{transition:{...(ch.transition||{}), narrative:e.target.value}})} className={`${inputCls} min-h-[60px]`}/></label>
                            <label className={labelCls}>Nhãn nút<input value={ch.transition?.buttonLabel??''} onChange={e=>updateListItem('chapters',i,{transition:{...(ch.transition||{}), buttonLabel:e.target.value}})} className={inputCls} placeholder="Mở hồ sơ mới"/></label>
                          </div>
                          <label className={labelCls}>Gate requiredLinkRuleIds (phẩy)<input value={Array.isArray(ch.gate?.requiredLinkRuleIds)?ch.gate.requiredLinkRuleIds.join(', '):''} onChange={e=>updateListItem('chapters',i,{gate:{...(ch.gate||{}), requiredLinkRuleIds:splitTags(e.target.value)}})} className={inputCls} placeholder="b3"/></label>
                          <label className={labelCls}>File bundles (JSON mảng: id, code, label, docIds)<textarea value={JSON.stringify(ch.fileBundles ?? [], null, 2)} onChange={e=>{ try{ updateListItem('chapters',i,{fileBundles: JSON.parse(e.target.value||'[]')}); } catch{} }} className={`${inputCls} min-h-[90px] font-mono text-xs`} /></label>
                          <label className={labelCls}>Gate question/assessment (JSON object, nâng cao)<textarea value={JSON.stringify({question: ch.gate?.question, assessment: ch.gate?.assessment}, null, 2)} onChange={e=>{ try{ const v=JSON.parse(e.target.value||'{}'); updateListItem('chapters',i,{gate:{...(ch.gate||{}), ...(v.question===undefined?{}:{question:v.question}), ...(v.assessment===undefined?{}:{assessment:v.assessment})}}); } catch{} }} className={`${inputCls} min-h-[120px] font-mono text-xs`} /></label>
                        </div>
                      ))}
                    </div>
                  )}

                  {contentTab === "verdict" && (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                        <p className="text-xs font-semibold text-gold-200/90">Verdict rules</p>
                        <div className="grid gap-3 md:grid-cols-3">
                          <label className={labelCls}>Culprit ID<input value={d.verdict_rules?.culpritId??''} onChange={e=>setDraftField('verdict_rules',{...(d.verdict_rules||{}), culpritId:e.target.value})} className={inputCls}/></label>
                          <label className={labelCls}>Min evidence to pass<input type="number" value={d.verdict_rules?.minEvidenceToPass??1} onChange={e=>setDraftField('verdict_rules',{...(d.verdict_rules||{}), minEvidenceToPass:Number(e.target.value||0)})} className={inputCls}/></label>
                          <label className={labelCls}>Required evidence IDs (phẩy)<input value={Array.isArray(d.verdict_rules?.requiredEvidenceIds)?d.verdict_rules.requiredEvidenceIds.join(', '):''} onChange={e=>setDraftField('verdict_rules',{...(d.verdict_rules||{}), requiredEvidenceIds:splitTags(e.target.value)})} className={inputCls}/></label>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          <label className={labelCls}>Motive keywords (phẩy)<input value={Array.isArray(d.verdict_rules?.motiveKeywords)?d.verdict_rules.motiveKeywords.join(', '):''} onChange={e=>setDraftField('verdict_rules',{...(d.verdict_rules||{}), motiveKeywords:splitTags(e.target.value)})} className={inputCls}/></label>
                          <label className={labelCls}>Method keywords (phẩy)<input value={Array.isArray(d.verdict_rules?.methodKeywords)?d.verdict_rules.methodKeywords.join(', '):''} onChange={e=>setDraftField('verdict_rules',{...(d.verdict_rules||{}), methodKeywords:splitTags(e.target.value)})} className={inputCls}/></label>
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                        <p className="text-xs font-semibold text-gold-200/90">Lời giải</p>
                        <div className="grid gap-3 md:grid-cols-2">
                          <label className={labelCls}>Culprit ID<input value={d.solution?.culpritId??''} onChange={e=>setDraftField('solution',{...(d.solution||{}), culpritId:e.target.value})} className={inputCls}/></label>
                          <label className={labelCls}>Tên thủ phạm<input value={d.solution?.culpritName??''} onChange={e=>setDraftField('solution',{...(d.solution||{}), culpritName:e.target.value})} className={inputCls}/></label>
                        </div>
                        <label className={labelCls}>Động cơ<textarea value={d.solution?.motive??''} onChange={e=>setDraftField('solution',{...(d.solution||{}), motive:e.target.value})} className={`${inputCls} min-h-[70px]`}/></label>
                        <label className={labelCls}>Cách thức<textarea value={d.solution?.method??''} onChange={e=>setDraftField('solution',{...(d.solution||{}), method:e.target.value})} className={`${inputCls} min-h-[70px]`}/></label>
                        <label className={labelCls}>Tóm tắt<textarea value={d.solution?.summary??''} onChange={e=>setDraftField('solution',{...(d.solution||{}), summary:e.target.value})} className={`${inputCls} min-h-[90px]`}/></label>
                        <label className={labelCls}>Key contradictions (mỗi dòng 1 ý)<textarea value={Array.isArray(d.solution?.keyContradictions)?d.solution.keyContradictions.join('\n'):''} onChange={e=>setDraftField('solution',{...(d.solution||{}), keyContradictions:e.target.value.split('\n').map(x=>x.trim()).filter(Boolean)})} className={`${inputCls} min-h-[90px]`}/></label>
                        <label className={labelCls}>Timeline explanation<textarea value={d.solution?.timelineExplanation??''} onChange={e=>setDraftField('solution',{...(d.solution||{}), timelineExplanation:e.target.value})} className={`${inputCls} min-h-[70px]`}/></label>
                        <p className="text-[11px] text-rice/35">evidenceExplanations / acceptedCulpritIds nâng cao: dùng JSON editor.</p>
                      </div>
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-3">
                        <p className="text-xs font-semibold text-gold-200/90">Scoring</p>
                        <div className="grid gap-3 md:grid-cols-6">
                          {(['total','evidence','contradictions','deduction','verdict','method'] as const).map(k=>(
                            <label key={k} className={labelCls}>{k}<input type="number" value={(d.scoring as any)?.[k]??0} onChange={e=>setDraftField('scoring',{...(d.scoring||{}), [k]:Number(e.target.value||0)})} className={inputCls}/></label>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          ) : (
            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-rice">Case JSON Editor</h3>
                  <p className="mt-1 text-xs text-rice/35">Chỉnh đầy đủ metadata, tài liệu, chứng cứ, hội thoại, luật chấm điểm và lời giải. JSON được đồng bộ khi hợp lệ.</p>
                </div>
                <span className="text-[11px] text-rice/35">Tự động đồng bộ khi gõ</span>
              </div>
              <textarea value={jsonText} onChange={e => onJsonChange(e.target.value)} className="textarea mt-4 min-h-[64vh] font-mono text-xs leading-6" spellCheck={false} />
            </div>
          )}
        </div>
      </div>

      {preview && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/70 p-4 md:p-8" onClick={() => setPreview(null)}>
          <div className="w-full max-w-3xl rounded-2xl border border-gold-400/20 bg-[#10151D] p-5 text-rice shadow-2xl md:p-7" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300/80">Xem trước dữ liệu công khai · {preview.code}</p>
                <h2 className="mt-2 font-display text-2xl font-semibold">{preview.title}</h2>
                <p className="mt-1 text-sm text-rice/50">{preview.subtitle}</p>
              </div>
              <button onClick={() => setPreview(null)} className="rounded-lg border border-white/10 p-2 text-rice/60 hover:text-rice"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-rice/65">{preview.description}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-[11px] text-rice/40">Nạn nhân</p><p className="mt-1 text-sm text-rice/85">{preview.victim?.name}</p><p className="text-xs text-rice/45">{preview.victim?.role}</p></div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-[11px] text-rice/40">Địa điểm</p><p className="mt-1 text-sm text-rice/85">{preview.location || "—"}</p><p className="text-xs text-rice/45">{preview.time_label || "—"}</p></div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-[11px] text-rice/40">Quy mô</p><p className="mt-1 text-sm text-rice/85">{preview.totals?.documents} tài liệu · {preview.totals?.suspects} nghi phạm</p><p className="text-xs text-rice/45">{preview.totals?.chapters} chương · {preview.totals?.evidence} chứng cứ</p></div>
            </div>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-300/80">Nghi phạm</p>
                <div className="mt-2 space-y-2">
                  {(preview.suspects ?? []).map((s: any) => <div key={s.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2"><p className="text-sm text-rice/85">{s.name}</p><p className="text-xs text-rice/40">{s.role}</p></div>)}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-300/80">Tài liệu (nội dung ẩn)</p>
                <div className="mt-2 space-y-2">
                  {(preview.documents ?? []).map((doc: any) => <div key={doc.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2"><p className="text-sm text-rice/85">{doc.title}</p><p className="text-xs text-rice/40">{doc.type} · Chương {doc.chapter} · nội dung chỉ mở khi chơi</p></div>)}
                </div>
              </div>
            </div>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-300/80">Dòng thời gian (đã xáo trộn)</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-rice/65">
                  {(preview.timeline ?? []).map((t: any) => <li key={t.id}>{t.label} <span className="text-rice/35">· {t.time}</span></li>)}
                </ol>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-300/80">Gợi ý & điểm tối đa</p>
                <p className="mt-2 text-sm text-rice/65">{(preview.hintCatalog ?? []).length} gợi ý · tối đa {preview.scoring?.total ?? 1000} điểm</p>
                <p className="mt-1 text-xs text-rice/40">Không có lời giải, luật chấm, thứ tự đúng, nội dung tài liệu hay câu trả lời thẩm vấn trong dữ liệu này.</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end"><button onClick={() => setPreview(null)} className="btn-secondary">Đóng</button></div>
          </div>
        </div>
      )}
    </div>
  );
};
