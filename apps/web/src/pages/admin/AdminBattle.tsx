import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Crosshair,
  Flame,
  Gift as GiftIcon,
  Heart,
  Lock,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Send,
  Settings2,
  Share2,
  ShieldPlus,
  Sparkles,
  Square,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  Zap,
} from "lucide-react";
import { ARENA_PHASE_LABEL, ARENA_SKILLS, formatDuration, formatNumber } from "@vlg/shared";
import type { ArenaSkillId, ArenaSnapshot, ArenaTeamState, TeamSide, ViewerRank } from "@vlg/shared";
import { getProvince } from "@vlg/province-data";
import type { Province } from "@vlg/province-data";
import { api, errorMessage } from "../../lib/api";
import { useApiQuery, useNow } from "../../lib/hooks";
import { useToast } from "../../components/ui/Toast";
import { AdminPageHeader, AdminPanel } from "../../components/admin/AdminPage";
import { ProvinceCombobox } from "../../components/admin/ProvinceCombobox";
import { RangeField, TagListField, TextField } from "../../components/ui/Form";
import { ConfirmDialog } from "../../components/ui/Modal";
import { StatusDot } from "../../components/ui/Misc";
import { CATEGORY_META, RankChip, sideColor } from "../../game/arena/arenaUi";
import { useArenaState } from "../../game/arena/useArenaState";
import { useLiveStatus } from "../../game/arena/useLiveStatus";
import { ProvinceCrest } from "../../game/province/ProvinceArt";
import { cx } from "../../lib/cx";

interface GiftTierView {
  tier: 1 | 2 | 3 | 4;
  minDiamonds: number;
  power: number;
  label: string;
  skill?: ArenaSkillId | null;
}

interface ScoringView {
  perLike: number;
  perComment: number;
  perFollow: number;
  perShare: number;
  perGiftDiamond: number;
  goldenMultiplier: number;
  endgameMultiplier: number;
  comebackLeadPct: number;
  comebackFactor: number;
}

interface ArenaCatalog {
  config: {
    durationSec: number;
    punishment: string;
    rallyTarget: number;
    milestones: number[];
    capture: { threshold: number; lockSec: number };
    scoring: ScoringView;
    giftTiers: GiftTierView[];
  };
}

interface ViewerRow {
  viewerId: string;
  name: string;
  giftTotal: number;
  rank: ViewerRank;
}

const DEFAULT_SCORING: ScoringView = {
  perLike: 1,
  perComment: 2,
  perFollow: 10,
  perShare: 10,
  perGiftDiamond: 0.2,
  goldenMultiplier: 2,
  endgameMultiplier: 2,
  comebackLeadPct: 60,
  comebackFactor: 1.35,
};

const DEFAULT_GIFT_TIERS: GiftTierView[] = [
  { tier: 1, minDiamonds: 0, power: 8, label: "Quà nhỏ", skill: null },
  { tier: 2, minDiamonds: 100, power: 35, label: "Quà vừa", skill: null },
  { tier: 3, minDiamonds: 500, power: 120, label: "Quà lớn", skill: null },
  { tier: 4, minDiamonds: 2_000, power: 400, label: "Quà cực lớn", skill: "blitz" },
];

const SKILL_ICON: Record<ArenaSkillId, typeof Lock> = {
  lockdown: Lock,
  blitz: Zap,
  ambush: Crosshair,
  reinforce: ShieldPlus,
  rally: Flame,
};

export const AdminBattle = () => {
  const { snapshot, setSnapshot } = useArenaState();
  const live = useLiveStatus();
  const catalog = useApiQuery<ArenaCatalog>("/arena/catalog");
  const leaderboard = useApiQuery<{ viewers: ViewerRow[] }>("/arena/viewers?limit=8");
  const provincesQuery = useApiQuery<{ provinces: Province[] }>("/provinces");
  const provinces = provincesQuery.data?.provinces ?? [];
  const toast = useToast();
  const now = useNow(500);

  const [provinceA, setProvinceA] = useState("ha-noi");
  const [provinceB, setProvinceB] = useState("ho-chi-minh");
  const [durationMin, setDurationMin] = useState(10);
  const [punishment, setPunishment] = useState("Phe thua hát 30 giây · mất 5% quỹ quà trận sau · nhường Trấn thủ ô trung tâm.");
  const [rallyTarget, setRallyTarget] = useState(1_500);
  const [threshold, setThreshold] = useState(100);
  const [lockSec, setLockSec] = useState(30);
  const [scoring, setScoring] = useState<ScoringView>(DEFAULT_SCORING);
  const [giftTiers, setGiftTiers] = useState<GiftTierView[]>(DEFAULT_GIFT_TIERS);
  const [milestones, setMilestones] = useState<string[]>(["1000", "3000", "6000", "10000"]);
  const [side, setSide] = useState<TeamSide>("A");
  const [tile, setTile] = useState(0);
  const [comment, setComment] = useState("");
  const [giftTier, setGiftTier] = useState<1 | 2 | 3 | 4>(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [loadedDefaults, setLoadedDefaults] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!catalog.data || loadedDefaults) return;
    const config = catalog.data.config;
    setDurationMin(Math.max(1, Math.round(config.durationSec / 60)));
    setPunishment(config.punishment);
    setRallyTarget(config.rallyTarget);
    setThreshold(config.capture.threshold);
    setLockSec(config.capture.lockSec);
    setScoring(config.scoring);
    setGiftTiers(config.giftTiers);
    setMilestones(config.milestones.map(String));
    setLoadedDefaults(true);
  }, [catalog.data, loadedDefaults]);

  const post = async <T,>(key: string, path: string, body?: unknown): Promise<T | null> => {
    setBusy(key);
    try {
      return await api.post<T>(path, body);
    } catch (error) {
      toast.error("Thao tác thất bại", errorMessage(error));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const refresh = async (): Promise<void> => {
    try {
      setSnapshot(await api.get<ArenaSnapshot>("/arena/state"));
    } catch {
      /* bỏ qua */
    }
  };

  const start = async () => {
    if (provinceA === provinceB) {
      toast.error("Cặp đấu không hợp lệ", "Hai đội phải là hai tỉnh khác nhau.");
      return;
    }
    const result = await post<ArenaSnapshot>("start", "/arena/start", {
      provinceA,
      provinceB,
      durationSec: durationMin * 60,
      punishment,
      rallyTarget,
      capture: { threshold, lockSec },
      scoring,
      giftTiers,
      milestones: milestones.map(Number).filter((value) => Number.isFinite(value) && value > 0),
    });
    if (result) {
      setSnapshot(result);
      toast.success("Đã bắt đầu trận Arena");
    }
  };

  const togglePause = async () => {
    const result = await post<ArenaSnapshot>("pause", snapshot.status === "running" ? "/arena/pause" : "/arena/resume");
    if (result) setSnapshot(result);
  };

  const endMatch = async () => {
    const result = await post<ArenaSnapshot>("end", "/arena/end");
    if (result) setSnapshot(result);
  };

  const reset = async () => {
    const result = await post<ArenaSnapshot>("reset", "/arena/reset");
    if (result) setSnapshot(result);
  };

  const nextMatch = async () => {
    const result = await post<ArenaSnapshot>("next", "/arena/next");
    if (result) setSnapshot(result);
  };

  const toggleAutoNext = async () => {
    const result = await post<{ enabled: boolean; nextAt: number | null }>("auto-next", "/arena/auto-next", {
      enabled: !snapshot.autoNext.enabled,
    });
    if (result) await refresh();
  };

  const sendMock = async (payload: Record<string, unknown>, label: string) => {
    const result = await post<{ ok: boolean }>("mock", "/arena/mock", {
      side,
      tileIndex: tile,
      viewerName: "Streamer test",
      ...payload,
    });
    if (result?.ok) {
      toast.success(label, `Đội ${side} · ô ${tile + 1}`);
      await refresh();
    }
  };

  const useSkill = async (skillId: ArenaSkillId) => {
    const result = await post<unknown>(`skill-${skillId}`, "/arena/skill", { side, skillId, tileIndex: tile });
    if (result) {
      toast.success(ARENA_SKILLS.find((skill) => skill.id === skillId)?.name ?? skillId, `Đội ${side}`);
      await refresh();
    }
  };

  const updateTier = (tier: 1 | 2 | 3 | 4, patch: Partial<GiftTierView>) => {
    setGiftTiers((list) => list.map((item) => (item.tier === tier ? { ...item, ...patch } : item)));
  };

  const running = snapshot.status === "running";

  return (
    <div>
      <AdminPageHeader
        eyebrow="Vietnam Battle"
        title="Điều khiển Arena"
        description="Quản lý trận tranh 5 ô di sản: bậc quà, kỹ năng, kéo co, danh hiệu viewer và cấu hình trận."
        actions={
          <>
            <Link to="/battle" className="btn-secondary btn-xs">
              <Play className="h-3.5 w-3.5" /> Mở sân khấu
            </Link>
            <Link to="/admin/overlays" className="btn-secondary btn-xs">
              <Settings2 className="h-3.5 w-3.5" /> Overlay
            </Link>
          </>
        }
      />

      <AdminPanel
        title="Trận Arena trực tiếp"
        subtitle={snapshot.matchId ? `Mã trận ${snapshot.matchId}` : "Chưa có trận nào"}
        icon={<Swords className="h-4 w-4" />}
        actions={
          <>
            <StatusDot
              status={running ? "live" : snapshot.status === "paused" ? "warning" : "idle"}
              label={running ? "Đang diễn ra" : snapshot.status === "paused" ? "Tạm dừng" : snapshot.status === "finished" ? "Đã kết thúc" : "Chưa bắt đầu"}
              pulse
            />
            <span className="rounded-lg border border-white/10 bg-ink-950/60 px-2.5 py-1 text-xs tabular text-rice/60">
              <Timer className="mr-1 inline h-3 w-3" /> {snapshot.matchId ? formatDuration(snapshot.remainingSec) : "--:--"}
            </span>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[10px] text-rice/35">
          <span className="chip">
            {live ? `Livestream: ${live.label}` : "Livestream: chưa có trạng thái"}
          </span>
          {snapshot.matchId && <span className="chip-gold">Giai đoạn: {ARENA_PHASE_LABEL[snapshot.phase]}</span>}
          {snapshot.matchId && (
            <button type="button" className="btn-secondary btn-xs" onClick={() => void toggleAutoNext()} disabled={busy !== null}>
              <Sparkles className="h-3 w-3" /> Tự động trận mới: {snapshot.autoNext.enabled ? "BẬT" : "TẮT"}
            </button>
          )}
          {snapshot.autoNext.nextAt !== null && (
            <span className="chip-gold">
              <Timer className="h-3 w-3" /> Trận mới sau {Math.max(0, Math.ceil((snapshot.autoNext.nextAt - now) / 1000))}s
            </span>
          )}
        </div>

        <div className="grid items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
          <TeamMini side="A" team={snapshot.teamA} snapshot={snapshot} />

          <div className="order-first flex flex-col items-center gap-2 lg:order-none">
            <span className="font-display text-lg font-bold text-gold-300">VS</span>
            <div className="flex flex-wrap justify-center gap-1.5">
              <button type="button" className="btn-primary btn-xs" onClick={() => void start()} disabled={busy !== null || running}>
                <Play className="h-3 w-3" /> Bắt đầu
              </button>
              {snapshot.status === "finished" && (
                <button type="button" className="btn-primary btn-xs" onClick={() => void nextMatch()} disabled={busy !== null}>
                  <Sparkles className="h-3 w-3" /> Trận mới ngay
                </button>
              )}
              <button type="button" className="btn-secondary btn-xs" onClick={() => void togglePause()} disabled={busy !== null || !snapshot.matchId || snapshot.status === "finished"}>
                {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {running ? "Tạm dừng" : "Tiếp tục"}
              </button>
              <button type="button" className="btn-secondary btn-xs" onClick={() => void endMatch()} disabled={busy !== null || !snapshot.matchId || snapshot.status === "finished"}>
                <Square className="h-3 w-3" /> Kết thúc
              </button>
              <button type="button" className="btn-danger btn-xs" onClick={() => setConfirmReset(true)} disabled={busy !== null || !snapshot.matchId}>
                <RotateCcw className="h-3 w-3" /> Đặt lại
              </button>
            </div>
          </div>

          <TeamMini side="B" team={snapshot.teamB} snapshot={snapshot} />
        </div>

        {snapshot.matchId ? (
          <>
            <TileRow snapshot={snapshot} />

            {running && (
              <>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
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
                    className="input !h-7 !w-[170px] !py-1 text-xs"
                    placeholder="Bình luận: HN 3…"
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                  />
                  <button type="button" className="btn-secondary btn-xs" onClick={() => void sendMock({ action: "comment", comment: comment.trim() || undefined }, "Bình luận")}>
                    <Send className="h-3 w-3" /> Gửi
                  </button>
                  <button type="button" className="btn-secondary btn-xs" onClick={() => void sendMock({ action: "like", likeCount: 10 }, "Like ×10")}>
                    <Heart className="h-3 w-3" /> Like
                  </button>
                  <button type="button" className="btn-secondary btn-xs" onClick={() => void sendMock({ action: "follow" }, "Theo dõi")}>
                    <UserPlus className="h-3 w-3" /> Theo dõi
                  </button>
                  <button type="button" className="btn-secondary btn-xs" onClick={() => void sendMock({ action: "share" }, "Chia sẻ")}>
                    <Share2 className="h-3 w-3" /> Chia sẻ
                  </button>
                  <select className="select !h-7 !w-[92px] !py-1 text-xs" value={giftTier} onChange={(event) => setGiftTier(Number(event.target.value) as 1 | 2 | 3 | 4)}>
                    {[1, 2, 3, 4].map((tier) => (
                      <option key={tier} value={tier}>
                        Bậc {tier}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn-secondary btn-xs" onClick={() => void sendMock({ action: "gift", giftTier, giftCount: 1 }, `Quà bậc ${giftTier}`)}>
                    <GiftIcon className="h-3 w-3" /> Tặng quà
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[9px] font-bold uppercase tracking-[0.2em] text-rice/30">Kỹ năng</span>
                  {ARENA_SKILLS.filter((skill) => skill.id !== "rally").map((skill) => {
                    const Icon = SKILL_ICON[skill.id];
                    return (
                      <button key={skill.id} type="button" title={skill.description} className="btn-secondary btn-xs" onClick={() => void useSkill(skill.id)}>
                        <Icon className="h-3 w-3" /> {skill.name}
                      </button>
                    );
                  })}
                  <button type="button" className="btn-secondary btn-xs" title="Tổng lực: x2 lực 15 giây" onClick={() => void useSkill("rally")}>
                    <Flame className="h-3 w-3" /> Tổng lực
                  </button>
                </div>
              </>
            )}

            <div className="mt-3 grid gap-1 sm:grid-cols-2">
              {snapshot.recentEvents.slice(0, 6).map((event) => (
                <div key={event.id} className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5 text-[10px]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: sideColor(event.side) }} />
                  <span className="w-24 shrink-0 truncate text-rice/60">{event.viewerName}</span>
                  <span className="min-w-0 flex-1 truncate text-rice/35">{event.text}</span>
                  {event.points > 0 && <span className="tabular shrink-0 text-gold-300/80">+{event.points}</span>}
                </div>
              ))}
              {snapshot.recentEvents.length === 0 && (
                <p className="rounded-lg border border-dashed border-white/[0.06] px-3 py-3 text-center text-[11px] text-rice/25 sm:col-span-2">
                  Chưa có sự kiện trong trận này.
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-white/10 px-4 py-6 text-xs text-rice/35">
            <Swords className="h-5 w-5 shrink-0 text-rice/25" />
            Chọn hai tỉnh bên dưới rồi bấm Bắt đầu. Sân khấu công khai tại /battle sẽ nhận trạng thái qua socket.
          </div>
        )}
      </AdminPanel>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <AdminPanel
          title="Cấu hình trận mới"
          subtitle="Áp dụng khi bấm Bắt đầu"
          icon={<Settings2 className="h-4 w-4" />}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <ProvinceCombobox label="Đội A" value={provinceA} onChange={setProvinceA} provinces={provinces} exclude={[provinceB]} />
            <ProvinceCombobox label="Đội B" value={provinceB} onChange={setProvinceB} provinces={provinces} exclude={[provinceA]} />
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-950/40 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2 text-[11px]">
              <TinyProvince id={provinceA} />
              <span className="truncate text-rice/70">{getProvince(provinceA)?.name ?? "..."}</span>
              <Swords className="h-3 w-3 shrink-0 text-gold-300/60" />
              <span className="truncate text-rice/70">{getProvince(provinceB)?.name ?? "..."}</span>
              <TinyProvince id={provinceB} />
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <RangeField label="Thời lượng" value={durationMin} min={1} max={30} step={1} suffix="phút" onChange={setDurationMin} />
            <TextField label="Rally mục tiêu" type="number" min={100} value={rallyTarget} onChange={(event) => setRallyTarget(Number(event.target.value))} />
            <RangeField label="Ngưỡng chiếm ô" value={threshold} min={50} max={300} step={10} suffix="lực" onChange={setThreshold} />
            <RangeField label="Khoá sau chiếm" value={lockSec} min={5} max={120} step={5} suffix="giây" onChange={setLockSec} />
          </div>

          <div className="mt-4">
            <TextField label="Hình phạt phe thua" value={punishment} onChange={(event) => setPunishment(event.target.value)} />
          </div>

          <div className="mt-6 divider-ornament text-[10px] uppercase tracking-[0.24em]">Luật điểm</div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(
              [
                ["perLike", "Lực / lượt thích"],
                ["perComment", "Lực / bình luận"],
                ["perFollow", "Lực / theo dõi"],
                ["perShare", "Lực / chia sẻ"],
                ["perGiftDiamond", "Lực / kim cương"],
                ["goldenMultiplier", "Hệ số Giờ vàng"],
                ["endgameMultiplier", "Hệ số Nước rút"],
                ["comebackLeadPct", "Ngưỡng dẫn (%)"],
                ["comebackFactor", "Hệ số bù đội thua"],
              ] as const
            ).map(([key, label]) => (
              <TextField
                key={key}
                label={label}
                type="number"
                step={key === "perGiftDiamond" ? 0.1 : key === "comebackFactor" ? 0.05 : 1}
                value={scoring[key]}
                onChange={(event) => setScoring({ ...scoring, [key]: Number(event.target.value) })}
              />
            ))}
          </div>

          <div className="mt-6 divider-ornament text-[10px] uppercase tracking-[0.24em]">Bậc quà</div>
          <div className="mt-3 space-y-2">
            {giftTiers.map((tier) => (
              <div key={tier.tier} className="grid items-end gap-2 rounded-xl border border-white/[0.06] bg-ink-950/35 p-2.5 sm:grid-cols-[44px_1.2fr_1fr_1fr_1.2fr]">
                <span className="flex h-8 items-center justify-center rounded-lg border border-gold-400/25 bg-gold-400/10 text-xs font-bold text-gold-200">
                  {tier.tier}
                </span>
                <TextField label="Nhãn" value={tier.label} onChange={(event) => updateTier(tier.tier, { label: event.target.value })} />
                <TextField label="Kim cương" type="number" min={0} value={tier.minDiamonds} onChange={(event) => updateTier(tier.tier, { minDiamonds: Number(event.target.value) })} />
                <TextField label="Lực" type="number" min={1} value={tier.power} onChange={(event) => updateTier(tier.tier, { power: Number(event.target.value) })} />
                <label className="block">
                  <span className="label">Kỹ năng</span>
                  <select
                    className="select h-[38px] text-xs"
                    value={tier.skill ?? ""}
                    onChange={(event) => updateTier(tier.tier, { skill: (event.target.value || null) as ArenaSkillId | null })}
                  >
                    <option value="">Không</option>
                    {ARENA_SKILLS.map((skill) => (
                      <option key={skill.id} value={skill.id}>
                        {skill.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
          </div>

          <div className="mt-4">
            <TagListField
              label="Mốc cộng đồng"
              values={milestones}
              onChange={setMilestones}
              hint="Mỗi mốc lực mở khoá di sản mới và hiện thông báo chung."
            />
          </div>

          <div className="mt-5 flex items-center gap-2">
            <button type="button" className="btn-primary" onClick={() => void start()} disabled={busy !== null || running}>
              <Play className="h-4 w-4" /> Bắt đầu trận Arena
            </button>
            <span className="text-[11px] text-rice/30">
              {running ? "Hãy kết thúc trận hiện tại trước." : `${durationMin} phút · ${threshold} lực/ô · khoá ${lockSec}s`}
            </span>
          </div>
        </AdminPanel>

        <div className="flex flex-col gap-4">
          <AdminPanel title="Bảng danh hiệu tích luỹ" icon={<Trophy className="h-4 w-4" />}>
            {leaderboard.data?.viewers.length ? (
              <div className="space-y-1.5">
                {leaderboard.data.viewers.map((viewer, index) => (
                  <div key={viewer.viewerId} className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5">
                    <span className="w-4 text-[10px] font-bold text-rice/30">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[11px] text-rice/65">{viewer.name}</span>
                    <RankChip rank={viewer.rank} compact />
                    <span className="tabular text-[10px] font-semibold text-gold-300/80">{formatNumber(viewer.giftTotal)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-white/[0.06] px-3 py-3 text-center text-[11px] text-rice/25">
                Chưa có viewer nào tặng quà.
              </p>
            )}
            <p className="mt-3 text-[10px] leading-relaxed text-rice/30">
              Tổng quà tích luỹ qua mọi trận quyết định danh hiệu: Lính → Đội trưởng → Tri huyện → Thái thú → Trấn thủ.
            </p>
          </AdminPanel>

          <AdminPanel title="Gợi ý vận hành" icon={<Sparkles className="h-4 w-4" />}>
            <ul className="space-y-2.5 text-[11px] leading-relaxed text-rice/40">
              <li className="flex gap-2"><span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-gold-400/60" />Comment <span className="text-rice/70">HN 3</span> chọn đội A ô 3; chỉ ghi tên tỉnh để chọn phe và dồn vào ô yếu nhất.</li>
              <li className="flex gap-2"><span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-gold-400/60" />Quà bậc 4 kích hoạt kỹ năng; thanh Tổng lực đầy sẽ tự x2 lực 15 giây.</li>
              <li className="flex gap-2"><span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-gold-400/60" />Giờ vàng và Nước rút nhân đôi lực - theo dõi thanh tiến trình ở sân khấu.</li>
              <li className="flex gap-2"><span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-gold-400/60" />Sự kiện thật đi qua cầu nối ở <Link to="/admin/connections" className="text-gold-300 hover:underline">Kết nối livestream</Link>.</li>
            </ul>
          </AdminPanel>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Đặt lại trận Arena?"
        message="Trận hiện tại sẽ bị đóng và toàn bộ trạng thái trên sân khấu bị xoá. Danh hiệu viewer tích luỹ trong DB vẫn được giữ."
        confirmLabel="Đặt lại"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          void reset();
        }}
      />
    </div>
  );
};

const TeamMini = ({ side, team, snapshot }: { side: TeamSide; team: ArenaTeamState | null; snapshot: ArenaSnapshot }) => {
  const province = team ? getProvince(team.provinceId) : undefined;
  const color = sideColor(side);
  const owned = snapshot.tiles.filter((tile) => tile.owner === side).length;
  return (
    <div className={cx("rounded-2xl border p-3", side === "B" && "text-right")} style={{ borderColor: `${color}33`, background: `${color}08` }}>
      <div className={cx("flex items-center gap-2.5", side === "B" && "flex-row-reverse")}>
        {province ? (
          <ProvinceCrest province={province} className="h-12 w-12 shrink-0" showName={false} />
        ) : (
          <div className="h-12 w-12 shrink-0 rounded-full border border-dashed border-white/10" />
        )}
        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color }}>Đội {side}</p>
          <p className="truncate font-display text-base text-rice">{province?.name ?? "Chưa có"}</p>
        </div>
      </div>
      <div className={cx("mt-2 flex items-baseline gap-2", side === "B" && "justify-end")}>
        <span className="tabular text-3xl font-extrabold text-rice">{formatNumber(team?.score ?? 0)}</span>
        <span className="text-[9px] uppercase tracking-wider text-rice/25">điểm</span>
      </div>
      <div className={cx("mt-1 flex gap-3 text-[9px] text-rice/35", side === "B" && "justify-end")}>
        <span>{owned} ô</span>
        <span>{team?.stats.supporters ?? 0} người</span>
      </div>
    </div>
  );
};

const TileRow = ({ snapshot }: { snapshot: ArenaSnapshot }) => (
  <div className="mt-3 grid grid-cols-5 gap-1.5">
    {snapshot.tiles.map((tile) => {
      const meta = CATEGORY_META[tile.category];
      const color = sideColor(tile.owner);
      const locked = tile.lockedUntil !== null && tile.lockedUntil > snapshot.serverTime;
      const pA = Math.max(0, Math.min(100, Math.round(50 + tile.tug / 2)));
      return (
        <div key={tile.id} className="rounded-lg border border-white/[0.06] bg-ink-950/50 px-2 py-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[8px] uppercase tracking-wider text-rice/35">{meta.label}</span>
            {locked && <Lock className="h-2.5 w-2.5 text-gold-300" />}
          </div>
          <p className="mt-0.5 text-[11px] font-bold" style={{ color }}>
            {tile.owner ? `Đội ${tile.owner}` : "Trung lập"}
          </p>
          <div className="mt-1 flex h-1 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-lacquer-400" style={{ width: `${pA}%` }} />
            <div className="h-full flex-1 bg-jade-400" />
          </div>
          <p className="tabular mt-0.5 text-right text-[8px] text-rice/30">
            {tile.tug > 0 ? "+" : ""}
            {tile.tug}
          </p>
        </div>
      );
    })}
  </div>
);

const TinyProvince = ({ id }: { id: string }) => {
  const province = getProvince(id);
  if (!province) return null;
  return <ProvinceCrest province={province} className="h-8 w-8 shrink-0" showName={false} />;
};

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
