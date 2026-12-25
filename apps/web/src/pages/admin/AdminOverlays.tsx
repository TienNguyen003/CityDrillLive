import { useEffect, useState } from "react";
import {
  Check,
  Clipboard,
  Copy,
  Eye,
  ExternalLink,
  KeyRound,
  MonitorPlay,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { BATTLE_THEME_LABEL } from "@vlg/shared";
import type { BattleTheme, OverlayConfig } from "@vlg/shared";
import { api, errorMessage } from "../../lib/api";
import { useApiQuery } from "../../lib/hooks";
import { useToast } from "../../components/ui/Toast";
import { AdminPageHeader, AdminPanel } from "../../components/admin/AdminPage";
import { ConfirmDialog } from "../../components/ui/Modal";
import { RangeField, SelectField, Toggle } from "../../components/ui/Form";
import { ErrorBlock, LoadingBlock } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";

interface OverlayData {
  token: string;
  urls: Record<string, string>;
  battle: OverlayConfig;
  drill: OverlayConfig;
  resolutions: string[];
}

export const AdminOverlays = () => {
  const toast = useToast();
  const query = useApiQuery<OverlayData>("/overlays");
  const [battleCfg, setBattleCfg] = useState<OverlayConfig | null>(null);
  const [drillCfg, setDrillCfg] = useState<OverlayConfig | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [preview, setPreview] = useState<"battle" | "drill" | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!query.data) return;
    setBattleCfg(query.data.battle);
    setDrillCfg(query.data.drill);
  }, [query.data]);

  const copy = async (key: string, value: string) => {
    const full = `${window.location.origin}${value}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopied(key);
      toast.success("Đã sao chép URL", full);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      toast.error("Không sao chép được", "Trình duyệt chặn clipboard. Hãy sao chép thủ công.");
    }
  };

  const saveConfig = async (which: "battle" | "drill") => {
    const config = which === "battle" ? battleCfg : drillCfg;
    if (!config) return;
    setSaving(which);
    try {
      await api.post("/overlays/config", { which, config });
      toast.success(`Đã lưu cấu hình overlay ${which === "battle" ? "Vietnam Battle" : "Deep Drill"}`);
      query.refetch();
    } catch (error) {
      toast.error("Không lưu được cấu hình", errorMessage(error));
    } finally {
      setSaving(null);
    }
  };

  const rotate = async () => {
    setConfirmRotate(false);
    try {
      const result = await api.post<{ token: string }>("/overlays/token/rotate");
      toast.success("Đã tạo token mới", "Các overlay đang mở cần được tải lại với URL mới.");
      query.refetch();
      void result;
    } catch (error) {
      toast.error("Không tạo được token", errorMessage(error));
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="OBS / TikTok LIVE Studio"
        title="Quản lý overlay"
        description="Browser Source trong suốt 1920×1080 cho từng game. Cấu hình qua URL: token, theme, hiển thị, tỉ lệ và cường độ animation."
        actions={<span className="chip-jade">Overlay độc lập</span>}
      />

      {query.error ? (
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      ) : !query.data ? (
        <div className="panel">
          <LoadingBlock />
        </div>
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <UrlCard
              title="Overlay Vietnam Battle"
              path={query.data.urls.battle ?? ""}
              icon={<Sparkles className="h-4 w-4" />}
              accent="lacquer"
              copied={copied === "battle"}
              onCopy={() => void copy("battle", query.data!.urls.battle ?? "")}
              onPreview={() => setPreview(preview === "battle" ? null : "battle")}
            />
            <UrlCard
              title="Overlay Deep Drill"
              path={query.data.urls.drill ?? ""}
              icon={<MonitorPlay className="h-4 w-4" />}
              accent="jade"
              copied={copied === "drill"}
              onCopy={() => void copy("drill", query.data!.urls.drill ?? "")}
              onPreview={() => setPreview(preview === "drill" ? null : "drill")}
            />
          </div>

          {preview && (
            <AdminPanel
              className="mt-4"
              title={`Xem trước overlay ${preview === "battle" ? "Vietnam Battle" : "Deep Drill"}`}
              subtitle="Nền ca-rô tượng trưng cho vùng trong suốt trong OBS"
              icon={<Eye className="h-4 w-4" />}
              actions={
                <button type="button" className="btn-ghost btn-xs" onClick={() => setPreview(null)}>
                  Đóng
                </button>
              }
            >
              <div
                className="relative aspect-video overflow-hidden rounded-xl border border-white/10"
                style={{
                  backgroundColor: "#0b1020",
                  backgroundImage:
                    "linear-gradient(45deg, rgba(255,255,255,0.05) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.05) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.05) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.05) 75%)",
                  backgroundSize: "28px 28px",
                  backgroundPosition: "0 0, 0 14px, 14px -14px, -14px 0px",
                }}
              >
                <iframe
                  title="Xem trước overlay"
                  src={preview === "battle" ? query.data.urls.battle : query.data.urls.drill}
                  className="absolute inset-0 h-full w-full border-0"
                />
              </div>
            </AdminPanel>
          )}

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            {battleCfg && (
              <AdminPanel
                title="Cấu hình Vietnam Battle"
                icon={<SlidersHorizontal className="h-4 w-4" />}
                actions={
                  <button type="button" className="btn-primary btn-xs" onClick={() => void saveConfig("battle")} disabled={saving === "battle"}>
                    <Save className="h-3 w-3" /> {saving === "battle" ? "Đang lưu..." : "Lưu"}
                  </button>
                }
              >
                <OverlayConfigFields config={battleCfg} onChange={setBattleCfg} game="battle" />
              </AdminPanel>
            )}
            {drillCfg && (
              <AdminPanel
                title="Cấu hình Deep Drill"
                icon={<SlidersHorizontal className="h-4 w-4" />}
                actions={
                  <button type="button" className="btn-primary btn-xs" onClick={() => void saveConfig("drill")} disabled={saving === "drill"}>
                    <Save className="h-3 w-3" /> {saving === "drill" ? "Đang lưu..." : "Lưu"}
                  </button>
                }
              >
                <OverlayConfigFields config={drillCfg} onChange={setDrillCfg} game="drill" />
              </AdminPanel>
            )}
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <AdminPanel title="Token overlay" icon={<KeyRound className="h-4 w-4" />}>
              <p className="text-[11px] leading-relaxed text-rice/35">
                Token chỉ dùng để đọc overlay, không cấp quyền quản trị. Không đặt thông tin đăng nhập admin hay khoá livestream trong URL overlay.
              </p>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-ink-950/60 px-3 py-2">
                <code className="min-w-0 flex-1 truncate font-mono text-xs text-rice/60">
                  {showToken ? query.data.token : "•".repeat(Math.min(36, query.data.token.length))}
                </code>
                <button type="button" className="btn-ghost btn-xs" onClick={() => setShowToken((v) => !v)}>
                  <Eye className="h-3.5 w-3.5" /> {showToken ? "Ẩn" : "Hiện"}
                </button>
                <button type="button" className="btn-ghost btn-xs" onClick={() => void navigator.clipboard.writeText(query.data!.token)}>
                  <Clipboard className="h-3.5 w-3.5" />
                </button>
              </div>
              <button type="button" className="btn-danger btn-xs mt-3" onClick={() => setConfirmRotate(true)}>
                <RotateCw className="h-3 w-3" /> Tạo token mới
              </button>
            </AdminPanel>

            <AdminPanel title="Thiết lập OBS nhanh" icon={<MonitorPlay className="h-4 w-4" />}>
              <ol className="list-decimal space-y-2 pl-4 text-[11px] leading-relaxed text-rice/40">
                <li>Thêm <strong className="text-rice/65">Browser Source</strong> trong OBS hoặc TikTok LIVE Studio.</li>
                <li>Dán URL overlay (đã kèm token) vào ô URL.</li>
                <li>Đặt kích thước <strong className="text-rice/65">1920×1080</strong> (khuyến nghị; 1280×720 và 2560×1440 đều được hỗ trợ nhờ bộ thu phóng), tick "Shutdown source when not visible" nếu cần.</li>
                <li>Để nền trong suốt - không thêm lớp phủ nền.</li>
                <li>Nhấn "Refresh cache of current page" sau khi đổi cấu hình.</li>
              </ol>
              <a href="/overlay/battle" target="_blank" rel="noreferrer" className="btn-secondary btn-xs mt-4">
                <ExternalLink className="h-3 w-3" /> Mở route overlay
              </a>
            </AdminPanel>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmRotate}
        title="Tạo token overlay mới?"
        message="Token cũ sẽ ngừng hiệu lực ngay lập tức. Mọi overlay đang mở phải được cập nhật URL mới."
        confirmLabel="Tạo token mới"
        onCancel={() => setConfirmRotate(false)}
        onConfirm={() => void rotate()}
      />
    </div>
  );
};

const OverlayConfigFields = ({
  config,
  onChange,
  game,
}: {
  config: OverlayConfig;
  onChange: (config: OverlayConfig) => void;
  game: "battle" | "drill";
}) => (
  <div className="space-y-4">
    <div className="grid gap-4 md:grid-cols-2">
      {game === "battle" && (
        <SelectField label="Theme" value={config.theme} onChange={(e) => onChange({ ...config, theme: e.target.value as BattleTheme })}>
          {Object.entries(BATTLE_THEME_LABEL).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </SelectField>
      )}
      {game === "battle" && (
        <SelectField
          label="Cường độ animation"
          value={config.animationIntensity}
          onChange={(e) => onChange({ ...config, animationIntensity: e.target.value as OverlayConfig["animationIntensity"] })}
        >
          <option value="low">Thấp</option>
          <option value="normal">Vừa</option>
          <option value="high">Cao</option>
        </SelectField>
      )}
      {game === "drill" && (
        <div className="md:col-span-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[10px] leading-relaxed text-rice/30">
          Overlay Deep Drill dùng chung khung 1920×1080, hỗ trợ ẩn/hiện điểm số và nhật ký, tỉ lệ hiển thị và nền trong suốt. Theme áp dụng cho Vietnam Battle.
        </div>
      )}
    </div>
    <RangeField label="Tỉ lệ hiển thị" value={config.scale} min={0.5} max={1.5} step={0.05} suffix="×" onChange={(scale) => onChange({ ...config, scale })} />
    <div className="grid gap-3 sm:grid-cols-2">
      <Toggle checked={config.showScore} onChange={(v) => onChange({ ...config, showScore: v })} label="Hiện điểm số" />
      <Toggle checked={config.showFeed} onChange={(v) => onChange({ ...config, showFeed: v })} label="Hiện dòng sự kiện" />
      {game === "battle" && (
        <Toggle checked={config.showSpotlight} onChange={(v) => onChange({ ...config, showSpotlight: v })} label="Hiện spotlight" />
      )}
      <Toggle checked={config.transparent} onChange={(v) => onChange({ ...config, transparent: v })} label="Nền trong suốt" description="Nên bật cho OBS." />
    </div>
  </div>
);

const UrlCard = ({
  title,
  path,
  icon,
  accent,
  copied,
  onCopy,
  onPreview,
}: {
  title: string;
  path: string;
  icon: React.ReactNode;
  accent: "lacquer" | "jade";
  copied: boolean;
  onCopy: () => void;
  onPreview: () => void;
}) => (
  <div className={cx("panel relative overflow-hidden p-4", accent === "lacquer" ? "border-lacquer-500/15" : "border-jade-400/15")}>
    <div className={cx("pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full blur-2xl", accent === "lacquer" ? "bg-radial-red" : "bg-radial-jade")} />
    <div className="flex items-center gap-2">
      <span className={cx("flex h-8 w-8 items-center justify-center rounded-lg border", accent === "lacquer" ? "border-lacquer-500/25 bg-lacquer-600/10 text-lacquer-300" : "border-jade-400/25 bg-jade-500/10 text-jade-300")}>
        {icon}
      </span>
      <p className="text-sm font-semibold text-rice/85">{title}</p>
    </div>
    <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-white/10 bg-ink-950/60 px-2.5 py-1.5">
      <code className="min-w-0 flex-1 truncate font-mono text-[10px] text-rice/45">{path}</code>
      <button type="button" onClick={onCopy} className="btn-ghost btn-xs shrink-0" aria-label="Sao chép URL">
        {copied ? <Check className="h-3.5 w-3.5 text-jade-300" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
    <div className="mt-2 flex gap-1.5">
      <button type="button" onClick={onCopy} className="btn-secondary btn-xs flex-1">
        <Copy className="h-3 w-3" /> Sao chép
      </button>
      <button type="button" onClick={onPreview} className="btn-secondary btn-xs flex-1">
        <Eye className="h-3 w-3" /> Xem trước
      </button>
      <a href={path} target="_blank" rel="noreferrer" className="btn-ghost btn-xs" aria-label="Mở tab mới">
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  </div>
);
