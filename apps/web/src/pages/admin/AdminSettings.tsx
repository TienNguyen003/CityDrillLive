import { useEffect, useState } from "react";
import {
  Database,
  KeyRound,
  Save,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
} from "lucide-react";
import { formatNumber, LIKE_TEAM_POLICY_LABEL } from "@vlg/shared";
import { api, errorMessage } from "../../lib/api";
import { useApiQuery } from "../../lib/hooks";
import { useAdminAuth } from "../../lib/adminAuth";
import { useToast } from "../../components/ui/Toast";
import { AdminPageHeader, AdminPanel } from "../../components/admin/AdminPage";
import { SelectField, TextField } from "../../components/ui/Form";
import { LoadingBlock } from "../../components/ui/Misc";
import { formatUptime } from "../../lib/time";

interface SettingsData {
  settings: Record<string, unknown>;
  keys: string[];
}

interface RoleRow {
  id: string;
  name: string;
  description: string;
}

interface ServerOverview {
  server: { status: string; version: string; uptimeSec: number; socketClients: number; memoryMb: number; platform: string; node: string };
  counts: { provinces: number; matches: number; eventsToday: number; gifts: number };
}

export const AdminSettings = () => {
  const toast = useToast();
  const { user } = useAdminAuth();
  const settingsQuery = useApiQuery<SettingsData>("/settings");
  const rolesQuery = useApiQuery<{ roles: RoleRow[] }>("/settings/roles");
  const overviewQuery = useApiQuery<ServerOverview>("/stats/overview");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changing, setChanging] = useState(false);

  const changePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu không khớp", "Xác nhận mật khẩu mới chưa đúng.");
      return;
    }
    setChanging(true);
    try {
      await api.post("/auth/password", { currentPassword, newPassword });
      toast.success("Đã đổi mật khẩu", "Phiên hiện tại vẫn tiếp tục hoạt động.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      toast.error("Không đổi được mật khẩu", errorMessage(error));
    } finally {
      setChanging(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="Hệ thống"
        title="Cài đặt"
        description="Tài khoản quản trị, cấu hình mặc định cho trò chơi, phân quyền và thông tin máy chủ."
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <AdminPanel title="Tài khoản của bạn" icon={<UserCog className="h-4 w-4" />}>
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-ink-950/50 p-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold-400/15 text-sm font-bold text-gold-200">
              {(user?.displayName ?? user?.username ?? "?").slice(0, 2).toUpperCase()}
            </span>
            <div>
              <p className="text-sm font-semibold text-rice/85">{user?.displayName ?? user?.username}</p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-rice/30">
                {user?.username} · {user?.role}
              </p>
            </div>
          </div>

          <div className="mt-5 divider-ornament text-[10px] uppercase tracking-[0.22em]">Đổi mật khẩu</div>
          <div className="mt-4 space-y-3">
            <TextField label="Mật khẩu hiện tại" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Mật khẩu mới" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" hint="Ít nhất 8 ký tự, có chữ và số." />
              <TextField label="Xác nhận mật khẩu" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
            </div>
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={() => void changePassword()}
              disabled={changing || !currentPassword || !newPassword}
            >
              <KeyRound className="h-3 w-3" /> {changing ? "Đang đổi..." : "Đổi mật khẩu"}
            </button>
          </div>
        </AdminPanel>

        <AdminPanel
          title="Cấu hình mặc định"
          subtitle="Áp dụng cho trận / phiên mới"
          icon={<SlidersHorizontal className="h-4 w-4" />}
        >
          {settingsQuery.loading && !settingsQuery.data ? (
            <LoadingBlock />
          ) : settingsQuery.data ? (
            <div className="space-y-4">
              <JsonSetting
                settingKey="battle.defaultConfig"
                label="Cấu hình trận mặc định (JSON)"
                value={settingsQuery.data.settings["battle.defaultConfig"]}
                onSaved={settingsQuery.refetch}
              />
              <SelectSetting
                settingKey="battle.giftTeamPolicy"
                label="Đội nhận điểm quà tặng"
                value={String(settingsQuery.data.settings["battle.giftTeamPolicy"] ?? "split")}
                options={Object.entries(LIKE_TEAM_POLICY_LABEL)}
                onSaved={settingsQuery.refetch}
              />
              <NumberSetting
                settingKey="livestream.autoDemoIntervalSec"
                label="Chu kỳ tự động mô phỏng (giây)"
                value={Number(settingsQuery.data.settings["livestream.autoDemoIntervalSec"] ?? 6)}
                onSaved={settingsQuery.refetch}
              />
              <JsonSetting
                settingKey="drill.actionsEnabled"
                label="Hành động Deep Drill được bật (JSON)"
                value={settingsQuery.data.settings["drill.actionsEnabled"]}
                onSaved={settingsQuery.refetch}
              />
            </div>
          ) : null}
          <p className="mt-4 text-[10px] leading-relaxed text-rice/25">
            Cấu hình nâng cao được lưu dạng JSON trong bảng <code className="text-rice/40">settings</code>. Token overlay được quản lý tại trang Overlay.
          </p>
        </AdminPanel>

        <AdminPanel title="Phân quyền" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="space-y-2">
            {(rolesQuery.data?.roles ?? [
              { id: "owner", name: "Chủ sở hữu", description: "Toàn quyền, kể cả cấu hình hệ thống." },
              { id: "operator", name: "Người vận hành", description: "Điều khiển game và chỉnh nội dung." },
              { id: "viewer", name: "Chỉ xem", description: "Chỉ xem bảng điều khiển." },
            ]).map((role) => (
              <div key={role.id} className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-ink-950/40 px-3 py-2.5">
                <span className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-lg border border-gold-400/20 bg-gold-400/[0.07] text-[10px] font-bold uppercase text-gold-300">
                  {role.id.slice(0, 1)}
                </span>
                <div>
                  <p className="text-xs font-semibold text-rice/80">
                    {role.name} <span className="ml-1 font-mono text-[9px] font-normal text-rice/25">{role.id}</span>
                  </p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-rice/35">{role.description}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-rice/25">
            Tài khoản đầu tiên có vai trò <code className="text-rice/40">owner</code>. Quản lý người dùng khác qua cơ sở dữ liệu trong phiên bản này.
          </p>
        </AdminPanel>

        <AdminPanel title="Máy chủ & dữ liệu" icon={<Server className="h-4 w-4" />}>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {[
              ["Trạng thái", overviewQuery.data?.server.status ?? "online"],
              ["Phiên bản", overviewQuery.data?.server.version ?? "1.0.0"],
              ["Hoạt động", formatUptime(overviewQuery.data?.server.uptimeSec ?? 0)],
              ["Socket", `${overviewQuery.data?.server.socketClients ?? 0} kết nối`],
              ["Node", overviewQuery.data?.server.node ?? "-"],
              ["RAM", `${overviewQuery.data?.server.memoryMb ?? 0} MB`],
              ["Tỉnh thành", formatNumber(overviewQuery.data?.counts.provinces ?? 63)],
              ["Trận đấu", formatNumber(overviewQuery.data?.counts.matches ?? 0)],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
                <p className="text-[9px] uppercase tracking-wider text-rice/25">{label}</p>
                <p className="mt-0.5 truncate font-semibold text-rice/70">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-gold-400/15 bg-gold-400/[0.04] p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gold-200/70">
              <Database className="h-3 w-3" /> Sao lưu cơ sở dữ liệu
            </p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-rice/35">
              Dữ liệu nằm trong tệp SQLite <code className="text-rice/50">apps/server/data/vietnam-live-games.db</code>. Sao lưu định kỳ bằng cách dừng máy chủ và sao chép tệp (kèm <code>-wal</code> nếu có), hoặc dùng <code>sqlite3 .backup</code>. Xem README để biết quy trình triển khai.
            </p>
          </div>
        </AdminPanel>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Trình sửa cấu hình
// ---------------------------------------------------------------------------

const JsonSetting = ({
  settingKey,
  label,
  value,
  onSaved,
}: {
  settingKey: string;
  label: string;
  value: unknown;
  onSaved: () => void;
}) => {
  const toast = useToast();
  const [text, setText] = useState(() => JSON.stringify(value ?? null, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setText(JSON.stringify(value ?? null, null, 2));
  }, [value]);

  const save = async () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setError("JSON không hợp lệ.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await api.put(`/settings/${settingKey}`, { value: parsed });
      toast.success("Đã lưu cấu hình", settingKey);
      onSaved();
    } catch (err) {
      toast.error("Không lưu được", errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="label !mb-0">{label}</span>
        <button type="button" className="btn-secondary btn-xs" onClick={() => void save()} disabled={saving}>
          <Save className="h-3 w-3" /> {saving ? "Đang lưu..." : "Lưu"}
        </button>
      </div>
      <textarea className="textarea min-h-[120px] font-mono text-[11px]" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      {error && <p className="mt-1 text-[10px] text-lacquer-400">{error}</p>}
      <p className="mt-1 font-mono text-[9px] text-rice/20">{settingKey}</p>
    </div>
  );
};

const SelectSetting = ({
  settingKey,
  label,
  value,
  options,
  onSaved,
}: {
  settingKey: string;
  label: string;
  value: string;
  options: Array<[string, string]>;
  onSaved: () => void;
}) => {
  const toast = useToast();
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(value), [value]);

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/settings/${settingKey}`, { value: draft });
      toast.success("Đã lưu cấu hình", settingKey);
      onSaved();
    } catch (err) {
      toast.error("Không lưu được", errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex gap-2">
        <SelectField value={draft} onChange={(e) => setDraft(e.target.value)} className="flex-1">
          {options.map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </SelectField>
        <button type="button" className="btn-secondary btn-xs mt-6 h-9 shrink-0" onClick={() => void save()} disabled={saving || draft === value}>
          Lưu
        </button>
      </div>
      <p className="mt-1 font-mono text-[9px] text-rice/20">{settingKey}</p>
    </div>
  );
};

const NumberSetting = ({
  settingKey,
  label,
  value,
  onSaved,
}: {
  settingKey: string;
  label: string;
  value: number;
  onSaved: () => void;
}) => {
  const toast = useToast();
  const [draft, setDraft] = useState(String(value));
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(String(value)), [value]);

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/settings/${settingKey}`, { value: Number(draft) });
      toast.success("Đã lưu cấu hình", settingKey);
      onSaved();
    } catch (err) {
      toast.error("Không lưu được", errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex gap-2">
        <TextField type="number" min={2} max={60} value={draft} onChange={(e) => setDraft(e.target.value)} className="flex-1" />
        <button type="button" className="btn-secondary btn-xs mt-0 h-9 shrink-0 self-start" onClick={() => void save()} disabled={saving || draft === String(value)}>
          Lưu
        </button>
      </div>
      <p className="mt-1 font-mono text-[9px] text-rice/20">{settingKey}</p>
    </div>
  );
};
