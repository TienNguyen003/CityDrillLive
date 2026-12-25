import { useMemo, useState } from "react";
import { History, ListChecks, ScrollText, ShieldCheck, Swords } from "lucide-react";
import { formatDuration, formatNumber } from "@vlg/shared";
import type { MatchHistoryRow } from "@vlg/shared";
import { getProvince } from "@vlg/province-data";
import { useApiQuery } from "../../lib/hooks";
import { formatDateTime, timeAgo } from "../../lib/time";
import { AdminPageHeader, AdminPanel } from "../../components/admin/AdminPage";
import { Modal } from "../../components/ui/Modal";
import { EmptyState, ErrorBlock, LoadingBlock, Tabs } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";

type TabId = "matches" | "events" | "logs" | "audit";

interface EventRow {
  id: string;
  type: string;
  viewerName: string;
  giftId: string | null;
  processed: boolean;
  receivedAt: number;
  payload: Record<string, unknown>;
}

interface LogRow {
  id: string;
  category: string;
  level: string;
  message: string;
  createdAt: number;
  payload: unknown;
}

interface AuditRow {
  id: string;
  username: string | null;
  action: string;
  details: unknown;
  createdAt: number;
}

const provinceName = (id: string): string => getProvince(id)?.name ?? id;

export const AdminHistory = () => {
  const [tab, setTab] = useState<TabId>("matches");
  const [selectedMatch, setSelectedMatch] = useState<MatchHistoryRow | null>(null);
  const [logCategory, setLogCategory] = useState("all");

  const summary = useApiQuery<{ matches: number; finished: number; viewerEvents: number; logs: number }>("/history/summary");
  const matches = useApiQuery<{ matches: MatchHistoryRow[] }>("/battle/history?limit=100");
  const events = useApiQuery<{ events: EventRow[] }>("/connections/events?limit=100");
  const logs = useApiQuery<{ logs: LogRow[] }>("/history/logs?limit=200");
  const audit = useApiQuery<{ audit: AuditRow[] }>("/history/audit?limit=200");
  const matchEvents = useApiQuery<{ events: Array<Record<string, unknown>> }>(
    selectedMatch ? `/battle/history/${selectedMatch.id}/events` : null,
  );

  const categories = useMemo(() => {
    const set = new Set((logs.data?.logs ?? []).map((l) => l.category));
    return ["all", ...set];
  }, [logs.data]);

  const filteredLogs = useMemo(
    () => (logs.data?.logs ?? []).filter((l) => logCategory === "all" || l.category === logCategory),
    [logs.data, logCategory],
  );

  return (
    <div>
      <AdminPageHeader
        eyebrow="Lưu trữ"
        title="Lịch sử & nhật ký"
        description="Lịch sử trận đấu, sự kiện livestream, nhật ký hệ thống và audit log thao tác quản trị."
        actions={
          <div className="flex gap-2">
            <span className="chip">{formatNumber(summary.data?.matches ?? 0)} trận</span>
            <span className="chip">{formatNumber(summary.data?.viewerEvents ?? 0)} sự kiện</span>
          </div>
        }
      />

      <Tabs<TabId>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "matches", label: <span className="flex items-center gap-1.5"><Swords className="h-3 w-3" /> Trận đấu</span>, badge: matches.data?.matches.length },
          { id: "events", label: <span className="flex items-center gap-1.5"><ListChecks className="h-3 w-3" /> Sự kiện</span>, badge: events.data?.events.length },
          { id: "logs", label: <span className="flex items-center gap-1.5"><ScrollText className="h-3 w-3" /> Nhật ký</span>, badge: logs.data?.logs.length },
          { id: "audit", label: <span className="flex items-center gap-1.5"><ShieldCheck className="h-3 w-3" /> Audit</span>, badge: audit.data?.audit.length },
        ]}
        className="mb-4"
      />

      {tab === "matches" && (
        <AdminPanel title="Lịch sử trận đấu" icon={<History className="h-4 w-4" />} bodyClassName="p-0">
          {matches.error ? (
            <div className="p-5"><ErrorBlock message={matches.error} onRetry={matches.refetch} /></div>
          ) : matches.loading && !matches.data ? (
            <LoadingBlock />
          ) : (matches.data?.matches.length ?? 0) === 0 ? (
            <div className="p-5"><EmptyState title="Chưa có trận đấu nào" description="Bắt đầu trận đầu tiên tại trang Battle Control." icon={<Swords className="h-7 w-7" />} /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base min-w-[760px]">
                <thead>
                  <tr>
                    <th>Cặp đấu</th>
                    <th>Điểm</th>
                    <th>Kết quả</th>
                    <th>Thời lượng</th>
                    <th>Tương tác</th>
                    <th className="text-right">Bắt đầu</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.data!.matches.map((match) => (
                    <tr key={match.id} className="cursor-pointer" onClick={() => setSelectedMatch(match)}>
                      <td className="text-xs">
                        <span className="text-lacquer-300">{provinceName(match.provinceA)}</span>
                        <span className="mx-1.5 text-rice/25">vs</span>
                        <span className="text-jade-300">{provinceName(match.provinceB)}</span>
                      </td>
                      <td className="tabular text-xs text-rice/70">
                        {formatNumber(match.scoreA)} - {formatNumber(match.scoreB)}
                      </td>
                      <td>
                        {match.status === "finished" ? (
                          <span className="chip-gold text-[9px]">
                            {match.winner === "tie" ? "Hoà" : `Thắng: ${match.winner === "A" ? provinceName(match.provinceA) : provinceName(match.provinceB)}`}
                          </span>
                        ) : (
                          <span className="chip text-[9px] uppercase">{match.status}</span>
                        )}
                      </td>
                      <td className="text-[11px] text-rice/40">{formatDuration(match.durationSec)}</td>
                      <td className="tabular text-[11px] text-rice/40">{formatNumber(match.interactions)}</td>
                      <td className="text-right text-[10px] text-rice/30">{formatDateTime(match.startedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminPanel>
      )}

      {tab === "events" && (
        <AdminPanel title="Sự kiện livestream" subtitle="Đã lưu trong bảng viewer_events" bodyClassName="p-0">
          {events.error ? (
            <div className="p-5"><ErrorBlock message={events.error} onRetry={events.refetch} /></div>
          ) : (events.data?.events.length ?? 0) === 0 ? (
            <div className="p-5"><EmptyState title="Chưa có sự kiện" description="Kết nối livestream và mô phỏng sự kiện." icon={<ListChecks className="h-7 w-7" />} /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base min-w-[680px]">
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
                  {events.data!.events.map((event) => (
                    <tr key={event.id}>
                      <td className="text-xs text-rice/75">{event.viewerName}</td>
                      <td><span className="chip text-[9px] uppercase">{event.type}</span></td>
                      <td className="max-w-[300px] truncate text-[11px] text-rice/40">
                        {(event.payload.comment as string) ?? (event.payload.giftName as string) ?? event.giftId ?? "-"}
                      </td>
                      <td className={cx("text-[10px]", event.processed ? "text-jade-300/70" : "text-rice/25")}>{event.processed ? "Đã xử lý" : "Chờ"}</td>
                      <td className="text-right text-[10px] text-rice/30">{timeAgo(event.receivedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminPanel>
      )}

      {tab === "logs" && (
        <AdminPanel
          title="Nhật ký hệ thống"
          subtitle="Sự kiện máy chủ, battle, drill, livestream"
          bodyClassName="p-0"
          actions={
            <select className="select h-8 max-w-[170px] py-1 text-xs" value={logCategory} onChange={(e) => setLogCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === "all" ? "Tất cả danh mục" : c}
                </option>
              ))}
            </select>
          }
        >
          {logs.error ? (
            <div className="p-5"><ErrorBlock message={logs.error} onRetry={logs.refetch} /></div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-5"><EmptyState title="Chưa có nhật ký" icon={<ScrollText className="h-7 w-7" />} /></div>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {filteredLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 px-5 py-2.5">
                  <span className={cx("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", log.level === "error" ? "bg-lacquer-500" : log.level === "warn" ? "bg-gold-400" : "bg-jade-400")} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-rice/70">{log.message}</p>
                    <p className="text-[9px] uppercase tracking-wider text-rice/25">
                      {log.category} · {log.level} · {timeAgo(log.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </AdminPanel>
      )}

      {tab === "audit" && (
        <AdminPanel title="Audit log quản trị" subtitle="Ai đã làm gì, khi nào" bodyClassName="p-0">
          {audit.error ? (
            <div className="p-5"><ErrorBlock message={audit.error} onRetry={audit.refetch} /></div>
          ) : (audit.data?.audit.length ?? 0) === 0 ? (
            <div className="p-5"><EmptyState title="Chưa có thao tác quản trị" icon={<ShieldCheck className="h-7 w-7" />} /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base min-w-[620px]">
                <thead>
                  <tr>
                    <th>Người dùng</th>
                    <th>Hành động</th>
                    <th>Chi tiết</th>
                    <th className="text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.data!.audit.map((row) => (
                    <tr key={row.id}>
                      <td className="text-xs text-rice/70">{row.username ?? row.id}</td>
                      <td><span className="chip text-[9px] font-mono">{row.action}</span></td>
                      <td className="max-w-[280px] truncate text-[10px] text-rice/35">{row.details ? JSON.stringify(row.details) : "-"}</td>
                      <td className="text-right text-[10px] text-rice/30">{formatDateTime(row.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminPanel>
      )}

      <Modal
        open={!!selectedMatch}
        onClose={() => setSelectedMatch(null)}
        title={selectedMatch ? `${provinceName(selectedMatch.provinceA)} vs ${provinceName(selectedMatch.provinceB)}` : ""}
        description={selectedMatch ? `${formatNumber(selectedMatch.scoreA)} - ${formatNumber(selectedMatch.scoreB)} · ${formatDateTime(selectedMatch.startedAt)}` : ""}
        size="lg"
      >
        {matchEvents.loading ? (
          <LoadingBlock />
        ) : (matchEvents.data?.events.length ?? 0) === 0 ? (
          <EmptyState title="Không có sự kiện chi tiết" description="Các sự kiện có thể đã bị dọn theo chính sách lưu trữ 90 ngày." />
        ) : (
          <div className="table-shell">
            <table className="table-base">
              <thead>
                <tr><th>Loại</th><th>Đội</th><th>Khán giả</th><th>Điểm</th><th className="text-right">Lúc</th></tr>
              </thead>
              <tbody>
                {matchEvents.data!.events.slice(0, 100).map((event, i) => (
                  <tr key={`${String(event.id)}-${i}`}>
                    <td className="text-[10px] uppercase text-rice/55">{String(event.type ?? "")}</td>
                    <td className="text-[10px] text-rice/40">{String(event.side ?? "-")}</td>
                    <td className="max-w-[140px] truncate text-[11px] text-rice/60">{String(event.viewer_name ?? "-")}</td>
                    <td className="tabular text-[11px] text-gold-300/80">{Number(event.points ?? 0)}</td>
                    <td className="text-right text-[10px] text-rice/30">{formatDateTime(Number(event.created_at ?? 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
};
