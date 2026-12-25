import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bomb,
  Bot,
  CloudLightning,
  Dices,
  Gauge,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Send,
  Share2,
  UserPlus,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import type { TerritoryCatalog, TerritorySnapshot } from "@vlg/shared";
import type { AdminUser } from "../../lib/adminAuth";
import { useToast } from "../../components/ui/Toast";
import { api, errorMessage } from "../../lib/api";
import { cx } from "../../lib/cx";

type MockPayload = Record<string, unknown>;

export const TerritoryControls = ({
  snapshot,
  catalog,
  user,
  soundOn,
  onToggleSound,
  onSnapshot,
}: {
  snapshot: TerritorySnapshot;
  catalog: TerritoryCatalog | null;
  user: AdminUser | null;
  soundOn: boolean;
  onToggleSound: () => void;
  onSnapshot: (snapshot: TerritorySnapshot) => void;
}) => {
  const toast = useToast();
  const config = snapshot.config;
  const [selectedTeamId, setSelectedTeamId] = useState<string>(snapshot.teams[0]?.id ?? "");
  const [comment, setComment] = useState("");
  const [specialGift, setSpecialGift] = useState(catalog?.config.giftOverrides[0]?.name ?? "");
  const [botRate, setBotRate] = useState(catalog?.config.mockBotEventsPerSec ?? 6);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusLine, setStatusLine] = useState("Sẵn sàng.");

  const teamIdsKey = snapshot.teams.map((t) => t.id).join(",");
  useEffect(() => {
    if (!snapshot.teams.some((t) => t.id === selectedTeamId)) {
      setSelectedTeamId(snapshot.teams[0]?.id ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamIdsKey]);

  const teamCode = (id?: string): string => snapshot.teams.find((t) => t.id === id)?.code ?? "?";

  const post = async <T,>(key: string, path: string, body?: unknown): Promise<T | null> => {
    setBusyKey(key);
    try {
      return await api.post<T>(path, body);
    } catch (error) {
      toast.error("Thao tác thất bại", errorMessage(error));
      return null;
    } finally {
      setBusyKey(null);
    }
  };

  const sendMock = async (payload: MockPayload, label: string): Promise<void> => {
    const result = await post<{ ok: boolean; teamId?: string }>("mock", "/territory/mock", {
      viewerName: "Streamer test",
      ...payload,
    });
    if (result?.ok) setStatusLine(`${label} → ${teamCode(result.teamId)}`);
  };

  const like = () => sendMock({ action: "like", teamId: selectedTeamId, likeCount: config?.likes.perBall ?? 10 }, "Like");
  const follow = () => sendMock({ action: "follow", teamId: selectedTeamId }, "Follow");
  const share = () => sendMock({ action: "share", teamId: selectedTeamId }, "Share");
  const gift = (tier: 1 | 2 | 3 | 4) =>
    sendMock({ action: "gift", teamId: selectedTeamId, giftTier: tier, giftCount: 1 }, `Quà bậc ${tier}`);
  const special = () =>
    sendMock({ action: "gift", teamId: selectedTeamId, giftName: specialGift, giftCount: 1 }, `Quà "${specialGift}"`);
  const sendComment = async () => {
    if (!comment.trim()) return;
    await sendMock({ action: "comment", comment: comment.trim(), viewerName: "Khán giả comment" }, `Comment "${comment.trim()}"`);
    setComment("");
  };

  const toggleBot = async () => {
    const enabled = !snapshot.botEnabled;
    const result = await post<{ enabled: boolean }>("bot", "/territory/bot", { enabled, eventsPerSec: botRate });
    if (result) setStatusLine(enabled ? `Bot đông người: BẬT (${botRate}/giây)` : "Bot đông người: TẮT");
  };

  const togglePause = async () => {
    const path = snapshot.status === "running" ? "/territory/pause" : "/territory/resume";
    const result = await post<TerritorySnapshot>("pause", path);
    if (result) onSnapshot(result);
  };

  const reset = async () => {
    if (!window.confirm("Đặt lại trận hiện tại? Toàn bộ sân và bảng xếp hạng sẽ bị xoá.")) return;
    const result = await post<TerritorySnapshot>("reset", "/territory/reset");
    if (result) onSnapshot(result);
  };

  const nextRound = async () => {
    const result = await post<TerritorySnapshot>("next", "/territory/next-round");
    if (result) onSnapshot(result);
  };

  const actionRef = useRef<Record<string, () => void>>({});
  actionRef.current = {
    l: like,
    f: follow,
    s: share,
    g: () => gift(1),
    b: () => void toggleBot(),
    " ": () => void togglePause(),
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const fn = actionRef.current[event.key.toLowerCase()];
      if (fn) {
        event.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const running = snapshot.status === "running";
  const disabled = !user || !running;
  const giftTiers = config?.giftTiers ?? [];
  const actionIcon = (action: string) =>
    action === "bomb" ? Bomb : action === "lightning" ? CloudLightning : action === "boost" ? Gauge : action === "clear" ? RotateCcw : Gift;

  return (
    <div className="panel mt-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-gold-300" />
          <h2 className="text-sm font-semibold text-rice/85">Bảng điều khiển thử (Mock)</h2>
          <span className="chip text-[10px]">{running ? "Đang chạy" : "Tạm dừng"}</span>
          {snapshot.botEnabled && <span className="chip-jade text-[10px]">Bot đang bật</span>}
        </div>
        {user ? (
          <p className="text-[11px] text-rice/35">
            Phím tắt: <b className="text-rice/60">L</b> like · <b className="text-rice/60">F</b> follow ·{" "}
            <b className="text-rice/60">S</b> share · <b className="text-rice/60">G</b> quà · <b className="text-rice/60">B</b> bot ·{" "}
            <b className="text-rice/60">Space</b> tạm dừng
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-[11px] text-gold-200/70">
            <Lock className="h-3.5 w-3.5" />
            <Link to="/admin/login" state={{ from: "/territory" }} className="underline hover:text-gold-200">
              Đăng nhập quản trị
            </Link>{" "}
            để điều khiển
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-5 xl:grid-cols-[1.05fr_1.35fr_0.9fr]">
        {/* Đội */}
        <div>
          <p className="label">Đội nhận tương tác</p>
          <div className="flex max-h-[150px] flex-wrap gap-1.5 overflow-y-auto pr-1 scroll-thin">
            {snapshot.teams.map((team) => (
              <button
                key={team.id}
                type="button"
                onClick={() => setSelectedTeamId(team.id)}
                className={cx(
                  "flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition",
                  selectedTeamId === team.id
                    ? "border-gold-400/45 bg-gold-400/10 text-gold-100"
                    : "border-white/[0.07] bg-white/[0.02] text-rice/55 hover:border-white/15",
                )}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: team.color }} />
                {team.code}
              </button>
            ))}
          </div>
          <div className="mt-3 rounded-xl border border-white/[0.06] bg-ink-950/50 p-2.5">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-rice/30">Top đóng góp đội đang chọn</p>
            {(() => {
              const team = snapshot.teams.find((t) => t.id === selectedTeamId);
              if (!team || team.topSupporters.length === 0) {
                return <p className="mt-1.5 text-[11px] text-rice/30">Chưa có viewer nào tô vùng cho đội này.</p>;
              }
              return (
                <ul className="mt-1.5 space-y-1">
                  {team.topSupporters.map((s, i) => (
                    <li key={s.name + i} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate text-rice/60">
                        {i + 1}. {s.name}
                      </span>
                      <span className="tabular shrink-0 font-semibold text-rice/45">{s.cells} ô</span>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </div>
        </div>

        {/* Hành động */}
        <div>
          <p className="label">Tương tác</p>
          <div className="flex flex-wrap gap-2">
            <ActionButton icon={Heart} label="Like" onClick={like} disabled={disabled} busy={busyKey === "mock"} />
            <ActionButton icon={UserPlus} label="Follow" onClick={follow} disabled={disabled} busy={busyKey === "mock"} />
            <ActionButton icon={Share2} label="Share" onClick={share} disabled={disabled} busy={busyKey === "mock"} />
          </div>

          <p className="label mt-4">Quà tặng theo bậc</p>
          <div className="flex flex-wrap gap-2">
            {giftTiers.map((tier) => {
              const Icon = actionIcon(tier.action);
              return (
                <ActionButton
                  key={tier.tier}
                  icon={Icon}
                  label={`${tier.label} (${tier.tier})`}
                  onClick={() => gift(tier.tier)}
                  disabled={disabled}
                  busy={busyKey === "mock"}
                />
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <select className="select h-9 flex-1 text-xs" value={specialGift} onChange={(e) => setSpecialGift(e.target.value)}>
              {(catalog?.config.giftOverrides ?? []).map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name} → {g.action}
                </option>
              ))}
            </select>
            <button type="button" className="btn-secondary btn-xs" onClick={special} disabled={disabled || !specialGift}>
              <Gift className="h-3.5 w-3.5" /> Tặng
            </button>
          </div>

          <p className="label mt-4">Comment để chọn phe (test alias)</p>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <MessageCircle className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rice/30" />
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void sendComment();
                }}
                placeholder='Ví dụ: "HN", "Hà Nội", "ha noi", "SG"'
                className="input h-9 pl-9 text-xs"
              />
            </div>
            <button type="button" className="btn-secondary btn-xs" onClick={sendComment} disabled={disabled || !comment.trim()}>
              <Send className="h-3.5 w-3.5" /> Gửi
            </button>
          </div>
        </div>

        {/* Điều khiển */}
        <div>
          <p className="label">Tải & điều khiển</p>
          <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-rice/70">
                <Bot className="h-3.5 w-3.5 text-jade-300" /> Bot đông người
              </span>
              <button
                type="button"
                onClick={() => void toggleBot()}
                disabled={!user || busyKey === "bot"}
                className={cx(
                  "rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition",
                  snapshot.botEnabled
                    ? "border-jade-400/40 bg-jade-500/15 text-jade-300"
                    : "border-white/10 bg-white/[0.03] text-rice/45",
                )}
              >
                {snapshot.botEnabled ? "Đang bật" : "Đang tắt"}
              </button>
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={30}
                value={botRate}
                onChange={(e) => setBotRate(Number(e.target.value))}
                className="flex-1 accent-gold-400"
              />
              <span className="tabular w-12 text-right text-[11px] text-rice/45">{botRate}/s</span>
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-rice/30">
              Tự sinh like/comment/quà ngẫu nhiên cho mọi đội để kiểm tra tải và giới hạn bóng.
            </p>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void togglePause()} disabled={!user || busyKey === "pause"} className="btn-secondary btn-xs">
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? "Tạm dừng" : "Tiếp tục"}
            </button>
            <button type="button" onClick={() => void reset()} disabled={!user || busyKey === "reset"} className="btn-danger btn-xs">
              <RotateCcw className="h-3.5 w-3.5" /> Đặt lại
            </button>
            <button
              type="button"
              onClick={() => void nextRound()}
              disabled={!user || busyKey === "next" || snapshot.status !== "finished"}
              className="btn-primary btn-xs"
            >
              <Play className="h-3.5 w-3.5" /> Ván tiếp theo
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              className={cx("btn-xs", soundOn ? "btn-jade" : "btn-secondary")}
              title="Bật/tắt âm thanh"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {soundOn ? "Âm thanh bật" : "Âm thanh tắt"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const teams = snapshot.teams;
              const random = teams[Math.floor(Math.random() * teams.length)];
              if (random) setSelectedTeamId(random.id);
              setStatusLine(`Đội ngẫu nhiên: ${random?.code ?? "-"}`);
            }}
            className="btn-ghost btn-xs mt-2 w-full"
          >
            <Dices className="h-3.5 w-3.5" /> Chọn đội ngẫu nhiên
          </button>

          <p className="mt-2 min-h-[16px] truncate text-[10.5px] text-rice/35">{statusLine}</p>
        </div>
      </div>
    </div>
  );
};

const ActionButton = ({
  icon: Icon,
  label,
  onClick,
  disabled,
  busy,
}: {
  icon: typeof Heart;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled || busy}
    className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-rice/70 transition hover:border-gold-400/30 hover:text-gold-200 disabled:cursor-not-allowed disabled:opacity-40"
  >
    <Icon className="h-3.5 w-3.5" />
    {label}
  </button>
);
