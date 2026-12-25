import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, Clock, Shield, Target, Trophy } from "lucide-react";
import { detectiveApi, getDetectivePlayerId, getDetectivePlayerName } from "../../lib/detectiveApi";

export const DetectiveProfilePage = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState(getDetectivePlayerName());
  const [savingName, setSavingName] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setData(await detectiveApi.me()); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const saveName = async () => {
    setSavingName(true);
    try { await detectiveApi.updateMe(name); await load(); } finally { setSavingName(false); }
  };

  if (loading) return <div className="detective-theme"><div className="mx-auto max-w-6xl px-5 py-16"><div className="dc-panel h-72 animate-pulse" /></div></div>;

  const player = data?.player;
  const stats = data?.stats ?? {};
  const sessions = data?.sessions ?? [];

  const rank = (stats.total_score ?? 0) >= 4000 ? "Master Detective" : (stats.total_score ?? 0) >= 2000 ? "Detective" : (stats.total_score ?? 0) >= 800 ? "Investigator" : "Rookie";

  return (
    <div className="detective-theme">
      <div className="mx-auto max-w-6xl px-5 py-10 md:px-8 md:py-14">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6A36A]">Detective Profile</p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-[#E8E1D5]">Hồ sơ thám tử</h1>
            <p className="mt-2 text-sm text-[#8793A2]">Theo dõi tiến độ, điểm số và thành tích của bạn.</p>
          </div>
          <Link to="/detective/cases" className="dc-btn dc-btn-primary">Nhận vụ án mới</Link>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="dc-panel p-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#C6A36A]/10 text-[#C6A36A]"><Shield className="h-8 w-8" /></div>
            <p className="mt-4 font-display text-2xl font-semibold text-[#E8E1D5]">{player?.display_name ?? "Thám tử"}</p>
            <p className="mt-1 text-sm text-[#C6A36A]">{rank}</p>
            <p className="mt-2 text-[11px] text-[#8793A2] break-all">ID: {getDetectivePlayerId()}</p>
            <div className="dc-divider my-5" />
            <label className="block">
              <span className="mb-1.5 block text-xs text-[#8793A2]">Tên hiển thị</span>
              <input value={name} onChange={e=>setName(e.target.value)} className="dc-input" placeholder="Nhập tên thám tử" />
            </label>
            <button onClick={saveName} className="dc-btn dc-btn-secondary mt-3 w-full justify-center">{savingName?"Đang lưu...":"Lưu tên"}</button>
            <p className="mt-3 text-[11px] text-[#8793A2]">Tên được dùng cho bảng xếp hạng trên thiết bị này.</p>
          </div>

          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Stat icon={<Trophy className="h-4 w-4" />} label="Tổng điểm" value={stats.total_score ?? 0} />
              <Stat icon={<Target className="h-4 w-4" />} label="Vụ đã phá" value={stats.cases_completed ?? 0} />
              <Stat icon={<Award className="h-4 w-4" />} label="Điểm cao nhất" value={stats.best_score ?? 0} />
              <Stat icon={<Clock className="h-4 w-4" />} label="Điểm trung bình" value={Math.round(stats.avg_score ?? 0)} />
            </div>

            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Thành tích</p>
              <div className="mt-4 flex flex-wrap gap-3">
                {(stats.achievements ?? []).length === 0 ? <p className="text-sm text-[#8793A2]">Chưa có thành tích. Hãy hoàn thành vụ án đầu tiên.</p> : stats.achievements.map((a:any)=>(
                  <div key={a.id} className="rounded-xl border border-[#C6A36A]/25 bg-[#C6A36A]/[0.06] px-4 py-3">
                    <p className="text-sm font-medium text-[#E8E1D5]">{a.title}</p>
                    <p className="mt-1 text-[11px] text-[#8793A2]">{a.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Lịch sử điều tra</p>
              <div className="mt-4 space-y-3">
                {sessions.length === 0 ? <p className="text-sm text-[#8793A2]">Chưa có vụ án nào. <Link to="/detective/cases" className="text-[#C6A36A] underline">Bắt đầu điều tra</Link></p> : sessions.map((s:any)=>(
                  <Link key={s.id} to={`/detective/case/${s.case_slug}`} className="flex items-center justify-between gap-4 rounded-xl border border-[#354150] bg-[#222D3A] px-4 py-3 hover:border-[#C6A36A]/30">
                    <div>
                      <p className="text-sm font-medium text-[#E8E1D5]"><span className="text-[#C6A36A] mr-2">{s.case_code}</span>{s.case_title}</p>
                      <p className="mt-1 text-[11px] text-[#8793A2]">{s.status === "completed" ? "Đã hoàn thành" : "Đang điều tra"} · {new Date(s.updated_at).toLocaleString("vi-VN")}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-[#C6A36A]">{s.score_total ?? 0}</p>
                      <p className="text-[11px] text-[#8793A2]">điểm</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const Stat = ({icon,label,value}:{icon:any;label:string;value:number}) => (
  <div className="dc-panel p-5"><div className="flex items-center gap-2 text-[#C6A36A]">{icon}<span className="text-[11px] uppercase tracking-[0.16em] text-[#8793A2]">{label}</span></div><p className="mt-3 font-display text-3xl font-semibold text-[#E8E1D5]">{value}</p></div>
);
