import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Clock,
  Gift,
  Heart,
  MessageCircle,
  MonitorPlay,
  Pickaxe,
  Plug,
  Radio,
  RefreshCw,
  Server,
  Swords,
  Users,
} from "lucide-react";
import { formatNumber, formatDuration } from "@vlg/shared";
import type { LivestreamConnectionState } from "@vlg/shared";
import { getProvince } from "@vlg/province-data";
import { useApiQuery } from "../../lib/hooks";
import { formatUptime, timeAgo } from "../../lib/time";
import { AdminPageHeader, AdminPanel, MiniGauge } from "../../components/admin/AdminPage";
import { ErrorBlock, LoadingBlock, StatCard, StatusDot } from "../../components/ui/Misc";
import { ProvinceCrest } from "../../game/province/ProvinceArt";
import { cx } from "../../lib/cx";

interface Overview {
  server: { status: string; version: string; uptimeSec: number; socketClients: number; memoryMb: number; platform: string; node: string };
  battle: {
    status: string;
    matchId: string | null;
    leader: string;
    scoreA: number;
    scoreB: number;
    provinceA: string | null;
    provinceB: string | null;
    remainingSec: number;
    interactions: number;
  };
  drill: {
    status: string;
    depth: number;
    maxDepth: number;
    layer: string;
    money: number;
    fuel: number;
    maxFuel: number;
    durability: number;
    health: number;
  };
  live: LivestreamConnectionState;
  counts: { provinces: number; matches: number; matchesToday: number; eventsToday: number; gifts: number };
  recentLogs: Array<{ id: string; category: string; level: string; message: string; createdAt: number }>;
  recentEvents: Array<{ id: string; type: string; viewerName: string; giftId: string | null; receivedAt: number; payload: Record<string, unknown> }>;
}

const battleStatusLabel: Record<string, string> = {
  idle: "Chờ trận",
  running: "Đang chạy",
  paused: "Tạm dừng",
  finished: "Đã kết thúc",
};

export const AdminOverview = () => {
  const { data, loading, error, refetch } = useApiQuery<Overview>("/stats/overview");

  useEffect(() => {
    const timer = setInterval(refetch, 8000);
    return () => clearInterval(timer);
  }, [refetch]);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Tổng quan"
        title="Bảng điều khiển vận hành"
        description="Trạng thái trực tiếp của máy chủ, hai tựa game, kết nối livestream và các tương tác gần đây."
        actions={
          <>
            <button type="button" onClick={refetch} className="btn-secondary btn-xs">
              <RefreshCw className={cx("h-3.5 w-3.5", loading && "animate-spin")} /> Làm mới
            </button>
            <Link to="/battle" className="btn-secondary btn-xs">
              <Swords className="h-3.5 w-3.5" /> Battle
            </Link>
            <Link to="/drill" className="btn-secondary btn-xs">
              <Pickaxe className="h-3.5 w-3.5" /> Drill
            </Link>
          </>
        }
      />

      {error ? (
        <ErrorBlock message={error} onRetry={refetch} />
      ) : !data ? (
        <div className="panel">
          <LoadingBlock />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Máy chủ"
              value={
                <span className="flex items-center gap-2">
                  Online <span className="text-xs font-normal text-rice/30">· {data.server.version}</span>
                </span>
              }
              hint={`${formatUptime(data.server.uptimeSec)} · ${data.server.socketClients} kết nối socket`}
              icon={<Server className="h-3.5 w-3.5" />}
              accent="jade"
            />
            <StatCard
              label="Vietnam Battle"
              value={battleStatusLabel[data.battle.status] ?? data.battle.status}
              hint={
                data.battle.matchId
                  ? `${formatNumber(data.battle.scoreA)} - ${formatNumber(data.battle.scoreB)} · ${formatDuration(data.battle.remainingSec)}`
                  : "Chưa bắt đầu trận nào"
              }
              icon={<Swords className="h-3.5 w-3.5" />}
              accent="red"
            />
            <StatCard
              label="Deep Drill"
              value={`${Math.round(data.drill.depth)} m`}
              hint={`${data.drill.layer} · ${formatNumber(data.drill.money)} vàng`}
              icon={<Pickaxe className="h-3.5 w-3.5" />}
              accent="gold"
            />
            <StatCard
              label="Livestream"
              value={data.live.status === "connected" ? "Đã kết nối" : data.live.status === "demo" ? "Demo" : data.live.status === "error" ? "Lỗi" : "Chưa kết nối"}
              hint={`${data.live.provider} · ${formatNumber(data.live.eventsReceived)} sự kiện`}
              icon={<Plug className="h-3.5 w-3.5" />}
              accent="plain"
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-3">
            <AdminPanel
              className="xl:col-span-2"
              title="Sân khấu đang chạy"
              subtitle="Đồng bộ trực tiếp từ máy chủ có thẩm quyền"
              icon={<Activity className="h-4 w-4" />}
              actions={<StatusDot status="online" label="Realtime" pulse />}
            >
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-lacquer-500/15 bg-lacquer-900/[0.08] p-4">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-lacquer-300/70">
                      <Swords className="h-3.5 w-3.5" /> Vietnam Battle
                    </p>
                    <span className="chip-red text-[9px]">{battleStatusLabel[data.battle.status] ?? data.battle.status}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <OverviewTeam id={data.battle.provinceA} score={data.battle.scoreA} leader={data.battle.leader === "A"} />
                    <span className="font-display text-xs text-gold-300/70">VS</span>
                    <OverviewTeam id={data.battle.provinceB} score={data.battle.scoreB} leader={data.battle.leader === "B"} align="right" />
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[10px] text-rice/30">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {data.battle.remainingSec > 0 ? formatDuration(data.battle.remainingSec) : "--:--"}
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="h-3 w-3" /> {formatNumber(data.battle.interactions)} tương tác
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-jade-400/15 bg-jade-900/[0.08] p-4">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-jade-300/70">
                      <Pickaxe className="h-3.5 w-3.5" /> Deep Drill
                    </p>
                    <span className="chip-jade text-[9px]">{data.drill.status}</span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="tabular text-3xl font-extrabold text-rice">{Math.round(data.drill.depth)}</span>
                    <span className="text-xs text-rice/35">m</span>
                    <span className="ml-auto text-[10px] text-jade-300/60">{data.drill.layer}</span>
                  </div>
                  <div className="mt-3 space-y-2">
                    <MiniGauge label="Nhiên liệu" value={data.drill.fuel} max={data.drill.maxFuel} color="#f5c451" />
                    <MiniGauge label="Độ bền" value={data.drill.durability} max={120} color="#38bdf8" />
                    <MiniGauge label="Máu" value={data.drill.health} max={100} color="#f43f5e" />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[10px] text-rice/30">
                    <span>Sâu nhất {Math.round(data.drill.maxDepth)} m</span>
                    <span>{formatNumber(data.drill.money)} vàng</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "Tỉnh thành", value: data.counts.provinces, icon: Users },
                  { label: "Trận đấu", value: data.counts.matches, icon: Swords },
                  { label: "Sự kiện hôm nay", value: data.counts.eventsToday, icon: MessageCircle },
                  { label: "Quà đang bật", value: data.counts.gifts, icon: Gift },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-2.5 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2">
                    <item.icon className="h-3.5 w-3.5 text-gold-300/60" />
                    <div>
                      <p className="tabular text-sm font-bold text-rice/80">{formatNumber(item.value)}</p>
                      <p className="text-[9px] uppercase tracking-wider text-rice/25">{item.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </AdminPanel>

            <AdminPanel title="Liên kết nhanh" icon={<ArrowUpRight className="h-4 w-4" />} bodyClassName="p-3">
              <div className="flex flex-col">
                {[
                  { to: "/admin/battle", icon: Swords, label: "Điều khiển Vietnam Battle", hint: "Bắt đầu, điểm số, spotlight" },
                  { to: "/admin/drill", icon: Pickaxe, label: "Điều khiển Deep Drill", hint: "Khoan, nâng cấp, hiểm hoạ" },
                  { to: "/admin/connections", icon: Plug, label: "Kết nối livestream", hint: "Demo, bridge, mô phỏng" },
                  { to: "/admin/overlays", icon: MonitorPlay, label: "Overlay OBS", hint: "URL, cấu hình, xem trước" },
                  { to: "/admin/gifts", icon: Gift, label: "Quà tặng", hint: "Mapping điểm và hành động" },
                  { to: "/admin/provinces", icon: Users, label: "63 tỉnh thành", hint: "Nội dung, màu sắc, hình ảnh" },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition hover:bg-white/[0.03]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.02] text-rice/40 group-hover:text-gold-300">
                      <item.icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-rice/75">{item.label}</span>
                      <span className="block truncate text-[10px] text-rice/25">{item.hint}</span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-rice/20 group-hover:text-gold-300/70" />
                  </Link>
                ))}
              </div>
              <div className="mt-2 rounded-lg border border-white/[0.05] bg-ink-950/50 p-3 text-[10px] leading-relaxed text-rice/30">
                <span className="flex items-center gap-1.5 text-jade-300/70">
                  <Radio className="h-3 w-3" /> {data.live.detail ?? "Trạng thái livestream"}
                </span>
                <p className="mt-1.5">
                  {data.live.provider} · {formatNumber(data.live.eventsReceived)} sự kiện · {data.live.duplicatesDropped} trùng lặp đã loại
                </p>
              </div>
            </AdminPanel>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <AdminPanel title="Sự kiện khán giả gần đây" icon={<MessageCircle className="h-4 w-4" />} bodyClassName="p-0">
              {data.recentEvents.length ? (
                <div className="table-shell rounded-none border-0">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Khán giả</th>
                        <th>Loại</th>
                        <th>Nội dung</th>
                        <th className="text-right">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentEvents.map((event) => (
                        <tr key={event.id}>
                          <td className="font-medium text-rice/80">{event.viewerName}</td>
                          <td>
                            <span className="chip text-[9px] uppercase">{event.type}</span>
                          </td>
                          <td className="max-w-[240px] truncate text-rice/45">
                            {(event.payload.comment as string) ?? (event.payload.giftName as string) ?? event.giftId ?? "-"}
                          </td>
                          <td className="text-right text-[11px] text-rice/30">{timeAgo(event.receivedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-5 py-8 text-center text-xs text-rice/30">Chưa có sự kiện. Kết nối livestream và mô phỏng tại trang Kết nối.</p>
              )}
            </AdminPanel>

            <AdminPanel title="Nhật ký hệ thống" icon={<Clock className="h-4 w-4" />} bodyClassName="p-3">
              <div className="space-y-1">
                {data.recentLogs.length ? (
                  data.recentLogs.map((log) => (
                    <div key={log.id} className="flex items-start gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/[0.02]">
                      <span
                        className={cx(
                          "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                          log.level === "error" ? "bg-lacquer-500" : log.level === "warn" ? "bg-gold-400" : "bg-jade-400",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] text-rice/65">{log.message}</p>
                        <p className="text-[9px] uppercase tracking-wider text-rice/25">
                          {log.category} · {timeAgo(log.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="px-3 py-8 text-center text-xs text-rice/30">Chưa có nhật ký.</p>
                )}
              </div>
            </AdminPanel>
          </div>
        </>
      )}
    </div>
  );
};

const OverviewTeam = ({
  id,
  score,
  leader,
  align = "left",
}: {
  id: string | null;
  score: number;
  leader: boolean;
  align?: "left" | "right";
}) => {
  const province = id ? getProvince(id) : undefined;
  return (
    <div className={align === "right" ? "flex flex-col items-end text-right" : "flex flex-col items-start"}>
      {province ? (
        <ProvinceCrest province={province} className="h-12 w-12" showName={false} />
      ) : (
        <div className="h-12 w-12 rounded-full border border-dashed border-white/15" />
      )}
      <p className="mt-1 w-full truncate text-[11px] font-semibold text-rice/70">{province?.name ?? "Chưa chọn"}</p>
      <p className={leader ? "tabular text-lg font-extrabold text-gold-200" : "tabular text-lg font-extrabold text-rice/55"}>
        {score}
      </p>
    </div>
  );
};
