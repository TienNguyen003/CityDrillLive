import { Link } from "react-router-dom";
import { Clock, FileSearch, Users } from "lucide-react";
import { DossierCover } from "./DossierCover";
import { Countdown } from "./Countdown";

const diffLabel: Record<string, string> = { easy: "Dễ", medium: "Trung bình", hard: "Khó" };
const diffClass: Record<string, string> = {
  easy: "border-emerald-400/30 bg-emerald-500/10 text-emerald-300",
  medium: "border-[#C6A36A]/30 bg-[#C6A36A]/10 text-[#C6A36A]",
  hard: "border-rose-400/30 bg-rose-500/10 text-rose-300",
};

export const CaseCard = ({ item }: { item: any }) => {
  const sealed = Boolean(item?.sealed ?? item?.locked);
  return (
    <Link to={`/detective/case/${item.slug}`} className="dc-panel group flex h-full flex-col overflow-hidden transition hover:border-[#C6A36A]/40">
      <DossierCover case={item} variant="card" className="h-40" />
      <div className="relative p-5">
        {sealed ? (
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C6A36A]/30 bg-[#C6A36A]/10 px-3 py-1 text-[11px] font-semibold text-[#C6A36A]">
            Hồ sơ chưa mở
            {item.unlock_at ? <Countdown target={item.unlock_at} /> : null}
          </div>
        ) : (
          <div className="mb-3 flex flex-wrap gap-2">
            <span className="dc-chip">{item.code}</span>
            {item.is_daily ? <span className="dc-chip !text-emerald-300 !border-emerald-400/30">Daily</span> : null}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${diffClass[item.difficulty] ?? diffClass.medium}`}>{diffLabel[item.difficulty] ?? item.difficulty}</span>
          <span className="text-[11px] text-[#8793A2]">{item.duration_minutes} phút</span>
        </div>
        <h3 className="mt-3 font-display text-lg font-semibold text-[#E8E1D5] transition group-hover:text-[#C6A36A]">{item.title}</h3>
        <p className="mt-1 text-sm text-[#C6A36A]/80">{item.subtitle}</p>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#8793A2]">{item.description}</p>
        <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-[#8793A2]">
          <span className="flex items-center gap-1"><Users className="h-3 w-3" />{item.suspectCount}</span>
          <span className="flex items-center gap-1"><FileSearch className="h-3 w-3" />{item.documentCount}</span>
          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{item.chapterCount} chặng</span>
          <span className="ml-auto text-[#C6A36A]">Xem hồ sơ →</span>
        </div>
        {!sealed && <p className="mt-3 text-[11px] text-[#C6A36A]">Lượt chơi: {item.playCount ?? 0} · Đã hoàn thành: {item.completionCount ?? 0}</p>}
      </div>
    </Link>
  );
};
