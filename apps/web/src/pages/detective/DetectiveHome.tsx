import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Gavel, Link2, Search, Shield, Trophy } from "lucide-react";
import { detectiveApi } from "../../lib/detectiveApi";
import { CaseCard } from "./CaseCard";
import { DossierCover } from "./DossierCover";

type CaseItem = any;

const diffLabel: Record<string, string> = { easy: "Dễ", medium: "Trung bình", hard: "Khó" };
const diffClass: Record<string, string> = {
  easy: "border-emerald-400/30 bg-emerald-500/10 text-emerald-300",
  medium: "border-[#C6A36A]/30 bg-[#C6A36A]/10 text-[#C6A36A]",
  hard: "border-rose-400/30 bg-rose-500/10 text-rose-300",
};

export const DetectiveHomePage = () => {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [stats, setStats] = useState<any>({ cases: 0, plays: 0, completions: 0 });
  const [leaders, setLeaders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      detectiveApi.listCases().catch(() => ({ cases: [], stats: null })),
      detectiveApi.leaderboard().catch(() => ({ entries: [] })),
    ])
      .then(([c, l]) => {
        if (!alive) return;
        setCases(c.cases ?? []);
        setStats(c.stats ?? { cases: (c.cases ?? []).length, plays: 0, completions: 0 });
        setLeaders((l.entries ?? []).slice(0, 5));
      })
      .catch(() => { if (alive) setError("Không thể tải dữ liệu phòng điều tra."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  if (loading) return <div className="detective-theme"><div className="mx-auto max-w-7xl px-5 py-16"><div className="dc-panel h-96 animate-pulse" /></div></div>;
  if (error) return <div className="detective-theme"><div className="mx-auto max-w-5xl px-5 py-16"><div className="dc-panel p-8 text-[#8793A2]">{error} <button className="text-[#C6A36A] underline" onClick={() => window.location.reload()}>Thử lại</button></div></div></div>;

  const featured = cases.find((c) => c.is_featured) ?? cases[0];
  const rest = cases.filter((c) => c.id !== featured?.id).slice(0, 6);
  const steps = [
    { icon: BookOpen, title: "01 · Tiếp cận hồ sơ", text: "Đọc hồ sơ, bối cảnh, nạn nhân và mục tiêu điều tra." },
    { icon: Link2, title: "02 · Truy tìm manh mối", text: "Mở tài liệu, thẩm vấn, thu thập chứng cứ và nối các manh mối." },
    { icon: Gavel, title: "03 · Khép lại vụ án", text: "Kiểm tra dòng thời gian, đặt kết luận và chấm điểm backend." },
  ];

  return (
    <div className="detective-theme">
      <section className="relative overflow-hidden border-b border-[#354150]">
        <div className="absolute inset-0" style={{ background: "radial-gradient(900px 500px at 20% 10%, rgba(198,163,106,0.16), transparent 60%), radial-gradient(700px 400px at 80% 0%, rgba(120,140,160,0.10), transparent 60%), linear-gradient(180deg, #10151D 0%, #0c1118 100%)" }} />
        <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: "linear-gradient(rgba(198,163,106,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(198,163,106,0.4) 1px, transparent 1px)", backgroundSize: "48px 48px" }} />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-5 py-16 md:px-8 lg:grid-cols-[1.1fr_.9fr] lg:py-24">
          <div>
            <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#C6A36A]/30 bg-[#C6A36A]/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.28em] text-[#C6A36A]">
              <Shield className="h-3.5 w-3.5" /> The Case Room
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="font-display text-4xl font-semibold leading-tight text-[#E8E1D5] md:text-6xl">
              Mỗi vụ án đều
              <span className="block text-[#C6A36A]">có một bí mật.</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-6 max-w-xl text-[15px] leading-relaxed text-[#8793A2] md:text-base">
              Bước vào phòng điều tra, đọc hồ sơ, soi chứng cứ, bắt mâu thuẫn và đưa ra kết luận của riêng bạn. Không phải đoán mò — mọi đáp án đều nằm trong chi tiết.
            </motion.p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="dc-chip">Miễn phí</span>
              <span className="dc-chip">Chơi trên trình duyệt</span>
              <span className="dc-chip">1 người chơi</span>
            </div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mt-8 flex flex-wrap gap-3">
              <Link to="/detective/cases" className="dc-btn dc-btn-primary"><Search className="h-4 w-4" /> Nhận vụ án</Link>
              <Link to="/detective/profile" className="dc-btn dc-btn-secondary"><Shield className="h-4 w-4" /> Hồ sơ thám tử</Link>
            </motion.div>
            <div className="mt-10 grid grid-cols-3 gap-4 max-w-md">
              <div className="border-l border-[#354150] pl-4">
                <div className="font-display text-2xl font-semibold text-[#C6A36A]">{stats.cases}</div>
                <div className="mt-1 text-[11px] uppercase tracking-[0.16em] text-[#8793A2]">Vụ án</div>
              </div>
              <div className="border-l border-[#354150] pl-4">
                <div className="font-display text-2xl font-semibold text-[#C6A36A]">{stats.plays}</div>
                <div className="mt-1 text-[11px] uppercase tracking-[0.16em] text-[#8793A2]">Lượt chơi</div>
              </div>
              <div className="border-l border-[#354150] pl-4">
                <div className="font-display text-2xl font-semibold text-[#C6A36A]">1000</div>
                <div className="mt-1 text-[11px] uppercase tracking-[0.16em] text-[#8793A2]">Điểm tối đa</div>
              </div>
            </div>
          </div>

          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 }} className="dc-panel relative overflow-hidden p-6 md:p-7">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C6A36A]/70 to-transparent" />
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6A36A]">Hồ sơ nổi bật</p>
            {featured ? (
              <>
                <div className="mt-4">
                  <DossierCover case={featured} variant="hero" className="h-56 md:h-64" />
                </div>
                <div className="mt-5">
                  <div className="flex items-center gap-2 text-xs text-[#8793A2]">
                    <span className="dc-chip">{featured.code}</span>
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${diffClass[featured.difficulty] ?? diffClass.medium}`}>{diffLabel[featured.difficulty] ?? featured.difficulty}</span>
                  </div>
                  <h2 className="mt-4 font-display text-3xl font-semibold text-[#E8E1D5]">{featured.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#8793A2]">{featured.subtitle}</p>
                  <p className="mt-4 text-sm leading-relaxed text-[#E8E1D5]/75 line-clamp-3">{featured.description}</p>
                  <div className="mt-6 grid grid-cols-3 gap-3">
                    <div className="dc-surface flex items-center gap-2 px-3 py-2.5 text-xs text-[#8793A2]">
                      <span>{featured.suspectCount} nghi phạm</span>
                    </div>
                    <div className="dc-surface flex items-center gap-2 px-3 py-2.5 text-xs text-[#8793A2]">
                      <span>{featured.documentCount} tài liệu</span>
                    </div>
                    <div className="dc-surface flex items-center gap-2 px-3 py-2.5 text-xs text-[#8793A2]">
                      <span>{featured.chapterCount} chặng</span>
                    </div>
                  </div>
                  <Link to={`/detective/case/${featured.slug}`} className="dc-btn dc-btn-primary mt-6 w-full justify-center">
                    Mở hồ sơ <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </>
            ) : <p className="mt-8 text-sm text-[#8793A2]">Chưa có vụ án.</p>}
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-14 md:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6A36A]">Danh sách hồ sơ</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#E8E1D5] md:text-3xl">Vụ án đang chờ điều tra</h2>
          </div>
          <Link to="/detective/cases" className="dc-btn dc-btn-ghost">Xem tất cả <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {rest.map((c: any, i: number) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
              <CaseCard item={c} />
            </motion.div>
          ))}
        </div>
      </section>

      <section className="border-y border-[#354150] bg-[#0d121a]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-14 md:px-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6A36A]">Cách chơi</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#E8E1D5]">3 bước. Một cuộc điều tra.</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {steps.map((s) => (
                <div key={s.title} className="dc-panel p-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C6A36A]/10 text-[#C6A36A]"><s.icon className="h-5 w-5" /></div>
                  <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-[#8793A2]">{s.title.split(" · ")[0]}</p>
                  <h3 className="mt-1 font-semibold text-[#E8E1D5]">{s.title.split(" · ")[1]}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#8793A2]">{s.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6A36A]">Vụ án hôm nay</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#E8E1D5]">Thử thách điều tra trong ngày</h2>
            {cases.some((c) => c.is_daily) ? (
              (() => {
                const daily = cases.find((c) => c.is_daily);
                if (!daily) return null;
                return (
                  <div className="dc-panel mt-6 p-6">
                    <div className="flex items-center gap-2"><span className="dc-chip">{daily.code}</span><span className="text-xs text-[#8793A2]">{daily.location}</span></div>
                    <h3 className="mt-3 font-display text-xl font-semibold text-[#E8E1D5]">{daily.title}</h3>
                    <p className="mt-2 max-w-xl text-sm text-[#8793A2] line-clamp-3">{daily.description}</p>
                    <Link to={`/detective/case/${daily.slug}`} className="dc-btn dc-btn-primary mt-5">Điều tra ngay <ArrowRight className="h-4 w-4" /></Link>
                  </div>
                );
              })()
            ) : <p className="mt-6 text-sm text-[#8793A2]">Chưa có vụ án hằng ngày.</p>}
            <div className="dc-panel mt-6 overflow-hidden">
              <div className="p-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8793A2]">Bảng xếp hạng</p></div>
              {leaders.length === 0 ? <p className="px-4 pb-5 text-sm text-[#8793A2]">Chưa có dữ liệu. Hãy là người đầu tiên phá án.</p> : leaders.map((e, i) => (
                <div key={e.player_id} className="flex items-center gap-3 border-t border-[#354150] px-4 py-3">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i===0?"bg-[#C6A36A] text-[#10151D]":"bg-[#222D3A] text-[#8793A2]"}`}>{i+1}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm text-[#E8E1D5]">{e.display_name}</p><p className="text-[11px] text-[#8793A2]">{e.cases_completed} vụ đã phá</p></div>
                  <span className="text-sm font-semibold text-[#C6A36A]">{e.total_score}</span>
                </div>
              ))}
              <Link to="/detective/leaderboard" className="flex items-center justify-center gap-2 border-t border-[#354150] px-4 py-3 text-xs font-semibold text-[#C6A36A] hover:bg-white/[0.02]">Xem bảng xếp hạng <Trophy className="h-3.5 w-3.5" /></Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
