import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trophy } from "lucide-react";
import { detectiveApi } from "../../lib/detectiveApi";

export const DetectiveLeaderboardPage = () => {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { detectiveApi.leaderboard().then(r=>setEntries(r.entries ?? [])).finally(()=>setLoading(false)); }, []);

  return (
    <div className="detective-theme">
      <div className="mx-auto max-w-5xl px-5 py-10 md:px-8 md:py-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6A36A]">Leaderboard</p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-[#E8E1D5]">Bảng xếp hạng thám tử</h1>
            <p className="mt-2 text-sm text-[#8793A2]">Xếp hạng dựa trên tổng điểm các vụ án đã hoàn thành (tính phía server).</p>
          </div>
          <Link to="/detective" className="dc-btn dc-btn-secondary">← Phòng điều tra</Link>
        </div>

        <div className="dc-panel mt-8 overflow-hidden">
          <div className="grid grid-cols-[60px_1fr_120px_120px] gap-3 border-b border-[#354150] px-5 py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8793A2]">
            <span>#</span><span>Thám tử</span><span className="text-right">Vụ đã phá</span><span className="text-right">Tổng điểm</span>
          </div>
          {loading ? <div className="p-8 text-sm text-[#8793A2]">Đang tải...</div> : entries.length === 0 ? <div className="p-8 text-sm text-[#8793A2]">Chưa có dữ liệu.</div> : entries.map((e:any, i:number)=>(
            <div key={e.player_id} className="grid grid-cols-[60px_1fr_120px_120px] gap-3 border-b border-[#354150] px-5 py-4 last:border-0 items-center">
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${i===0?"bg-[#C6A36A] text-[#10151D]":"bg-[#222D3A] text-[#8793A2]"}`}>{i+1}</span>
              <div className="min-w-0"><p className="truncate text-sm font-medium text-[#E8E1D5]">{e.display_name}</p><p className="text-[11px] text-[#8793A2]">Hoạt động: {new Date(e.last_seen_at).toLocaleDateString("vi-VN")}</p></div>
              <span className="text-right text-sm text-[#8793A2]">{e.cases_completed}</span>
              <span className="text-right text-sm font-semibold text-[#C6A36A]">{e.total_score}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 dc-surface p-4 text-sm text-[#8793A2] flex items-start gap-3"><Trophy className="h-4 w-4 text-[#C6A36A] mt-0.5" /><p>Điểm được tính phía server khi nộp kết luận. Mỗi tài khoản thám tử gắn với trình duyệt hiện tại (local profile), phù hợp cho MVP không có đăng nhập người chơi.</p></div>
      </div>
    </div>
  );
};
