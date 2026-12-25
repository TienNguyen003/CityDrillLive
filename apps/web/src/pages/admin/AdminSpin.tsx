import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  Save,
  Swords,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  SpinBuffDef,
  SpinGiftMapping,
  SpinSettings,
  SpinStateSnapshot,
  SpinTopType,
} from "@vlg/shared";
import { useApiQuery } from "../../lib/hooks";
import { api, errorMessage } from "../../lib/api";
import { useSocketEvent } from "../../lib/socket";
import { useToast } from "../../components/ui/Toast";
import { SectionHeading, StatCard, Tabs } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";

type TabId = "control" | "tops" | "buffs" | "gifts" | "settings";

interface SpinStatus {
  running: boolean;
  paused?: boolean;
  physics?: string;
  tops?: number;
  round?: { phase: string; number: number };
}

interface Editor {
  section: "tops" | "buffs" | "gifts" | "settings-rounds" | "settings-arena" | "settings-tiktok";
  id: string;
  text: string;
}

const formatJson = (value: unknown): string => JSON.stringify(value, null, 2);

export const AdminSpin = () => {
  const toast = useToast();
  const [tab, setTab] = useState<TabId>("control");
  const [busy, setBusy] = useState<string | null>(null);
  const [live, setLive] = useState<SpinStateSnapshot | null>(null);
  const [events, setEvents] = useState<Array<Record<string, unknown>>>([]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [spawnName, setSpawnName] = useState("tester");
  const [testUser, setTestUser] = useState("tester");
  const [testGift, setTestGift] = useState("Rose");
  const [testBuff, setTestBuff] = useState("attack_boost");

  useSocketEvent<SpinStateSnapshot>("spin:state", setLive);
  useSocketEvent<Record<string, unknown>>("spin:event", (evt) => setEvents((prev) => [evt, ...prev].slice(0, 40)));

  const statusQuery = useApiQuery<SpinStatus>("/spin/status");
  const topsQuery = useApiQuery<{ tops: SpinTopType[] }>("/spin/tops");
  const buffsQuery = useApiQuery<{ buffs: SpinBuffDef[] }>("/spin/buffs");
  const giftsQuery = useApiQuery<{ gifts: SpinGiftMapping[] }>("/spin/gifts");
  const settingsQuery = useApiQuery<SpinSettings>("/spin/settings");
  const refetchStatus = statusQuery.refetch;

  useEffect(() => {
    const timer = setInterval(() => refetchStatus(), 5000);
    return () => clearInterval(timer);
  }, [refetchStatus]);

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

  const saveEditor = () => {
    if (!editor) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(editor.text);
    } catch {
      toast.error("JSON không hợp lệ", "Kiểm tra dấu ngoặc và dấu phẩy rồi thử lại.");
      return;
    }
    if (editor.section === "tops") {
      void run("save-top", () => api.post("/spin/tops", parsed), "Đã lưu con quay", () => {
        topsQuery.refetch();
        setEditor(null);
      });
    } else if (editor.section === "buffs") {
      void run("save-buff", () => api.post("/spin/buffs", parsed), "Đã lưu buff", () => {
        buffsQuery.refetch();
        setEditor(null);
      });
    } else if (editor.section === "gifts") {
      void run("save-gift", () => api.post("/spin/gifts", parsed), "Đã lưu gift mapping", () => {
        giftsQuery.refetch();
        setEditor(null);
      });
    } else {
      const key = editor.section.replace("settings-", "");
      void run("save-settings", () => api.put("/spin/settings", { [key]: parsed }), `Đã lưu cài đặt ${key}`, () => {
        settingsQuery.refetch();
        setEditor(null);
      });
    }
  };

  const status = statusQuery.data;
  const round = live?.round;

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Spin Clash"
        title="Đấu trường con quay 3D"
        description="Điều khiển engine vật lý Rapier, con quay, buff, gift mapping và cấu hình trận - tất cả trong admin chung."
        actions={
          <>
            <Link to="/spin" target="_blank" className="btn-secondary btn-xs">
              <ExternalLink className="h-3.5 w-3.5" /> Sân khấu chính
            </Link>
            <Link to="/overlay/spin" target="_blank" className="btn-secondary btn-xs">
              <ExternalLink className="h-3.5 w-3.5" /> Overlay
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Trạng thái"
          value={status?.paused ? "Tạm dừng" : status?.running ? "Đang chạy" : "Chưa chạy"}
          hint={`${status?.physics ?? "none"} physics`}
          icon={<Activity className="h-3.5 w-3.5" />}
          accent="gold"
        />
        <StatCard
          label="Pha hiện tại"
          value={round?.phase ?? status?.round?.phase ?? "waiting"}
          hint={`Vòng ${round?.number ?? status?.round?.number ?? 1}${round?.is_final ? " · chung kết" : ""}`}
          icon={<Swords className="h-3.5 w-3.5" />}
          accent="red"
        />
        <StatCard
          label="Con quay trong sân"
          value={String(status?.tops ?? live?.tops.length ?? 0)}
          hint={`${live?.tops.filter((t) => t.alive).length ?? 0} còn sống`}
          icon={<Zap className="h-3.5 w-3.5" />}
          accent="jade"
        />
        <StatCard
          label="Thời gian còn lại"
          value={round?.time_left !== null && round?.time_left !== undefined ? `${Math.ceil(round.time_left)}s` : "--"}
          hint={round?.label ?? "Đang chờ dữ liệu"}
          icon={<RotateCcw className="h-3.5 w-3.5" />}
          accent="plain"
        />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "control", label: "Điều khiển" },
          { id: "tops", label: "Con quay" },
          { id: "buffs", label: "Buff" },
          { id: "gifts", label: "Gift mapping" },
          { id: "settings", label: "Cài đặt" },
        ]}
      />

      {tab === "control" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <section className="panel p-5">
              <h3 className="mb-4 font-display text-lg font-semibold text-rice">Điều khiển trận</h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary btn-xs" disabled={busy !== null} onClick={() => void run("start", () => api.post("/spin/control/start"), "Đã bắt đầu trận", () => statusQuery.refetch())}>
                  <Play className="h-3.5 w-3.5" /> Bắt đầu
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => void run("pause", () => api.post("/spin/control/pause"), "Đã tạm dừng", () => statusQuery.refetch())}>
                  <Pause className="h-3.5 w-3.5" /> Tạm dừng
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => void run("resume", () => api.post("/spin/control/resume"), "Đã tiếp tục", () => statusQuery.refetch())}>
                  <Play className="h-3.5 w-3.5" /> Tiếp tục
                </button>
                <button type="button" className="btn-danger btn-xs" disabled={busy !== null} onClick={() => void run("reset", () => api.post("/spin/control/reset"), "Đã làm mới đấu trường", () => statusQuery.refetch())}>
                  <RotateCcw className="h-3.5 w-3.5" /> Làm mới
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => void run("reload", () => api.post("/spin/reload"), "Đã nạp lại cấu hình")}>
                  Nạp lại cấu hình
                </button>
              </div>
            </section>

            <section className="panel p-5">
              <h3 className="mb-4 font-display text-lg font-semibold text-rice">Công cụ test</h3>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                  <p className="label">Triệu hồi con quay</p>
                  <div className="flex gap-2">
                    <input className="input py-1.5 text-sm" value={spawnName} onChange={(e) => setSpawnName(e.target.value)} placeholder="Tên người chơi" />
                    <button type="button" className="btn-secondary btn-xs shrink-0" onClick={() => void run("spawn", () => api.post("/spin/test/spawn", { name: spawnName }), "Đã triệu hồi con quay")}>
                      Thêm
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                  <p className="label">Gửi quà</p>
                  <div className="flex gap-2">
                    <input className="input py-1.5 text-sm" value={testUser} onChange={(e) => setTestUser(e.target.value)} placeholder="Người nhận" />
                    <select className="select w-auto py-1.5 text-sm" value={testGift} onChange={(e) => setTestGift(e.target.value)}>
                      {(giftsQuery.data?.gifts ?? []).map((g) => (
                        <option key={g.gift_key} value={g.gift_name}>
                          {g.gift_name}
                        </option>
                      ))}
                      {(giftsQuery.data?.gifts ?? []).length === 0 && <option value="Rose">Rose</option>}
                    </select>
                    <button type="button" className="btn-secondary btn-xs shrink-0" onClick={() => void run("gift", () => api.post("/spin/test/gift", { username: testUser, giftName: testGift }), "Đã gửi quà")}>
                      Gửi
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                  <p className="label">Áp buff</p>
                  <div className="flex gap-2">
                    <input className="input py-1.5 text-sm" value={testUser} onChange={(e) => setTestUser(e.target.value)} placeholder="Người nhận" />
                    <select className="select w-auto py-1.5 text-sm" value={testBuff} onChange={(e) => setTestBuff(e.target.value)}>
                      {(buffsQuery.data?.buffs ?? []).map((b) => (
                        <option key={b.key} value={b.key}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <button type="button" className="btn-secondary btn-xs shrink-0" onClick={() => void run("buff", () => api.post("/spin/test/buff", { username: testUser, buff: testBuff }), "Đã áp buff")}>
                      Áp
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                  <p className="label">Lệnh chat</p>
                  <div className="flex gap-2">
                    <input className="input py-1.5 text-sm" value={testUser} onChange={(e) => setTestUser(e.target.value)} placeholder="Người chơi" />
                    <button type="button" className="btn-secondary btn-xs shrink-0" onClick={() => void run("cmd", () => api.post("/spin/test/command", { username: testUser, command: "!join" }), "Đã chạy !join")}>
                      !join
                    </button>
                    <button type="button" className="btn-secondary btn-xs shrink-0" onClick={() => void run("cmd-top", () => api.post("/spin/test/command", { username: testUser, command: "!top" }), "Đã chạy !top")}>
                      !top
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <section className="panel flex flex-col p-5">
            <h3 className="mb-3 font-display text-lg font-semibold text-rice">Dòng sự kiện</h3>
            <div className="scroll-thin flex-1 space-y-1.5 pr-1" style={{ maxHeight: 420 }}>
              {events.length === 0 ? (
                <p className="py-6 text-center text-xs text-rice/30">Chưa có sự kiện nào.</p>
              ) : (
                events.map((evt, i) => (
                  <div key={i} className="rounded-lg border border-white/[0.06] bg-ink-950/70 px-2.5 py-1.5 text-xs">
                    <span className="font-semibold text-gold-300">{String(evt.event ?? "event")}</span>
                    <span className="ml-2 text-rice/55">{String(evt.message ?? evt.name ?? "")}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === "tops" && (
        <section className="panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-rice">Con quay ({topsQuery.data?.tops.length ?? 0})</h3>
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={() =>
                setEditor({
                  section: "tops",
                  id: "new",
                  text: formatJson({
                    key: `top_${Date.now()}`,
                    name: "Con quay mới",
                    family: "balance",
                    description: "",
                    stats: { hp: 120, attack: 10, defense: 8, speed: 1, spin_power: 1, stamina: 1, weight: 1, crit_rate: 0.08 },
                    design: { shape: "equinox", primary: "#f5c451", secondary: "#131a2a", accent: "#2dd4bf", glow: "#f5c451", scale: { radius: 0.42, height: 0.34 } },
                    enabled: true,
                  }),
                })
              }
            >
              Thêm con quay
            </button>
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {(topsQuery.data?.tops ?? []).map((top) => (
              <div key={top.key} className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-rice/90">{top.name}</p>
                    <p className="text-[10px] uppercase tracking-wider text-rice/30">
                      {top.key} · {top.family}
                    </p>
                  </div>
                  <span className="h-6 w-6 shrink-0 rounded-full border border-white/20" style={{ background: top.design?.glow ?? "#f5c451" }} />
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1 text-[10px] text-rice/45">
                  <span>HP {top.stats.hp}</span>
                  <span>ATK {top.stats.attack}</span>
                  <span>DEF {top.stats.defense}</span>
                  <span>SPD {top.stats.speed}</span>
                </div>
                <div className="mt-2 flex gap-1.5">
                  <button type="button" className="btn-secondary btn-xs flex-1 justify-center" onClick={() => setEditor({ section: "tops", id: top.key, text: formatJson(top) })}>
                    Sửa
                  </button>
                  <button type="button" className="btn-danger btn-xs" onClick={() => void run(`del-top-${top.key}`, () => api.del(`/spin/tops/${top.key}`), "Đã xoá con quay", () => topsQuery.refetch())}>
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "buffs" && (
        <section className="panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-rice">Buff ({buffsQuery.data?.buffs.length ?? 0})</h3>
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={() =>
                setEditor({
                  section: "buffs",
                  id: "new",
                  text: formatJson({
                    key: `buff_${Date.now()}`,
                    name: "Buff mới",
                    duration: 10,
                    max_stack: 1,
                    stack_rule: "refresh",
                    params: { attack_mult: 1.2 },
                    color: "#f5c451",
                    enabled: true,
                  }),
                })
              }
            >
              Thêm buff
            </button>
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {(buffsQuery.data?.buffs ?? []).map((buff) => (
              <div key={buff.key} className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-rice/90">{buff.name}</p>
                  <span className="h-3 w-3 rounded-full" style={{ background: buff.color }} />
                </div>
                <p className="text-[10px] text-rice/35">
                  {buff.key} · {buff.duration}s · stack {buff.max_stack} · {buff.stack_rule}
                </p>
                <div className="mt-2 flex gap-1.5">
                  <button type="button" className="btn-secondary btn-xs flex-1 justify-center" onClick={() => setEditor({ section: "buffs", id: buff.key, text: formatJson(buff) })}>
                    Sửa
                  </button>
                  <button type="button" className="btn-danger btn-xs" onClick={() => void run(`del-buff-${buff.key}`, () => api.del(`/spin/buffs/${buff.key}`), "Đã xoá buff", () => buffsQuery.refetch())}>
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "gifts" && (
        <section className="panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-rice">Gift mapping ({giftsQuery.data?.gifts.length ?? 0})</h3>
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={() =>
                setEditor({
                  section: "gifts",
                  id: "new",
                  text: formatJson({
                    gift_key: `gift_${Date.now()}`,
                    gift_name: "Tên quà",
                    tier: "small",
                    coins: 1,
                    action: "summon_top",
                    payload: { pool: "standard" },
                    enabled: true,
                  }),
                })
              }
            >
              Thêm mapping
            </button>
          </div>
          <div className="table-shell">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Quà</th>
                  <th>Key</th>
                  <th>Tier</th>
                  <th>Coins</th>
                  <th>Hành động</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(giftsQuery.data?.gifts ?? []).map((gift) => (
                  <tr key={gift.gift_key}>
                    <td className="font-semibold text-rice/85">{gift.gift_name}</td>
                    <td className="font-mono text-xs text-gold-300">{gift.gift_key}</td>
                    <td>{gift.tier}</td>
                    <td className="tabular">{gift.coins}</td>
                    <td>{gift.action}</td>
                    <td className="space-x-1.5 text-right">
                      <button type="button" className="btn-secondary btn-xs" onClick={() => setEditor({ section: "gifts", id: gift.gift_key, text: formatJson(gift) })}>
                        Sửa
                      </button>
                      <button type="button" className="btn-danger btn-xs" onClick={() => void run(`del-gift-${gift.gift_key}`, () => api.del(`/spin/gifts/${encodeURIComponent(gift.gift_key)}`), "Đã xoá mapping", () => giftsQuery.refetch())}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "settings" && (
        <div className="grid gap-4 md:grid-cols-3">
          {(["rounds", "arena", "tiktok"] as const).map((key) => (
            <section key={key} className="panel p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-base font-semibold capitalize text-rice">{key}</h3>
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={() => setEditor({ section: `settings-${key}` as Editor["section"], id: key, text: formatJson(settingsQuery.data?.[key] ?? {}) })}
                >
                  Sửa JSON
                </button>
              </div>
              <pre className="scroll-thin max-h-[360px] text-[10px] leading-relaxed text-rice/45">{formatJson(settingsQuery.data?.[key] ?? {})}</pre>
            </section>
          ))}
        </div>
      )}

      {editor && (
        <section className="panel border-gold-400/25 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-rice">
              Sửa {editor.section} <span className="text-sm font-normal text-rice/35">({editor.id})</span>
            </h3>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost btn-xs" onClick={() => setEditor(null)}>
                Đóng
              </button>
              <button type="button" className="btn-primary btn-xs" disabled={busy !== null} onClick={saveEditor}>
                <Save className="h-3.5 w-3.5" /> Lưu
              </button>
            </div>
          </div>
          <textarea
            className="textarea min-h-[320px] font-mono text-xs leading-relaxed"
            spellCheck={false}
            value={editor.text}
            onChange={(e) => setEditor({ ...editor, text: e.target.value })}
          />
        </section>
      )}
    </div>
  );
};
