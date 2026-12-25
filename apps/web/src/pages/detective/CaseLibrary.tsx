import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Filter, Search } from "lucide-react";
import { detectiveApi } from "../../lib/detectiveApi";
import { CaseCard } from "./CaseCard";

export const CaseLibraryPage = () => {
  const [cases, setCases] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [difficulty, setDifficulty] = useState("all");
  const [tag, setTag] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    detectiveApi.listCases()
      .then((r) => { if (alive) setCases(r.cases ?? []); })
      .catch(() => { if (alive) setError("Không thể tải thư viện vụ án."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const tags = useMemo(() => Array.from(new Set(cases.flatMap((c) => c.tags ?? []))), [cases]);
  const filtered = useMemo(() => cases.filter((c) => {
    if (status !== "all" && (status === "sealed") !== Boolean(c.sealed ?? c.locked)) return false;
    if (difficulty !== "all" && c.difficulty !== difficulty) return false;
    if (tag !== "all" && !(c.tags ?? []).includes(tag)) return false;
    if (q.trim()) {
      const s = `${c.title} ${c.code} ${c.description} ${c.location}`.toLowerCase();
      if (!s.includes(q.trim().toLowerCase())) return false;
    }
    return true;
  }), [cases, difficulty, tag, q, status]);

  return (
    <div className="detective-theme">
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6A36A]">Case Library</p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-[#E8E1D5] md:text-4xl">Thư viện hồ sơ</h1>
            <p className="mt-3 max-w-2xl text-sm text-[#8793A2]">Chọn một hồ sơ để bắt đầu điều tra. Mỗi vụ án có chứng cứ, lời khai và đáp án logic riêng.</p>
          </div>
          <Link to="/detective" className="dc-btn dc-btn-secondary w-fit">← Phòng điều tra</Link>
        </div>

        <div className="dc-panel mt-8 grid gap-3 p-4 md:grid-cols-[1fr_180px_180px_180px]">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8793A2]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm vụ án, mã hồ sơ, địa điểm..." className="dc-input pl-10" />
          </label>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="dc-input">
            <option value="all">Mọi độ khó</option>
            <option value="easy">Dễ</option>
            <option value="medium">Trung bình</option>
            <option value="hard">Khó</option>
          </select>
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="dc-input">
            <option value="all">Mọi thể loại</option>
            {tags.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="dc-input">
            <option value="all">Tất cả</option>
            <option value="open">Đang mở</option>
            <option value="sealed">Chỉ hồ sơ chưa mở</option>
          </select>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-[#8793A2]"><Filter className="h-3.5 w-3.5" /> {filtered.length} vụ án</div>

        {loading ? (
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{[1,2,3].map((i) => <div key={i} className="dc-panel h-72 animate-pulse" />)}</div>
        ) : error ? (
          <div className="dc-panel mt-8 p-10 text-center text-sm text-[#8793A2]">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="dc-panel mt-8 p-10 text-center text-sm text-[#8793A2]">Không tìm thấy vụ án phù hợp.</div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((c) => <CaseCard key={c.id} item={c} />)}
          </div>
        )}
      </div>
    </div>
  );
};
