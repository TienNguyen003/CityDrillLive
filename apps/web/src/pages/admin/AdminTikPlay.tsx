import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ExternalLink,
  Gift,
  MessageSquare,
  MonitorPlay,
  Pause,
  Play,
  Plug,
  Plus,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import {
  TIKPLAY_ACTIONS,
  TIKPLAY_GAMES,
  TIKPLAY_GAME_IDS,
  formatCompact,
  formatNumber,
} from "@vlg/shared";
import type { TikplayConfig, TikplayGameId, TikplayRule, TikplayTrigger } from "@vlg/shared";
import { useTikPlayDashboard, useTikPlayGame, useLiveEvents } from "../../game/tikplay/useTikPlay";
import { TikPlayStage } from "../../game/tikplay/TikPlayStage";
import { api, errorMessage } from "../../lib/api";
import { useToast } from "../../components/ui/Toast";
import { SectionHeading, StatCard, Tabs } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";

type TabId = "control" | "events" | "mapping" | "config";

const TRIGGERS: TikplayTrigger[] = ["gift", "like", "comment", "follow", "share"];

const TRIGGER_LABEL: Record<TikplayTrigger, string> = {
  gift: "Quà tặng",
  like: "Lượt thích",
  comment: "Bình luận",
  follow: "Theo dõi",
  share: "Chia sẻ",
};

export const AdminTikPlayGame = ({ gameId }: { gameId: TikplayGameId }) => {
  const toast = useToast();
  const snapshot = useTikPlayGame(gameId);
  const dashboard = useTikPlayDashboard();
  const liveEvents = useLiveEvents();
  const [tab, setTab] = useState<TabId>("control");
  const [busy, setBusy] = useState<string | null>(null);
  const [rules, setRules] = useState<TikplayRule[]>([]);
  const [config, setConfig] = useState<TikplayConfig | null>(null);
  const [optionsText, setOptionsText] = useState("{}");
  const [rulesDirty, setRulesDirty] = useState(false);
  const [configDirty, setConfigDirty] = useState(false);
  const [testUser, setTestUser] = useState("Tester");
  const [testGift, setTestGift] = useState("Rose");

  const meta = TIKPLAY_GAMES[gameId];
  const summary = dashboard?.games.find((game) => game.id === gameId);
  const actions = TIKPLAY_ACTIONS[gameId];

  useEffect(() => {
    if (!snapshot || snapshot.game !== gameId) return;
    setRules(structuredClone(snapshot.config.rules));
    setConfig(structuredClone(snapshot.config));
    setOptionsText(JSON.stringify(snapshot.config.options, null, 2));
    setRulesDirty(false);
    setConfigDirty(false);
    // Chỉ đồng bộ khi mở game mới để không ghi đè bản đang sửa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, snapshot?.game]);

  const run = async (key: string, fn: () => Promise<unknown>, success: string, after?: () => void) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      after?.();
    } catch (error) {
      toast.error("Thao tác thất bại", errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const control = (action: "start" | "pause" | "resume" | "stop" | "reset") =>
    void run(action, () => api.post(`/${gameId}/control`, { action }), `Đã gửi lệnh ${action}`);

  const saveRules = () =>
    void run("save-rules", () => api.post(`/${gameId}/rules`, { rules }), "Đã lưu bảng mapping", () => setRulesDirty(false));

  const saveConfig = () => {
    if (!config) return;
    let options: Record<string, number | string | boolean>;
    try {
      options = JSON.parse(optionsText) as Record<string, number | string | boolean>;
    } catch {
      toast.error("JSON tuỳ chọn không hợp lệ", "Kiểm tra dấu ngoặc rồi thử lại.");
      return;
    }
    void run(
      "save-config",
      () =>
        api.put(`/${gameId}/config`, {
          autoStart: config.autoStart,
          roundSeconds: config.roundSeconds,
          maxViewers: config.maxViewers,
          maxEntities: config.maxEntities,
          bots: config.bots,
          bossEnabled: config.bossEnabled,
          effects: config.effects,
          spam: config.spam,
          options,
        }),
      "Đã lưu cấu hình",
      () => setConfigDirty(false),
    );
  };

  const resetConfig = () =>
    void run("reset-config", () => api.post(`/${gameId}/config/reset`), "Đã khôi phục cấu hình mặc định");

  const sendTest = (type: "gift" | "comment" | "like" | "follow" | "share", extra: Record<string, unknown> = {}) =>
    void run(`test-${type}`, () => api.post(`/${gameId}/test/event`, { type, viewerName: testUser, ...extra }), `Đã gửi ${type} thử`);

  const updateRule = (index: number, patch: Partial<TikplayRule>) => {
    setRules((previous) => previous.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
    setRulesDirty(true);
  };

  const addRule = () => {
    const action = actions[0];
    setRules((previous) => [
      ...previous,
      {
        id: `${gameId}:gift:new:${Date.now()}`,
        trigger: "gift",
        match: "",
        action: action?.id ?? "join",
        enabled: true,
        cooldownSec: 0,
        points: 1,
      },
    ]);
    setRulesDirty(true);
  };

  const removeRule = (index: number) => {
    setRules((previous) => previous.filter((_, i) => i !== index));
    setRulesDirty(true);
  };

  const comments = useMemo(() => liveEvents.filter((event) => event.type === "comment").slice(0, 24), [liveEvents]);
  const gifts = useMemo(() => liveEvents.filter((event) => event.type === "gift").slice(0, 24), [liveEvents]);
  const liveFeed = snapshot?.feed ?? [];

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="TIKPLAY ARCADE"
        title={`${meta.name} · điều khiển`}
        description={`${meta.subtitle} - ${meta.genre} · ${meta.mode}. Game này có bảng mapping quà, giới hạn spam và cấu hình hiệu ứng riêng; 5 game chạy song song trên cùng pipeline TikTok LIVE.`}
        actions={
          <>
            <Link to="/admin/connections" className="btn-secondary btn-xs">
              <Plug className="h-3.5 w-3.5" /> Kết nối live
            </Link>
            <Link to={`/${gameId}`} target="_blank" className="btn-secondary btn-xs">
              <ExternalLink className="h-3.5 w-3.5" /> Sân khấu
            </Link>
            <Link to={`/overlay/${gameId}`} target="_blank" className="btn-secondary btn-xs">
              <MonitorPlay className="h-3.5 w-3.5" /> Overlay
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Game đang chạy" value={meta.name} hint={meta.mode} icon={<Zap className="h-3.5 w-3.5" />} accent="gold" />
        <StatCard
          label="Trạng thái"
          value={summary?.status ?? snapshot?.status ?? "idle"}
          hint={`Vòng ${summary?.round ?? snapshot?.round.number ?? 1} · ${snapshot?.round.remainingSec ?? 0}s`}
          icon={<Activity className="h-3.5 w-3.5" />}
          accent="jade"
        />
        <StatCard label="Người xem" value={String(snapshot?.stats.viewers ?? 0)} hint={`${formatCompact(snapshot?.stats.gifts ?? 0)} quà đã nhận`} icon={<Users className="h-3.5 w-3.5" />} accent="plain" />
        <StatCard label="Thực thể trong sân" value={String(summary?.entities ?? 0)} hint={`Giới hạn ${snapshot?.config.maxEntities ?? "-"}`} icon={<Gift className="h-3.5 w-3.5" />} accent="red" />
        <StatCard label="Dẫn đầu" value={summary?.leader ?? "Chưa có"} hint={dashboard?.connection === "live" ? "Đang nhận TikTok LIVE" : "Chế độ demo / chờ kết nối"} icon={<Zap className="h-3.5 w-3.5" />} accent="gold" />
      </div>

      {/* Chọn game */}
      <section className="panel p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-rice">5 game TIKPLAY</h3>
          <span className="text-[10px] uppercase tracking-[0.2em] text-rice/30">Mỗi game · một đấu trường riêng</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {TIKPLAY_GAME_IDS.map((candidateId) => {
            const gameMeta = TIKPLAY_GAMES[candidateId];
            const gameSummary = dashboard?.games.find((game) => game.id === candidateId);
            const isActive = candidateId === gameId;
            return (
              <Link
                key={candidateId}
                to={`/admin/${candidateId}`}
                className={cx(
                  "rounded-xl border p-3 text-left transition",
                  isActive
                    ? "border-gold-400/35 bg-gold-400/[0.07]"
                    : "border-white/[0.07] bg-ink-950/40 hover:border-gold-400/25 hover:bg-ink-850/60",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-rice/90">{gameMeta.name}</span>
                  {isActive && <span className="h-2 w-2 rounded-full bg-gold-400 shadow-[0_0_8px_rgba(245,196,81,0.8)]" />}
                </div>
                <p className="mt-1 text-[10px] uppercase tracking-wider text-rice/30">
                  {gameSummary?.status ?? "idle"} · {gameSummary?.viewers ?? 0} người
                </p>
                <p className="mt-1 truncate text-[10px] text-rice/40">{gameSummary?.leader ?? "Chưa có người dẫn đầu"}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <Tabs
        value={tab}
        onChange={(id) => setTab(id as TabId)}
        tabs={[
          { id: "control", label: "Điều khiển" },
          { id: "events", label: "Người xem & sự kiện" },
          { id: "mapping", label: "Mapping quà" },
          { id: "config", label: "Cấu hình" },
        ]}
      />

      {tab === "control" && (
        <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
          <div className="space-y-4">
            <div className="game-frame">
              <TikPlayStage snapshot={snapshot} />
            </div>
            <section className="panel p-4">
              <h3 className="mb-3 font-display text-base font-semibold text-rice">Điều khiển trận</h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary btn-xs" disabled={busy !== null} onClick={() => control("start")}>
                  <Play className="h-3.5 w-3.5" /> Bắt đầu
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => control("pause")}>
                  <Pause className="h-3.5 w-3.5" /> Tạm dừng
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => control("resume")}>
                  <Play className="h-3.5 w-3.5" /> Tiếp tục
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => control("stop")}>
                  <Square className="h-3.5 w-3.5" /> Kết thúc vòng
                </button>
                <button type="button" className="btn-danger btn-xs" disabled={busy !== null} onClick={() => control("reset")}>
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-rice/35">
                Game chạy tự động trên máy chủ. Với Shove the Snow, mở <Link to="/shove-the-snow" className="text-gold-300 underline-offset-2 hover:underline">sân khấu</Link> và dùng chuột trái để xúc tuyết, chuột phải để đấm yêu tinh (cần đăng nhập admin).
              </p>
            </section>

            <section className="panel p-4">
              <h3 className="mb-3 font-display text-base font-semibold text-rice">Công cụ test sự kiện</h3>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                  <p className="label">Người gửi</p>
                  <input className="input py-1.5 text-sm" value={testUser} onChange={(event) => setTestUser(event.target.value)} />
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                  <p className="label">Tên quà</p>
                  <div className="flex gap-2">
                    <input className="input py-1.5 text-sm" value={testGift} onChange={(event) => setTestGift(event.target.value)} />
                    <button type="button" className="btn-primary btn-xs shrink-0" disabled={busy !== null} onClick={() => sendTest("gift", { giftName: testGift })}>
                      Gửi
                    </button>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn-secondary btn-xs" onClick={() => sendTest("comment", { comment: "join" })}>
                  <MessageSquare className="h-3 w-3" /> Comment “join”
                </button>
                <button type="button" className="btn-secondary btn-xs" onClick={() => sendTest("like", { likeCount: 10 })}>
                  ❤ Like ×10
                </button>
                <button type="button" className="btn-secondary btn-xs" onClick={() => sendTest("follow")}>
                  + Follow
                </button>
                <button type="button" className="btn-secondary btn-xs" onClick={() => sendTest("share")}>
                  ↗ Share
                </button>
              </div>
            </section>
          </div>

          <div className="space-y-4">
            <section className="panel p-4">
              <h3 className="mb-3 font-display text-base font-semibold text-rice">Bảng xếp hạng</h3>
              <div className="space-y-1">
                {(snapshot?.leaderboard ?? []).length === 0 && <p className="py-4 text-center text-xs text-rice/30">Chưa có ai trên bảng.</p>}
                {(snapshot?.leaderboard ?? []).slice(0, 10).map((entry) => (
                  <div key={`${entry.id}-${entry.rank}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 odd:bg-white/[0.03]">
                    <span className={cx("w-5 text-center text-[11px] font-black", entry.rank <= 3 ? "text-gold-300" : "text-rice/30")}>{entry.rank}</span>
                    <span className="h-6 w-6 shrink-0 rounded-full text-center text-[10px] font-black leading-6" style={{ background: entry.color, color: "#fff" }}>
                      {(entry.name[0] ?? "?").toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-rice/85">{entry.name}</p>
                      <p className="truncate text-[9px] text-rice/35">{entry.detail}</p>
                    </div>
                    <span className="text-[11px] font-bold tabular text-gold-300/80">{entry.score}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel p-4">
              <h3 className="mb-2 font-display text-base font-semibold text-rice">Nhật ký hoạt động</h3>
              <div className="scroll-thin max-h-[320px] space-y-1 pr-1">
                {liveFeed.length === 0 && <p className="py-5 text-center text-xs text-rice/30">Chưa có sự kiện.</p>}
                {liveFeed.slice(0, 24).map((entry) => (
                  <div key={entry.id} className="rounded-lg border border-white/[0.05] bg-ink-950/60 px-2.5 py-1.5 text-[11px]">
                    <span className="font-semibold text-gold-300">{entry.viewerName}</span>{" "}
                    <span className="text-rice/50">{entry.text}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === "events" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="panel p-4">
            <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-rice">
              <Users className="h-4 w-4 text-jade-300" /> Người xem ({snapshot?.viewers.length ?? 0})
            </h3>
            <div className="scroll-thin max-h-[520px] space-y-1.5 pr-1">
              {(snapshot?.viewers ?? []).map((viewer) => (
                <div key={viewer.id} className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-ink-950/50 px-2.5 py-2">
                  <span className="grid h-7 w-7 place-items-center rounded-full text-[10px] font-black text-white" style={{ background: viewer.color }}>
                    {(viewer.name[0] ?? "?").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-rice/85">
                      {viewer.name} {viewer.isBot && <span className="ml-1 rounded bg-white/10 px-1 text-[8px] uppercase text-rice/40">bot</span>}
                    </p>
                    <p className="text-[9px] text-rice/35">
                      {viewer.actions} hành động · {viewer.points} điểm
                    </p>
                  </div>
                </div>
              ))}
              {(snapshot?.viewers.length ?? 0) === 0 && <p className="py-5 text-center text-xs text-rice/30">Chưa có người xem trong sân.</p>}
            </div>
          </section>

          <section className="panel p-4">
            <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-rice">
              <MessageSquare className="h-4 w-4 text-gold-300" /> Bình luận ({comments.length})
            </h3>
            <div className="scroll-thin max-h-[520px] space-y-1.5 pr-1">
              {comments.map((event) => (
                <div key={event.id} className="rounded-lg border border-white/[0.05] bg-ink-950/50 px-2.5 py-2 text-[11px]">
                  <span className="font-semibold text-rice/80">{event.viewerName}</span>{" "}
                  <span className="text-rice/45">{event.comment ?? ""}</span>
                  <span className="ml-1 text-[9px] text-rice/20">{new Date(event.ts).toLocaleTimeString("vi-VN")}</span>
                </div>
              ))}
              {comments.length === 0 && <p className="py-5 text-center text-xs text-rice/30">Chưa có bình luận - bật demo hoặc kết nối TikTok LIVE.</p>}
            </div>
          </section>

          <section className="panel p-4">
            <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-rice">
              <Gift className="h-4 w-4 text-lacquer-300" /> Quà tặng ({gifts.length})
            </h3>
            <div className="scroll-thin max-h-[520px] space-y-1.5 pr-1">
              {gifts.map((event) => (
                <div key={event.id} className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-ink-950/50 px-2.5 py-2 text-[11px]">
                  <Gift className="h-3.5 w-3.5 shrink-0 text-lacquer-300" />
                  <span className="min-w-0 flex-1 truncate">
                    <b className="text-rice/80">{event.viewerName}</b> <span className="text-rice/45">tặng {event.giftName ?? event.giftId} ×{event.giftCount ?? 1}</span>
                  </span>
                  <span className="text-[9px] text-gold-300/60">{event.diamondCount ?? 0}💎</span>
                </div>
              ))}
              {gifts.length === 0 && <p className="py-5 text-center text-xs text-rice/30">Chưa có quà trong phiên này.</p>}
            </div>
          </section>
        </div>
      )}

      {tab === "mapping" && (
        <section className="panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-rice">Bảng mapping riêng · {meta.name}</h3>
              <p className="mt-1 text-xs text-rice/40">Quà, like, comment, follow và share kích hoạt hành động nào trong game. Thứ tự khớp từ trên xuống.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary btn-xs" onClick={addRule}>
                <Plus className="h-3.5 w-3.5" /> Thêm luật
              </button>
              <button type="button" className="btn-primary btn-xs" disabled={busy !== null || !rulesDirty} onClick={saveRules}>
                <Save className="h-3.5 w-3.5" /> Lưu mapping
              </button>
            </div>
          </div>

          <div className="table-shell overflow-x-auto">
            <table className="table-base min-w-[860px]">
              <thead>
                <tr>
                  <th>Loại</th>
                  <th>Khớp (quà / từ khoá / ngưỡng)</th>
                  <th>Hành động trong game</th>
                  <th>Hồi chiêu (s)</th>
                  <th>Điểm</th>
                  <th>Bật</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rules.map((entry, index) => (
                  <tr key={entry.id}>
                    <td>
                      <select className="select w-[120px] py-1 text-xs" value={entry.trigger} onChange={(event) => updateRule(index, { trigger: event.target.value as TikplayTrigger })}>
                        {TRIGGERS.map((trigger) => (
                          <option key={trigger} value={trigger}>
                            {TRIGGER_LABEL[trigger]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input className="input w-[180px] py-1 text-xs" value={entry.match} onChange={(event) => updateRule(index, { match: event.target.value })} placeholder="Rose, Star / join / 1" />
                    </td>
                    <td>
                      <select className="select w-[190px] py-1 text-xs" value={entry.action} onChange={(event) => updateRule(index, { action: event.target.value })}>
                        {actions.map((action) => (
                          <option key={action.id} value={action.id}>
                            {action.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input type="number" min={0} className="input w-[70px] py-1 text-xs" value={entry.cooldownSec} onChange={(event) => updateRule(index, { cooldownSec: Number(event.target.value) })} />
                    </td>
                    <td>
                      <input type="number" min={1} className="input w-[70px] py-1 text-xs" value={entry.points} onChange={(event) => updateRule(index, { points: Number(event.target.value) })} />
                    </td>
                    <td>
                      <input type="checkbox" checked={entry.enabled} onChange={(event) => updateRule(index, { enabled: event.target.checked })} />
                    </td>
                    <td className="text-right">
                      <button type="button" className="btn-danger btn-xs" onClick={() => removeRule(index)}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {actions.map((action) => (
              <span key={action.id} className="chip text-[10px]">
                <b className="text-gold-300">{action.defaultGift}</b> → {action.label}
              </span>
            ))}
          </div>
          {rulesDirty && <p className="text-[11px] font-semibold text-gold-300/80">Có thay đổi chưa lưu.</p>}
        </section>
      )}

      {tab === "config" && config && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel space-y-3 p-5">
            <h3 className="font-display text-lg font-semibold text-rice">Cấu hình trận · {meta.name}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label">Thời lượng vòng (giây)</span>
                <input type="number" min={20} max={3600} className="input" value={config.roundSeconds} onChange={(event) => { setConfig({ ...config, roundSeconds: Number(event.target.value) }); setConfigDirty(true); }} />
              </label>
              <label className="block">
                <span className="label">Bot lấp sân</span>
                <input type="number" min={0} max={100} className="input" value={config.bots} onChange={(event) => { setConfig({ ...config, bots: Number(event.target.value) }); setConfigDirty(true); }} />
              </label>
              <label className="block">
                <span className="label">Tối đa thực thể</span>
                <input type="number" min={1} max={200} className="input" value={config.maxEntities} onChange={(event) => { setConfig({ ...config, maxEntities: Number(event.target.value) }); setConfigDirty(true); }} />
              </label>
              <label className="block">
                <span className="label">Tối đa người xem</span>
                <input type="number" min={2} max={500} className="input" value={config.maxViewers} onChange={(event) => { setConfig({ ...config, maxViewers: Number(event.target.value) }); setConfigDirty(true); }} />
              </label>
              <label className="block">
                <span className="label">Tối đa hành động / phút / người</span>
                <input type="number" min={1} className="input" value={config.spam.maxActionsPerUserPerMinute} onChange={(event) => { setConfig({ ...config, spam: { ...config.spam, maxActionsPerUserPerMinute: Number(event.target.value) } }); setConfigDirty(true); }} />
              </label>
              <label className="block">
                <span className="label">Khoảng cách tối thiểu (ms)</span>
                <input type="number" min={0} className="input" value={config.spam.minActionIntervalMs} onChange={(event) => { setConfig({ ...config, spam: { ...config.spam, minActionIntervalMs: Number(event.target.value) } }); setConfigDirty(true); }} />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              {([
                ["autoStart", "Tự bắt đầu ván mới"],
                ["bossEnabled", "Bật boss / thử thách đặc biệt"],
              ] as Array<[keyof TikplayConfig, string]>).map(([key, label]) => (
                <label key={String(key)} className="flex items-center gap-2 text-xs text-rice/70">
                  <input
                    type="checkbox"
                    checked={Boolean(config[key])}
                    onChange={(event) => {
                      setConfig({ ...config, [key]: event.target.checked });
                      setConfigDirty(true);
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>

            <div>
              <p className="label">Hiệu ứng</p>
              <div className="flex flex-wrap gap-4">
                {(Object.keys(config.effects) as Array<keyof TikplayConfig["effects"]>).map((key) => (
                  <label key={key} className="flex items-center gap-2 text-xs text-rice/70">
                    <input
                      type="checkbox"
                      checked={config.effects[key]}
                      onChange={(event) => {
                        setConfig({ ...config, effects: { ...config.effects, [key]: event.target.checked } });
                        setConfigDirty(true);
                      }}
                    />
                    {key}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button type="button" className="btn-primary btn-xs" disabled={busy !== null || !configDirty} onClick={saveConfig}>
                <Save className="h-3.5 w-3.5" /> Lưu cấu hình
              </button>
              <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={resetConfig}>
                <RotateCcw className="h-3.5 w-3.5" /> Khôi phục mặc định
              </button>
              {configDirty && <span className="self-center text-[11px] font-semibold text-gold-300/80">Có thay đổi chưa lưu.</span>}
            </div>
          </section>

          <section className="panel space-y-3 p-5">
            <h3 className="font-display text-lg font-semibold text-rice">Tuỳ chọn nâng cao (JSON)</h3>
            <p className="text-xs leading-relaxed text-rice/40">
              Dành cho các tham số riêng của từng game như bán kính hiệu ứng, tốc độ, ngưỡng boss. Khoá hợp lệ sẽ được engine đọc ở vòng tiếp theo.
            </p>
            <textarea className="textarea min-h-[280px] font-mono text-xs leading-relaxed" spellCheck={false} value={optionsText} onChange={(event) => { setOptionsText(event.target.value); setConfigDirty(true); }} />
            <pre className="scroll-thin max-h-[160px] overflow-auto rounded-xl border border-white/[0.06] bg-ink-950/60 p-3 text-[10px] text-rice/35">
              {JSON.stringify({ round: snapshot?.round, stats: snapshot?.stats, track: snapshot?.game === "blox-racers" || snapshot?.game === "marble-rush" ? snapshot.data.trackName : undefined }, null, 2)}
            </pre>
          </section>
        </div>
      )}

      {tab === "config" && !config && <p className="text-sm text-rice/40">Đang tải cấu hình...</p>}

      <section className="panel p-4">
        <h3 className="mb-2 font-display text-base font-semibold text-rice">Nguồn tham chiếu cơ chế</h3>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
          {TIKPLAY_GAME_IDS.map((gameId) => (
            <a key={gameId} href={TIKPLAY_GAMES[gameId].sourceUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-white/[0.06] bg-ink-950/40 p-2.5 text-[10px] text-rice/45 transition hover:border-gold-400/25 hover:text-gold-200">
              <span className="block font-bold text-rice/70">{TIKPLAY_GAMES[gameId].name}</span>
              tikplay.games
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};
