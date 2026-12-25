import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ExternalLink,
  Gift,
  Home,
  Pause,
  Play,
  Save,
  Send,
  Settings,
  Terminal,
  Users,
} from "lucide-react";
import { useApiQuery } from "../../lib/hooks";
import { api, errorMessage } from "../../lib/api";
import { useToast } from "../../components/ui/Toast";
import { SectionHeading, StatCard, Tabs } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";

type TabId = "control" | "players" | "settings";

interface MiniState {
  server_time?: string;
  city?: {
    active_zone?: string;
    total_players?: number;
    players_online?: number;
    announcement?: string;
    status?: string;
    width_tiles?: number;
    height_tiles?: number;
    [key: string]: unknown;
  };
  camera?: { mode?: string; zoom?: number; focus_label?: string };
  npcs?: Array<{ id?: string; name?: string; role?: string }>;
  citizens?: Array<{ username?: string; display_name?: string; level?: number }>;
  db?: { ok?: boolean; message?: string };
}

interface MiniPlayer {
  id: number | string;
  username: string;
  display_name: string;
  level?: number;
  exp?: number;
  coins?: number;
  house_level?: number | null;
  house_tile_x?: number | null;
  house_tile_y?: number | null;
}

interface MiniHouse {
  id: number | string;
  player: string | null;
  level: number;
  tile_x: number;
  tile_y: number;
  skin_key?: string;
}

interface MiniSetting {
  key: string;
  value: string;
  value_type?: string;
  description?: string | null;
}

export const AdminMiniWorld = () => {
  const toast = useToast();
  const [tab, setTab] = useState<TabId>("control");
  const [busy, setBusy] = useState<string | null>(null);
  const [testUser, setTestUser] = useState("viewer01");
  const [command, setCommand] = useState("!join");
  const [giftName, setGiftName] = useState("Rose");
  const [newSetting, setNewSetting] = useState({ key: "", value: "", value_type: "string", description: "" });

  const stateQuery = useApiQuery<MiniState>("/miniworld/state");
  const playersQuery = useApiQuery<{ ok: boolean; items: MiniPlayer[] }>("/miniworld/admin/players");
  const housesQuery = useApiQuery<{ ok: boolean; items: MiniHouse[] }>("/miniworld/admin/houses");
  const settingsQuery = useApiQuery<{ ok: boolean; items: MiniSetting[] }>("/miniworld/admin/settings");
  const queueQuery = useApiQuery<{ ok: boolean; size: number; recent_limit_keys: number }>("/miniworld/admin/queue");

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

  const city = stateQuery.data?.city;

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Thế Giới Mini Live"
        title="Thành phố pixel tương tác"
        description="Điều khiển camera, cư dân, NPC, quà tặng và cấu hình thành phố trên cùng admin với các game khác."
        actions={
          <Link to="/miniworld" target="_blank" className="btn-secondary btn-xs">
            <ExternalLink className="h-3.5 w-3.5" /> Mở thành phố
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Trạng thái"
          value={city?.status ?? "running"}
          hint={`Khu vực: ${city?.active_zone ?? "central_plaza"}`}
          icon={<Activity className="h-3.5 w-3.5" />}
          accent="gold"
        />
        <StatCard
          label="Cư dân online"
          value={String(city?.players_online ?? stateQuery.data?.citizens?.length ?? 0)}
          hint={`Tổng: ${city?.total_players ?? 0}`}
          icon={<Users className="h-3.5 w-3.5" />}
          accent="jade"
        />
        <StatCard
          label="NPC"
          value={String(stateQuery.data?.npcs?.length ?? 0)}
          hint={stateQuery.data?.camera?.focus_label ?? "Camera tự động"}
          icon={<Home className="h-3.5 w-3.5" />}
          accent="plain"
        />
        <StatCard
          label="Hàng đợi sự kiện"
          value={String(queueQuery.data?.size ?? 0)}
          hint={stateQuery.data?.db?.ok ? "SQLite sẵn sàng" : stateQuery.data?.db?.message ?? "Đang kiểm tra"}
          icon={<Gift className="h-3.5 w-3.5" />}
          accent="red"
        />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "control", label: "Điều khiển" },
          { id: "players", label: "Người chơi & nhà" },
          { id: "settings", label: "Cài đặt" },
        ]}
      />

      {tab === "control" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <section className="panel p-5">
              <h3 className="mb-4 font-display text-lg font-semibold text-rice">Thành phố</h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => void run("pause", () => api.post("/miniworld/admin/pause"), "Đã tạm dừng thành phố", () => stateQuery.refetch())}>
                  <Pause className="h-3.5 w-3.5" /> Tạm dừng
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => void run("resume", () => api.post("/miniworld/admin/resume"), "Đã tiếp tục thành phố", () => stateQuery.refetch())}>
                  <Play className="h-3.5 w-3.5" /> Tiếp tục
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => void run("save", () => api.post("/miniworld/admin/save"), "Đã lưu snapshot thành phố")}>
                  <Save className="h-3.5 w-3.5" /> Lưu snapshot
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== null} onClick={() => void run("auto", () => api.post("/miniworld/camera/auto"), "Camera về chế độ tự động")}>
                  Camera tự động
                </button>
              </div>
              <p className="mt-4 rounded-xl border border-white/[0.06] bg-ink-950/60 px-3 py-2 text-xs text-rice/50">
                {city?.announcement ?? "Chưa có thông báo nào từ thành phố."}
              </p>
            </section>

            <section className="panel p-5">
              <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-rice">
                <Terminal className="h-4 w-4 text-gold-400" /> Công cụ test
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                  <p className="label">Lệnh chat</p>
                  <div className="flex gap-2">
                    <input className="input py-1.5 text-sm" value={testUser} onChange={(e) => setTestUser(e.target.value)} placeholder="Username" />
                    <select className="select w-auto py-1.5 text-sm" value={command} onChange={(e) => setCommand(e.target.value)}>
                      {["!join", "!home", "!top", "!city", "!help"].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <button type="button" className="btn-secondary btn-xs shrink-0" onClick={() => void run("cmd", () => api.post("/miniworld/command", { username: testUser, command }), "Đã gửi lệnh", () => stateQuery.refetch())}>
                      <Send className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                  <p className="label">Gửi quà</p>
                  <div className="flex gap-2">
                    <input className="input py-1.5 text-sm" value={testUser} onChange={(e) => setTestUser(e.target.value)} placeholder="Username" />
                    <select className="select w-auto py-1.5 text-sm" value={giftName} onChange={(e) => setGiftName(e.target.value)}>
                      {["Rose", "Ice Cream", "Fireworks", "Rainbow", "Lucky Cat", "UFO", "Meteor", "Dragon"].map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                    <button type="button" className="btn-secondary btn-xs shrink-0" onClick={() => void run("gift", () => api.post("/miniworld/gift", { username: testUser, gift_name: giftName, quantity: 1 }), "Đã gửi quà", () => stateQuery.refetch())}>
                      <Gift className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <section className="panel p-5">
            <h3 className="mb-3 font-display text-lg font-semibold text-rice">Cư dân đang ở thành phố</h3>
            <div className="scroll-thin max-h-[420px] space-y-1.5 pr-1">
              {(stateQuery.data?.citizens ?? []).length === 0 ? (
                <p className="py-4 text-center text-xs text-rice/30">Chưa có cư dân nào.</p>
              ) : (
                stateQuery.data!.citizens!.map((c, i) => (
                  <div key={`${c.username}-${i}`} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-ink-950/60 px-2.5 py-1.5 text-xs">
                    <span className="truncate font-semibold text-rice/80">{c.display_name ?? c.username}</span>
                    <span className="chip-gold shrink-0 text-[10px]">Lv.{c.level ?? 1}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === "players" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <section className="panel p-5">
            <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-rice">
              <Users className="h-4 w-4 text-gold-400" /> Người chơi
            </h3>
            <div className="table-shell">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th>Cấp</th>
                    <th>Xu</th>
                    <th>Nhà</th>
                  </tr>
                </thead>
                <tbody>
                  {(playersQuery.data?.items ?? []).map((p) => (
                    <tr key={p.id}>
                      <td className="font-semibold text-rice/85">{p.display_name || p.username}</td>
                      <td>Lv.{p.level ?? 1}</td>
                      <td className="tabular text-gold-300">{p.coins ?? 0}</td>
                      <td className="text-xs text-rice/45">
                        {p.house_tile_x !== null && p.house_tile_x !== undefined ? `(${p.house_tile_x}, ${p.house_tile_y}) · Lv.${p.house_level ?? 1}` : "—"}
                      </td>
                    </tr>
                  ))}
                  {(playersQuery.data?.items ?? []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-rice/30">Chưa có người chơi.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel p-5">
            <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-rice">
              <Home className="h-4 w-4 text-jade-300" /> Nhà trên bản đồ
            </h3>
            <div className="table-shell">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Chủ nhà</th>
                    <th>Cấp</th>
                    <th>Ô</th>
                    <th>Skin</th>
                  </tr>
                </thead>
                <tbody>
                  {(housesQuery.data?.items ?? []).map((h) => (
                    <tr key={h.id}>
                      <td className="font-semibold text-rice/85">{h.player ?? "—"}</td>
                      <td>Lv.{h.level}</td>
                      <td className="tabular">({h.tile_x}, {h.tile_y})</td>
                      <td className="text-xs text-rice/40">{h.skin_key ?? "default"}</td>
                    </tr>
                  ))}
                  {(housesQuery.data?.items ?? []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-rice/30">Chưa có nhà nào.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === "settings" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="panel space-y-3 p-5 lg:col-span-2">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-rice">
              <Settings className="h-4 w-4 text-gold-400" /> Cài đặt game
            </h3>
            <div className="table-shell">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Giá trị</th>
                    <th>Kiểu</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(settingsQuery.data?.items ?? []).map((s) => (
                    <SettingRow key={s.key} setting={s} onSaved={() => settingsQuery.refetch()} run={run} />
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel space-y-3 p-5">
            <h3 className="font-display text-lg font-semibold text-rice">Thêm / cập nhật</h3>
            <label className="block">
              <span className="label">Key</span>
              <input className="input" value={newSetting.key} onChange={(e) => setNewSetting({ ...newSetting, key: e.target.value })} placeholder="gift_mapping" />
            </label>
            <label className="block">
              <span className="label">Giá trị</span>
              <textarea className="textarea font-mono text-xs" value={newSetting.value} onChange={(e) => setNewSetting({ ...newSetting, value: e.target.value })} placeholder='{"Rose": {"value": 1}}' />
            </label>
            <label className="block">
              <span className="label">Kiểu</span>
              <select className="select" value={newSetting.value_type} onChange={(e) => setNewSetting({ ...newSetting, value_type: e.target.value })}>
                {["string", "json", "int", "float", "bool"].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Mô tả</span>
              <input className="input" value={newSetting.description} onChange={(e) => setNewSetting({ ...newSetting, description: e.target.value })} />
            </label>
            <button
              type="button"
              className="btn-primary w-full justify-center"
              disabled={!newSetting.key || busy !== null}
              onClick={() =>
                void run("save-setting", () => api.post("/miniworld/admin/settings", newSetting), "Đã lưu cài đặt", () => {
                  settingsQuery.refetch();
                  setNewSetting({ key: "", value: "", value_type: "string", description: "" });
                })
              }
            >
              Lưu cài đặt
            </button>
          </section>
        </div>
      )}
    </div>
  );
};

const SettingRow = ({
  setting,
  onSaved,
  run,
}: {
  setting: MiniSetting;
  onSaved: () => void;
  run: (key: string, fn: () => Promise<unknown>, success: string, after?: () => void) => Promise<void>;
}) => {
  const [value, setValue] = useState(setting.value);
  const dirty = value !== setting.value;
  return (
    <tr>
      <td className="font-mono text-xs text-gold-300">{setting.key}</td>
      <td>
        <input className="input w-full py-1 text-xs" value={value} onChange={(e) => setValue(e.target.value)} />
      </td>
      <td className="text-xs text-rice/40">{setting.value_type ?? "string"}</td>
      <td className="text-right">
        <button
          type="button"
          className={cx("btn-secondary btn-xs", !dirty && "opacity-40")}
          disabled={!dirty}
          onClick={() =>
            void run(
              `set-${setting.key}`,
              () => api.post("/miniworld/admin/settings", { key: setting.key, value, value_type: setting.value_type, description: setting.description }),
              "Đã cập nhật",
              onSaved,
            )
          }
        >
          Lưu
        </button>
      </td>
    </tr>
  );
};
