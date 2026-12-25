import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Crosshair,
  Flame,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Send,
  Share2,
  ShieldPlus,
  Sparkles,
  Trophy,
  UserPlus,
  Zap,
} from "lucide-react";
import { ARENA_SKILLS, formatDuration, formatNumber } from "@vlg/shared";
import type { ArenaSkillDef, ArenaSkillId, ArenaSnapshot, TeamSide, ViewerRank, ViewerRankDef } from "@vlg/shared";
import type { AdminUser } from "../../lib/adminAuth";
import { api, errorMessage } from "../../lib/api";
import { useApiQuery } from "../../lib/hooks";
import { cx } from "../../lib/cx";
import { RankChip } from "./arenaUi";

interface ArenaCatalog {
  provinces: Array<{ id: string; name: string; region: string; primaryColor: string; secondaryColor: string; aliases: string[] }>;
  categories: Array<{ id: string; label: string }>;
  skills: ArenaSkillDef[];
  ranks: ViewerRankDef[];
}

interface ViewerRow {
  viewerId: string;
  name: string;
  giftTotal: number;
  rank: ViewerRank;
}

const SKILL_ICON: Record<ArenaSkillId, typeof Lock> = {
  lockdown: Lock,
  blitz: Zap,
  ambush: Crosshair,
  reinforce: ShieldPlus,
  rally: Flame,
};

export const ArenaControls = ({
  snapshot,
  user,
  onSnapshot,
}: {
  snapshot: ArenaSnapshot;
  user: AdminUser | null;
  onSnapshot: (snapshot: ArenaSnapshot) => void;
}) => {
  const catalog = useApiQuery<ArenaCatalog>("/arena/catalog");
  const leaderboard = useApiQuery<{ viewers: ViewerRow[] }>("/arena/viewers?limit=5");
  const [startA, setStartA] = useState("ha-noi");
  const [startB, setStartB] = useState("ho-chi-minh");
  const [durationMin, setDurationMin] = useState(10);
  const [side, setSide] = useState<TeamSide>("A");
  const [tile, setTile] = useState(0);
  const [comment, setComment] = useState("");
  const [giftTier, setGiftTier] = useState<1 | 2 | 3 | 4>(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [statusLine, setStatusLine] = useState("Sẵn sàng.");

  const provinces = catalog.data?.provinces ?? [];
  const skills = catalog.data?.skills ?? ARENA_SKILLS;
  const running = snapshot.status === "running";
  const canControl = !!user;

  const post = async <T,>(key: string, path: string, body?: unknown): Promise<T | null> => {
    setBusy(key);
    try {
      return await api.post<T>(path, body);
    } catch (error) {
      setStatusLine(errorMessage(error));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const refresh = async (): Promise<void> => {
    try {
      onSnapshot(await api.get<ArenaSnapshot>("/arena/state"));
    } catch {
      /* bỏ qua */
    }
  };

  const start = async () => {
    if (startA === startB) {
      setStatusLine("Hai đội phải là hai tỉnh khác nhau.");
      return;
    }
    const result = await post<ArenaSnapshot>("start", "/arena/start", {
      provinceA: startA,
      provinceB: startB,
      durationSec: durationMin * 60,
    });
    if (result) {
      onSnapshot(result);
      setStatusLine(`Đã bắt đầu: ${result.teamA?.provinceId} vs ${result.teamB?.provinceId}`);
    }
  };

  const togglePause = async () => {
    const result = await post<ArenaSnapshot>("pause", running ? "/arena/pause" : "/arena/resume");
    if (result) onSnapshot(result);
  };

  const reset = async () => {
    if (!window.confirm("Đặt lại trận Arena hiện tại?")) return;
    const result = await post<ArenaSnapshot>("reset", "/arena/reset");
    if (result) onSnapshot(result);
  };

  const mock = async (payload: Record<string, unknown>, label: string) => {
    const result = await post<{ ok: boolean }>("mock", "/arena/mock", {
      side,
      tileIndex: tile,
      viewerName: "Streamer test",
      ...payload,
    });
    if (result?.ok) {
      setStatusLine(`${label} → đội ${side}, ô ${tile + 1}`);
      await refresh();
    }
  };

  const useSkill = async (skillId: ArenaSkillId) => {
    const result = await post<unknown>(`skill-${skillId}`, "/arena/skill", { side, skillId, tileIndex: tile });
    if (result) {
      setStatusLine(`Đã dùng ${skills.find((s) => s.id === skillId)?.name ?? skillId} cho đội ${side}.`);
      await refresh();
    }
  };

  return (
    <div className="panel mt-5 px-4 py-4">
      {!snapshot.matchId ? (
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip-gold">
              <Sparkles className="h-3 w-3" /> TRẬN MỚI
            </span>
            <span className="text-[11px] text-rice/35">Chọn hai tỉnh thành đối đầu - mặc định Hà Nội vs TP.HCM.</span>
          </div>
          {canControl ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Select value={startA} onChange={setStartA} items={provinces} placeholder="Đội A" />
              <span className="font-display text-xs text-gold-300">VS</span>
              <Select value={startB} onChange={setStartB} items={provinces} placeholder="Đội B" />
              <select className="select !w-[130px]" value={durationMin} onChange={(event) => setDurationMin(Number(event.target.value))}>
                {[5, 10, 15, 20].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} phút
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => void start()} disabled={busy !== null} className="btn-primary btn-xs">
                <Play className="h-3 w-3" /> Bắt đầu trận
              </button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-rice/40">
              <Link to="/admin/login" className="text-gold-300 underline-offset-2 hover:underline">
                Đăng nhập quản trị
              </Link>{" "}
              để bắt đầu trận. Sân khấu vẫn hiển thị công khai khi trận chạy.
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cx("chip", running ? "chip-red" : "chip-gold")}>
              {running ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lacquer-400" /> : <Pause className="h-3 w-3" />}
              {running ? "ĐANG CHẠY" : snapshot.status === "finished" ? "KẾT THÚC" : "TẠM DỪNG"}
            </span>
            <span className="text-[11px] text-rice/40">
              {formatDuration(snapshot.elapsedSec)} / {formatDuration(snapshot.durationSec)} · {snapshot.phase}
            </span>
            {canControl && (
              <>
                <button type="button" onClick={() => void togglePause()} disabled={busy !== null || snapshot.status === "finished"} className="btn-secondary btn-xs">
                  {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {running ? "Tạm dừng" : "Tiếp tục"}
                </button>
                <button type="button" onClick={() => void reset()} disabled={busy !== null} className="btn-secondary btn-xs">
                  <RotateCcw className="h-3 w-3" /> Đặt lại
                </button>
              </>
            )}
            <span className="ml-auto text-[10px] text-rice/30">{statusLine}</span>
          </div>

          {canControl && (
            <>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2">
                <span className="mr-1 text-[9px] font-bold uppercase tracking-[0.2em] text-rice/30">Bơm sự kiện</span>
                <SidePicker side={side} onChange={setSide} />
                <div className="flex items-center gap-1">
                  {[0, 1, 2, 3, 4].map((index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setTile(index)}
                      className={cx(
                        "h-6 w-6 rounded-md border text-[10px] font-bold",
                        tile === index ? "border-gold-400/50 bg-gold-400/15 text-gold-200" : "border-white/10 text-rice/40",
                      )}
                    >
                      {index + 1}
                    </button>
                  ))}
                </div>
                <input
                  className="input !h-7 !w-[180px] !py-1 text-xs"
                  placeholder="Bình luận: HN 3…"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void mock({ action: "comment", comment: comment.trim() || undefined }, "Comment");
                  }}
                />
                <button type="button" className="btn-secondary btn-xs" onClick={() => void mock({ action: "comment", comment: comment.trim() || undefined }, "Comment")}>
                  <Send className="h-3 w-3" /> Gửi
                </button>
                <button type="button" className="btn-secondary btn-xs" onClick={() => void mock({ action: "like", likeCount: 10 }, "Like ×10")}>
                  <Heart className="h-3 w-3" /> Like
                </button>
                <button type="button" className="btn-secondary btn-xs" onClick={() => void mock({ action: "follow" }, "Theo dõi")}>
                  <UserPlus className="h-3 w-3" /> Theo dõi
                </button>
                <button type="button" className="btn-secondary btn-xs" onClick={() => void mock({ action: "share" }, "Chia sẻ")}>
                  <Share2 className="h-3 w-3" /> Chia sẻ
                </button>
                <select className="select !h-7 !w-[96px] !py-1 text-xs" value={giftTier} onChange={(event) => setGiftTier(Number(event.target.value) as 1 | 2 | 3 | 4)}>
                  {[1, 2, 3, 4].map((tier) => (
                    <option key={tier} value={tier}>
                      Quà bậc {tier}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn-secondary btn-xs" onClick={() => void mock({ action: "gift", giftTier, giftCount: 1 }, `Quà bậc ${giftTier}`)}>
                  <Gift className="h-3 w-3" /> Tặng quà
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2">
                <span className="mr-1 text-[9px] font-bold uppercase tracking-[0.2em] text-rice/30">Kỹ năng</span>
                {skills
                  .filter((skill) => skill.id !== "rally")
                  .map((skill) => {
                    const Icon = SKILL_ICON[skill.id];
                    return (
                      <button key={skill.id} type="button" title={skill.description} className="btn-secondary btn-xs" onClick={() => void useSkill(skill.id)}>
                        <Icon className="h-3 w-3" /> {skill.name}
                      </button>
                    );
                  })}
                <button type="button" title="Tổng lực: x2 lực 15 giây khi thanh cộng đồng đầy" className="btn-secondary btn-xs" onClick={() => void useSkill("rally")}>
                  <Flame className="h-3 w-3" /> Tổng lực
                </button>
              </div>
            </>
          )}
        </>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2">
        <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-rice/30">
          <Trophy className="h-3 w-3 text-gold-400/60" /> Bảng danh hiệu tích luỹ
        </span>
        {leaderboard.data?.viewers.length ? (
          leaderboard.data.viewers.map((viewer, index) => (
            <span key={viewer.viewerId} className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.02] px-2 py-0.5 text-[10px] text-rice/55">
              <span className="font-bold text-rice/30">{index + 1}</span>
              {viewer.name}
              <RankChip rank={viewer.rank} compact />
              <span className="tabular text-gold-300/80">{formatNumber(viewer.giftTotal)}</span>
            </span>
          ))
        ) : (
          <span className="text-[10px] text-rice/25">Chưa có người ủng hộ nào.</span>
        )}
      </div>
    </div>
  );
};

const Select = ({
  value,
  onChange,
  items,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  items: ArenaCatalog["provinces"];
  placeholder: string;
}) => (
  <select className="select !w-[220px]" value={value} onChange={(event) => onChange(event.target.value)}>
    <option value="">{placeholder}</option>
    {items.map((province) => (
      <option key={province.id} value={province.id}>
        {province.name} · {province.region}
      </option>
    ))}
  </select>
);

const SidePicker = ({ side, onChange }: { side: TeamSide; onChange: (side: TeamSide) => void }) => (
  <div className="flex items-center gap-0.5 rounded-lg border border-white/10 p-0.5">
    {(["A", "B"] as const).map((id) => (
      <button
        key={id}
        type="button"
        onClick={() => onChange(id)}
        className={cx(
          "rounded-md px-2 py-0.5 text-[10px] font-bold",
          side === id ? (id === "A" ? "bg-lacquer-600/25 text-lacquer-300" : "bg-jade-500/20 text-jade-300") : "text-rice/35",
        )}
      >
        {id}
      </button>
    ))}
  </div>
);
