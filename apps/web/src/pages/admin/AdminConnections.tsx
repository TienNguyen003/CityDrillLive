import { useMemo, useState } from "react";
import {
  Bot,
  Cable,
  CircleSlash,
  Heart,
  MessageCircle,
  Plug,
  PlugZap,
  RefreshCw,
  Send,
  Gift as GiftIcon,
  ShieldAlert,
  UserPlus,
  Radio,
} from "lucide-react";
import { formatNumber } from "@vlg/shared";
import type { GiftMapping, LivestreamConnectionState } from "@vlg/shared";
import { api, errorMessage } from "../../lib/api";
import { useApiQuery } from "../../lib/hooks";
import { useSocketEvent } from "../../lib/socket";
import { useToast } from "../../components/ui/Toast";
import { AdminPageHeader, AdminPanel } from "../../components/admin/AdminPage";
import { Toggle } from "../../components/ui/Form";
import { ErrorBlock, LoadingBlock, StatusDot } from "../../components/ui/Misc";
import { timeAgo } from "../../lib/time";
import { cx } from "../../lib/cx";

type EventType = "comment" | "like" | "gift" | "follow" | "share";

interface LiveEventRow {
  id: string;
  type: string;
  viewerName: string;
  giftId: string | null;
  processed: boolean;
  receivedAt: number;
  payload: Record<string, unknown>;
}

const EVENT_TYPES: Array<{ id: EventType; label: string; icon: typeof Heart }> = [
  { id: "comment", label: "Bình luận", icon: MessageCircle },
  { id: "like", label: "Lượt thích", icon: Heart },
  { id: "gift", label: "Quà tặng", icon: GiftIcon },
  { id: "follow", label: "Theo dõi", icon: UserPlus },
  { id: "share", label: "Chia sẻ", icon: Send },
];

const statusTone = (status: string): "online" | "warning" | "error" | "idle" | "demo" =>
  status === "connected" ? "online" : status === "demo" ? "demo" : status === "connecting" ? "warning" : status === "error" ? "error" : "idle";

export const AdminConnections = () => {
  const toast = useToast();
  const stateQuery = useApiQuery<{ connection: LivestreamConnectionState; mode: string; autoDemo: boolean }>("/connections/state");
  const eventsQuery = useApiQuery<{ events: LiveEventRow[] }>("/connections/events?limit=60");
  const giftsQuery = useApiQuery<{ gifts: GiftMapping[] }>("/gifts");

  const [socketState, setSocketState] = useState<LivestreamConnectionState | null>(null);
  useSocketEvent<LivestreamConnectionState>("live:state", setSocketState);

  const [busy, setBusy] = useState<string | null>(null);
  const [type, setType] = useState<EventType>("comment");
  const [viewerName, setViewerName] = useState("Khán giả mô phỏng");
  const [comment, setComment] = useState("HN cố lên!");
  const [likeCount, setLikeCount] = useState(12);
  const [giftId, setGiftId] = useState("rose");
  const [giftCount, setGiftCount] = useState(1);
  const [filter, setFilter] = useState<string>("all");
  const [autoInterval, setAutoInterval] = useState(6);

  const connection = socketState ?? stateQuery.data?.connection;
  const gifts = giftsQuery.data?.gifts ?? [];
  const events = eventsQuery.data?.events ?? [];
  const filteredEvents = useMemo(() => (filter === "all" ? events : events.filter((e) => e.type === filter)), [events, filter]);

  const act = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      stateQuery.refetch();
      eventsQuery.refetch();
    } catch (error) {
      toast.error("Thao tác thất bại", errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const simulate = async () => {
    const payload: Record<string, unknown> = { type, viewerName };
    if (type === "comment") payload.comment = comment;
    if (type === "like") payload.likeCount = likeCount;
    if (type === "gift") {
      payload.giftId = giftId;
      payload.giftCount = giftCount;
    }
    setBusy("simulate");
    try {
      const result = await api.post<{
        ok: boolean;
        battle: { accepted: boolean; reason?: string } | null;
        drill: { ok: boolean; message: string } | null;
      }>("/connections/simulate", payload);
      const notes: string[] = [];
      if (result.battle && !result.battle.accepted) {
        const reason = result.battle.reason ?? "unknown";
        notes.push(
          reason === "not-running"
            ? "Vietnam Battle chưa chạy nên chưa cộng điểm."
            : reason === "duplicate"
              ? "Sự kiện trùng đã bị bỏ qua."
              : reason === "rate-limited"
                ? "Bị giới hạn tần suất."
                : reason === "spam"
                  ? "Bình luận bị coi là spam."
                  : reason === "unmapped"
                    ? "Không khớp tỉnh/đội nào (hoặc quà chưa được gán)."
                    : `Battle bỏ qua: ${reason}.`,
        );
      }
      if (result.drill && !result.drill.ok) notes.push(`Deep Drill: ${result.drill.message}`);
      if (notes.length) toast.info("Đã ghi nhận sự kiện", notes.join(" "));
      else toast.success("Đã gửi sự kiện mô phỏng");
      eventsQuery.refetch();
      stateQuery.refetch();
    } catch (error) {
      toast.error("Không gửi được sự kiện", errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="Livestream"
        title="Kết nối & sự kiện"
        description="Lớp tích hợp độc lập nhà cung cấp: chế độ demo mô phỏng hoặc cầu nối sự kiện có xác thực. Ứng dụng không tự đăng nhập vào nền tảng livestream."
        actions={
          <button type="button" className="btn-secondary btn-xs" onClick={() => { stateQuery.refetch(); eventsQuery.refetch(); }}>
            <RefreshCw className={cx("h-3.5 w-3.5", (stateQuery.loading || eventsQuery.loading) && "animate-spin")} /> Làm mới
          </button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1.1fr_0.8fr]">
        <AdminPanel title="Trạng thái kết nối" icon={<Plug className="h-4 w-4" />}>
          {stateQuery.error ? (
            <ErrorBlock message={stateQuery.error} onRetry={stateQuery.refetch} />
          ) : !connection ? (
            <LoadingBlock />
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-ink-950/50 px-4 py-3">
                <span className={cx("flex h-10 w-10 items-center justify-center rounded-xl border", connection.status === "connected" ? "border-jade-400/30 bg-jade-500/10 text-jade-300" : connection.status === "demo" ? "border-gold-400/30 bg-gold-400/10 text-gold-300" : "border-white/10 bg-white/[0.03] text-rice/40")}>
                  {connection.status === "connected" ? <PlugZap className="h-5 w-5" /> : connection.status === "demo" ? <Bot className="h-5 w-5" /> : <Cable className="h-5 w-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <StatusDot status={statusTone(connection.status)} label={connection.status === "demo" ? "Demo mode" : connection.status === "connected" ? "Đã kết nối" : connection.status === "error" ? "Lỗi kết nối" : "Chưa kết nối"} pulse />
                    <span className="chip text-[9px] uppercase">{connection.provider}</span>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-rice/40">{connection.detail ?? "Chọn chế độ để bắt đầu."}</p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                {[
                  ["Sự kiện nhận", formatNumber(connection.eventsReceived)],
                  ["Trùng lặp loại bỏ", formatNumber(connection.duplicatesDropped)],
                  ["Bị giới hạn", formatNumber(connection.rateLimited)],
                  ["Lần kết nối lại", formatNumber(connection.reconnects)],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
                    <p className="text-rice/30">{label}</p>
                    <p className="tabular mt-0.5 text-sm font-bold text-rice/75">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <button type="button" className="btn-primary btn-xs" disabled={!!busy} onClick={() => void act("demo", () => api.post("/connections/connect", { mode: "demo" }), "Đã bật chế độ demo")}>
                  <Bot className="h-3 w-3" /> Kết nối demo
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={!!busy} onClick={() => void act("bridge", () => api.post("/connections/connect", { mode: "bridge" }), "Đã thử kết nối bridge")}>
                  <Cable className="h-3 w-3" /> Kết nối bridge
                </button>
                <button type="button" className="btn-danger btn-xs" disabled={!!busy} onClick={() => void act("disconnect", () => api.post("/connections/disconnect"), "Đã ngắt kết nối")}>
                  <CircleSlash className="h-3 w-3" /> Ngắt
                </button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-rice/25">
                Bridge chỉ hoạt động khi <code className="text-rice/40">LIVESTREAM_BRIDGE_URL</code> được cấu hình. Không có kết nối thật nào được giả lập.
              </p>
            </>
          )}
        </AdminPanel>

        <AdminPanel title="Bộ mô phỏng sự kiện" subtitle="Đi qua đúng pipeline xử lý như sự kiện thật" icon={<Send className="h-4 w-4" />}>
          <div className="flex flex-wrap gap-1">
            {EVENT_TYPES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setType(item.id)}
                className={cx(
                  "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition",
                  type === item.id ? "border-gold-400/30 bg-gold-400/10 text-gold-200" : "border-white/[0.06] text-rice/40 hover:text-rice/75",
                )}
              >
                <item.icon className="h-3 w-3" /> {item.label}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-3">
            <label className="block">
              <span className="label">Tên khán giả</span>
              <input className="input h-9 text-xs" value={viewerName} onChange={(e) => setViewerName(e.target.value)} maxLength={60} />
            </label>

            {type === "comment" && (
              <label className="block">
                <span className="label">Nội dung bình luận</span>
                <input className="input h-9 text-xs" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} placeholder="HN cố lên!" />
                <span className="mt-1 block text-[10px] text-rice/25">Từ khoá tỉnh sẽ được engine đối chiếu với cấu hình trận đấu.</span>
              </label>
            )}
            {type === "like" && (
              <label className="block">
                <span className="label">Số lượt thích</span>
                <input className="input h-9 text-xs" type="number" min={1} max={999} value={likeCount} onChange={(e) => setLikeCount(Number(e.target.value))} />
              </label>
            )}
            {type === "gift" && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="label">Quà tặng</span>
                  <select className="select h-9 text-xs" value={giftId} onChange={(e) => setGiftId(e.target.value)}>
                    {gifts.filter((g) => g.enabled).map((g) => (
                      <option key={g.id} value={g.giftId}>
                        {g.giftName} · {g.points} điểm
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="label">Số lượng</span>
                  <input className="input h-9 text-xs" type="number" min={1} max={999} value={giftCount} onChange={(e) => setGiftCount(Number(e.target.value))} />
                </label>
              </div>
            )}

            <button type="button" className="btn-primary w-full" onClick={() => void simulate()} disabled={!!busy}>
              <Send className="h-3.5 w-3.5" /> Gửi sự kiện
            </button>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "HN cố lên", fn: () => { setType("comment"); setComment("HN cố lên!"); } },
                { label: "HCM dẫn đầu", fn: () => { setType("comment"); setComment("HCM dẫn đầu"); } },
                { label: "Tim ×20", fn: () => { setType("like"); setLikeCount(20); } },
                { label: "Sư tử ×1", fn: () => { setType("gift"); setGiftId("lion"); setGiftCount(1); } },
              ].map((preset) => (
                <button key={preset.label} type="button" className="chip text-[9px] hover:border-gold-400/30 hover:text-gold-200" onClick={preset.fn}>
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </AdminPanel>

        <AdminPanel title="Tự động mô phỏng" icon={<Bot className="h-4 w-4" />}>
          <Toggle
            checked={stateQuery.data?.autoDemo ?? false}
            onChange={(value) => void act("auto", () => api.post("/connections/auto", { enabled: value, intervalSec: autoInterval }), value ? "Đã bật mô phỏng tự động" : "Đã tắt mô phỏng tự động")}
            label="Tự sinh sự kiện demo"
            description="Gửi bình luận, tim, quà và theo dõi ngẫu nhiên để thử sân khấu."
          />
          <label className="mt-4 block">
            <span className="label">Chu kỳ (giây)</span>
            <input className="input h-9 text-xs" type="number" min={2} max={60} value={autoInterval} onChange={(e) => setAutoInterval(Number(e.target.value))} />
          </label>
          <div className="mt-4 rounded-xl border border-gold-400/15 bg-gold-400/[0.04] p-3 text-[10px] leading-relaxed text-rice/35">
            <p className="flex items-center gap-1.5 font-semibold text-gold-200/70">
              <ShieldAlert className="h-3 w-3" /> Phân biệt rõ chế độ
            </p>
            <p className="mt-1">
              <strong className="text-rice/55">Demo:</strong> không có kết nối nền tảng thật.
            </p>
            <p className="mt-1">
              <strong className="text-rice/55">Bridge:</strong> cần dịch vụ connector chạy phía máy chủ, được nền tảng cấp quyền. Xem hướng dẫn trong README.
            </p>
          </div>
        </AdminPanel>
      </div>

      <AdminPanel
        title="Sự kiện gần đây"
        subtitle="Đã lưu vào cơ sở dữ liệu, đã qua chống trùng lặp"
        icon={<Radio className="h-4 w-4" />}
        className="mt-4"
        bodyClassName="p-0"
        actions={
          <select className="select h-8 max-w-[170px] py-1 text-xs" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">Tất cả loại</option>
            {EVENT_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        }
      >
        {eventsQuery.error ? (
          <div className="p-5">
            <ErrorBlock message={eventsQuery.error} onRetry={eventsQuery.refetch} />
          </div>
        ) : eventsQuery.loading && !events.length ? (
          <LoadingBlock />
        ) : filteredEvents.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-rice/30">Chưa có sự kiện nào. Dùng bộ mô phỏng ở trên.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[640px]">
              <thead>
                <tr>
                  <th>Khán giả</th>
                  <th>Loại</th>
                  <th>Nội dung</th>
                  <th>Xử lý</th>
                  <th className="text-right">Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((event) => (
                  <tr key={event.id}>
                    <td className="text-xs font-medium text-rice/75">{event.viewerName}</td>
                    <td>
                      <span className="chip text-[9px] uppercase">{event.type}</span>
                    </td>
                    <td className="max-w-[280px] truncate text-[11px] text-rice/40">
                      {(event.payload.comment as string) ?? (event.payload.giftName as string) ?? event.giftId ?? (event.payload.likeCount ? `${event.payload.likeCount} tim` : "-")}
                    </td>
                    <td>
                      <span className={event.processed ? "text-[10px] text-jade-300/70" : "text-[10px] text-rice/25"}>{event.processed ? "Đã xử lý" : "Chờ"}</span>
                    </td>
                    <td className="text-right text-[10px] text-rice/30">{timeAgo(event.receivedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminPanel>
    </div>
  );
};
