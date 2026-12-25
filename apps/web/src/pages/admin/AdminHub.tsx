import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ExternalLink,
  Gift,
  Pause,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import type {
  BattleMapId,
  BattleSubMode,
  CharacterClassConfig,
  GiftConfigRule,
  HubGiftActionType,
  PlayerRecord,
  SkillConfig,
  TikTokEventType,
} from "@vlg/shared";
import { useGameHub } from "../../game/hub/hooks/useGameHub";
import { useApiQuery, useDebounced } from "../../lib/hooks";
import { api, errorMessage } from "../../lib/api";
import { useToast } from "../../components/ui/Toast";
import { SectionHeading, StatCard, Tabs } from "../../components/ui/Misc";
import { SelectField, TextField, Toggle } from "../../components/ui/Form";
import { cx } from "../../lib/cx";

type TabId = "control" | "battle" | "gifts" | "players" | "effects";

const SUB_MODES: Array<{ id: BattleSubMode; label: string }> = [
  { id: "solo", label: "Solo Battle" },
  { id: "team", label: "Team Battle" },
  { id: "last-man-standing", label: "Last Man Standing" },
  { id: "boss-battle", label: "Boss Battle" },
  { id: "endless", label: "Endless (tự sang ván)" },
];

const MAPS: Array<{ id: BattleMapId; label: string }> = [
  { id: "fantasy-forest", label: "Rừng huyền thoại" },
  { id: "village-forest", label: "Làng & rừng" },
  { id: "dungeon", label: "Hầm ngục" },
  { id: "sketch-town", label: "Phố ký hoạ" },
];

const EVENT_TYPES: TikTokEventType[] = ["join", "follow", "like", "comment", "gift", "share"];

const ACTIONS: HubGiftActionType[] = [
  "spawn_player",
  "add_exp",
  "add_energy",
  "heal_player",
  "supply_drop",
  "small_explosion",
  "air_support",
  "spawn_boss",
  "revive_player",
  "fireball",
  "thunder",
  "meteor",
  "shield",
  "rage",
];

interface BattleConfigResponse {
  config: {
    subMode: BattleSubMode;
    mapId: BattleMapId;
    maxPlayers: number;
    matchDurationSeconds: number;
    teamCount: 2 | 3 | 4;
    allowRevive: boolean;
    allowLateJoin: boolean;
    maxLevel: number;
    safeZone: {
      enabled: boolean;
      stageCount: number;
      initialDelayMs: number;
      shrinkDurationMs: number;
      minRadius: number;
      baseDamagePerTick: number;
    };
  };
  characters: CharacterClassConfig[];
  balanceReport: Array<{ id: string; name: string; powerIndex: number }>;
  skills: SkillConfig[];
}

export const AdminHub = () => {
  const { status, snapshot } = useGameHub();
  const toast = useToast();
  const [tab, setTab] = useState<TabId>("control");
  const [busy, setBusy] = useState<string | null>(null);
  const [subMode, setSubMode] = useState<BattleSubMode>("solo");
  const [mapId, setMapId] = useState<BattleMapId>("fantasy-forest");
  const [playerSearch, setPlayerSearch] = useState("");
  const debouncedSearch = useDebounced(playerSearch, 300);

  const playersQuery = useApiQuery<PlayerRecord[]>(`/hub/players?search=${encodeURIComponent(debouncedSearch)}`);
  const rulesQuery = useApiQuery<{ rules: GiftConfigRule[] }>("/hub/gift-rules");
  const battleQuery = useApiQuery<BattleConfigResponse>("/hub/battle/config");

  const [ruleDraft, setRuleDraft] = useState<Partial<GiftConfigRule>>({
    eventType: "gift",
    matchKey: "",
    action: "small_explosion",
    power: 100,
    label: "",
    enabled: true,
  });

  const [charEdits, setCharEdits] = useState<Record<string, Partial<CharacterClassConfig>>>({});
  const [skillEdits, setSkillEdits] = useState<Record<string, Partial<SkillConfig>>>({});

  const run = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
    } catch (error) {
      toast.error("Thao tác thất bại", errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const activePlayers = snapshot?.totalPlayers ?? 0;
  const baseHp =
    snapshot?.mode === "zombie-survival" ? `${Math.round(snapshot.baseHp)}/${snapshot.baseMaxHp}` : "-";

  const effectEntries = useMemo(() => Object.entries(status?.effects ?? {}), [status?.effects]);
  const uiEntries = useMemo(() => Object.entries(status?.uiVisibility ?? {}), [status?.uiVisibility]);

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Game Hub"
        title="Zombie Survival & Viewer Battle"
        description="Điều khiển hai game nhập từ NewGameLive trên cùng máy chủ và cùng admin với các game khác."
        actions={
          <>
            <Link to="/hub" target="_blank" className="btn-secondary btn-xs">
              <ExternalLink className="h-3.5 w-3.5" /> Sân khấu chính
            </Link>
            <Link to="/overlay/hub" target="_blank" className="btn-secondary btn-xs">
              <ExternalLink className="h-3.5 w-3.5" /> Overlay 9:16
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Trò chơi đang chạy"
          value={status?.activeMode === "zombie-survival" ? "Zombie Survival" : "Viewer Battle"}
          hint={`Trạng thái: ${status?.gameStatus ?? "idle"} · ${status?.fps ?? 0} FPS`}
          icon={<Activity className="h-3.5 w-3.5" />}
          accent="gold"
        />
        <StatCard
          label="Người chơi"
          value={`${activePlayers} / 100`}
          hint={`Máu căn cứ: ${baseHp}`}
          icon={<Users className="h-3.5 w-3.5" />}
          accent="jade"
        />
        <StatCard
          label="Sự kiện / Quà"
          value={`${status?.tiktok.totalEvents ?? 0} / ${status?.tiktok.totalGifts ?? 0}`}
          hint={`${status?.tiktok.totalViewers ?? 0} người xem đã ghi nhận`}
          icon={<Zap className="h-3.5 w-3.5" />}
          accent="red"
        />
        <StatCard
          label="Nguồn livestream"
          value={status?.tiktok.connected ? "Đã kết nối" : status?.tiktok.testMode ? "Test mode" : "Chưa kết nối"}
          hint={status?.tiktok.liveUsername || "Bật demo hoặc bridge trong Kết nối livestream"}
          icon={<Sparkles className="h-3.5 w-3.5" />}
          accent="plain"
        />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "control", label: "Điều khiển" },
          { id: "battle", label: "Viewer Battle" },
          { id: "gifts", label: "Luật quà tặng" },
          { id: "players", label: "Người chơi" },
          { id: "effects", label: "Hiệu ứng & UI" },
        ]}
      />

      {tab === "control" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <section className="panel p-5">
              <h3 className="mb-4 font-display text-lg font-semibold text-rice">Khởi chạy</h3>
              <div className="grid gap-3 md:grid-cols-2">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void run("zombie", () => api.post("/hub/game/start", { mode: "zombie-survival" }), "Đã bắt đầu Zombie Survival")}
                  className="rounded-xl border border-jade-400/30 bg-gradient-to-br from-jade-500/20 to-ink-900 p-5 text-left transition hover:border-jade-400/60"
                >
                  <div className="flex items-center gap-2 text-lg font-black text-jade-200">
                    <Skull className="h-5 w-5" /> ZOMBIE SURVIVAL
                  </div>
                  <p className="mt-1 text-xs text-rice/45">100 người sống sót bảo vệ căn cứ trước các đợt zombie.</p>
                </button>

                <div className="rounded-xl border border-gold-400/30 bg-gradient-to-br from-gold-400/15 to-ink-900 p-5">
                  <div className="flex items-center gap-2 text-lg font-black text-gold-200">
                    <Swords className="h-5 w-5" /> VIEWER BATTLE
                  </div>
                  <p className="mt-1 text-xs text-rice/45">Đấu trường 2D · Last Man Standing · Boss.</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <SelectField value={subMode} onChange={(e) => setSubMode(e.target.value as BattleSubMode)} className="text-xs">
                      {SUB_MODES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField value={mapId} onChange={(e) => setMapId(e.target.value as BattleMapId)} className="text-xs">
                      {MAPS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      void run(
                        "battle",
                        () => api.post("/hub/game/start", { mode: "viewer-battle", subMode, mapId }),
                        "Đã bắt đầu Viewer Battle",
                      )
                    }
                    className="btn-primary btn-xs mt-3 w-full justify-center"
                  >
                    Bắt đầu
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                <button type="button" className="btn-secondary btn-xs" onClick={() => void run("pause", () => api.post("/hub/game/pause"), "Đã tạm dừng")}>
                  <Pause className="h-3.5 w-3.5" /> Tạm dừng
                </button>
                <button type="button" className="btn-secondary btn-xs" onClick={() => void run("resume", () => api.post("/hub/game/resume"), "Đã tiếp tục")}>
                  <Play className="h-3.5 w-3.5" /> Tiếp tục
                </button>
                <button type="button" className="btn-danger btn-xs" onClick={() => void run("reset", () => api.post("/hub/game/reset"), "Đã đặt lại ván")}>
                  <RotateCcw className="h-3.5 w-3.5" /> Đặt lại
                </button>
                <div className="ml-auto flex items-center gap-2 text-xs text-rice/50">
                  <span>Tốc độ {status?.gameSpeed ?? 1}x</span>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.5}
                    value={status?.gameSpeed ?? 1}
                    onChange={(e) => void api.post("/hub/game/speed", { speed: Number(e.target.value) }).catch(() => {})}
                    className="w-24"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4 text-xs">
                <span className="mr-1 font-bold text-jade-300">Zombie:</span>
                <button type="button" className="btn-secondary btn-xs" onClick={() => void run("boss", () => api.post("/hub/zombie/spawn-boss"), "Đã triệu hồi boss")}>
                  Triệu hồi Boss
                </button>
                {[5, 10, 15].map((wave) => (
                  <button
                    key={wave}
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => void run(`wave-${wave}`, () => api.post("/hub/zombie/set-wave", { wave }), `Đã nhảy tới wave ${wave}`)}
                  >
                    Wave {wave}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={() => void run("basehp", () => api.post("/hub/zombie/config", { baseMaxHp: 4000 }), "Đã đặt máu căn cứ 4000")}
                >
                  Căn cứ 4000 HP
                </button>
              </div>
            </section>

            <section className="panel p-5">
              <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-rice">
                <Zap className="h-5 w-5 text-gold-400" /> Test mode
              </h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary btn-xs" onClick={() => void run("100p", () => api.post("/hub/test-100-players"), "Đã tạo 100 người chơi thử")}>
                  Spawn 100 người chơi
                </button>
                {[
                  { label: "Join", payload: { type: "join" } },
                  { label: "Like", payload: { type: "like", likeCount: 10 } },
                  { label: "Follow", payload: { type: "follow" } },
                  { label: "HELP", payload: { type: "comment", comment: "HELP" } },
                  { label: "Rose", payload: { type: "gift", giftName: "Rose", giftCount: 1 } },
                  { label: "Galaxy", payload: { type: "gift", giftName: "Galaxy", giftCount: 1 } },
                  { label: "Lion", payload: { type: "gift", giftName: "Lion", giftCount: 1 } },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => void run(btn.label, () => api.post("/hub/test-event", { username: "Khán giả test", ...btn.payload }), `Đã gửi sự kiện ${btn.label}`)}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <section className="panel flex flex-col p-5">
            <h3 className="mb-3 font-display text-lg font-semibold text-rice">Nhật ký sự kiện</h3>
            <div className="scroll-thin flex-1 space-y-1.5 pr-1" style={{ maxHeight: 420 }}>
              {(status?.tiktok.recentLogs ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs text-rice/30">Chưa có sự kiện.</p>
              ) : (
                status!.tiktok.recentLogs.map((log) => (
                  <div key={log.id} className="flex justify-between rounded-lg border border-white/[0.06] bg-ink-950/70 px-2.5 py-1.5 text-xs">
                    <span className="shrink-0 font-semibold text-gold-300">{log.username}</span>
                    <span className="ml-2 truncate text-rice/55">{log.detail}</span>
                  </div>
                ))
              )}
            </div>
            <Link to="/admin/connections" className="btn-secondary btn-xs mt-3 justify-center">
              Cấu hình kết nối livestream
            </Link>
          </section>
        </div>
      )}

      {tab === "battle" && (
        <div className="space-y-4">
          {battleQuery.loading && <p className="text-sm text-rice/40">Đang tải cấu hình...</p>}
          {battleQuery.data && (
            <>
              <section className="panel p-5">
                <h3 className="mb-4 font-display text-lg font-semibold text-rice">Cấu hình trận</h3>
                <div className="grid gap-3 md:grid-cols-3">
                  <SelectField
                    label="Chế độ"
                    value={battleQuery.data.config.subMode}
                    onChange={(e) => void run("cfg-sub", () => api.put("/hub/battle/config", { subMode: e.target.value }), "Đã lưu chế độ").then(() => battleQuery.refetch())}
                  >
                    {SUB_MODES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField
                    label="Bản đồ"
                    value={battleQuery.data.config.mapId}
                    onChange={(e) => void run("cfg-map", () => api.put("/hub/battle/config", { mapId: e.target.value }), "Đã lưu bản đồ").then(() => battleQuery.refetch())}
                  >
                    {MAPS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </SelectField>
                  <TextField
                    label="Tối đa người chơi"
                    type="number"
                    min={2}
                    max={100}
                    defaultValue={battleQuery.data.config.maxPlayers}
                    onBlur={(e) => void run("cfg-max", () => api.put("/hub/battle/config", { maxPlayers: Number(e.target.value) }), "Đã lưu giới hạn người chơi").then(() => battleQuery.refetch())}
                  />
                  <TextField
                    label="Thời lượng (giây, 0 = không giới hạn)"
                    type="number"
                    min={0}
                    defaultValue={battleQuery.data.config.matchDurationSeconds}
                    onBlur={(e) => void run("cfg-dur", () => api.put("/hub/battle/config", { matchDurationSeconds: Number(e.target.value) }), "Đã lưu thời lượng").then(() => battleQuery.refetch())}
                  />
                  <TextField
                    label="Cấp tối đa"
                    type="number"
                    min={5}
                    max={50}
                    defaultValue={battleQuery.data.config.maxLevel}
                    onBlur={(e) => void run("cfg-lvl", () => api.put("/hub/battle/config", { maxLevel: Number(e.target.value) }), "Đã lưu cấp tối đa").then(() => battleQuery.refetch())}
                  />
                  <SelectField
                    label="Số đội"
                    value={String(battleQuery.data.config.teamCount)}
                    onChange={(e) => void run("cfg-team", () => api.put("/hub/battle/config", { teamCount: Number(e.target.value) }), "Đã lưu số đội").then(() => battleQuery.refetch())}
                  >
                    <option value="2">2 đội</option>
                    <option value="3">3 đội</option>
                    <option value="4">4 đội</option>
                  </SelectField>
                </div>
                <div className="mt-4 grid gap-4 border-t border-white/[0.06] pt-4 md:grid-cols-2">
                  <Toggle
                    checked={battleQuery.data.config.allowRevive}
                    onChange={(v) => void run("cfg-revive", () => api.put("/hub/battle/config", { allowRevive: v }), "Đã lưu hồi sinh").then(() => battleQuery.refetch())}
                    label="Cho phép hồi sinh"
                  />
                  <Toggle
                    checked={battleQuery.data.config.allowLateJoin}
                    onChange={(v) => void run("cfg-late", () => api.put("/hub/battle/config", { allowLateJoin: v }), "Đã lưu tham gia muộn").then(() => battleQuery.refetch())}
                    label="Cho phép tham gia giữa trận"
                  />
                  <Toggle
                    checked={battleQuery.data.config.safeZone.enabled}
                    onChange={(v) => void run("cfg-zone", () => api.put("/hub/battle/config", { safeZone: { enabled: v } }), "Đã lưu vùng an toàn").then(() => battleQuery.refetch())}
                    label="Bật vùng an toàn thu nhỏ"
                  />
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
                  <button type="button" className="btn-secondary btn-xs" onClick={() => void run("spawn25", () => api.post("/hub/battle/test-spawn", { count: 25 }), "Đã tạo 25 bot")}>
                    Spawn 25 bot
                  </button>
                  <button type="button" className="btn-secondary btn-xs" onClick={() => void run("spawn100", () => api.post("/hub/battle/test-spawn", { count: 100 }), "Đã tạo 100 bot")}>
                    Spawn 100 bot
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => {
                      const userId = snapshot?.leaderboard[0]?.userId;
                      if (!userId) return toast.info("Chưa có người chơi để trao chiến thắng.");
                      void run("winner", () => api.post("/hub/battle/force-winner", { userId }), "Đã trao chiến thắng cho top 1");
                    }}
                  >
                    Trao thắng top 1
                  </button>
                </div>
              </section>

              <section className="panel p-5">
                <h3 className="mb-1 font-display text-lg font-semibold text-rice">Lớp nhân vật</h3>
                <p className="mb-4 text-xs text-rice/40">Chỉnh chỉ số rồi bấm Lưu cho từng lớp. Chỉ số sức mạnh chuẩn hoá giúp cân bằng.</p>
                <div className="table-shell">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Lớp</th>
                        <th>HP</th>
                        <th>Tấn công</th>
                        <th>Phòng thủ</th>
                        <th>Tốc độ</th>
                        <th>Sức mạnh</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {battleQuery.data.characters.map((c) => {
                        const edit = charEdits[c.id] ?? {};
                        const balance = battleQuery.data!.balanceReport.find((b) => b.id === c.id);
                        return (
                          <tr key={c.id}>
                            <td className="font-semibold text-rice/85">{c.name}</td>
                            {(["hp", "attack", "defense", "speed"] as const).map((field) => (
                              <td key={field}>
                                <input
                                  type="number"
                                  className="input w-20 px-2 py-1 text-xs"
                                  value={edit[field] ?? c[field]}
                                  onChange={(e) =>
                                    setCharEdits((prev) => ({
                                      ...prev,
                                      [c.id]: { ...prev[c.id], [field]: Number(e.target.value) },
                                    }))
                                  }
                                />
                              </td>
                            ))}
                            <td className="tabular text-gold-300">{balance?.powerIndex ?? "-"}</td>
                            <td className="text-right">
                              <button
                                type="button"
                                className="btn-secondary btn-xs"
                                disabled={!charEdits[c.id]}
                                onClick={() =>
                                  void run(`char-${c.id}`, () => api.put(`/hub/battle/characters/${c.id}`, charEdits[c.id]), "Đã lưu lớp nhân vật").then(() => {
                                    setCharEdits((prev) => ({ ...prev, [c.id]: {} }));
                                    battleQuery.refetch();
                                  })
                                }
                              >
                                Lưu
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel p-5">
                <h3 className="mb-1 font-display text-lg font-semibold text-rice">Kỹ năng</h3>
                <p className="mb-4 text-xs text-rice/40">Sát thương, hồi chiêu, tầm, bán kính, thời gian hiệu lực và năng lượng.</p>
                <div className="table-shell">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Kỹ năng</th>
                        <th>Sát thương</th>
                        <th>Hồi chiêu (ms)</th>
                        <th>Tầm</th>
                        <th>Bán kính</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {battleQuery.data.skills.map((s) => {
                        const edit = skillEdits[s.id] ?? {};
                        return (
                          <tr key={s.id}>
                            <td className="font-semibold text-rice/85">{s.name}</td>
                            {(["damage", "cooldownMs", "range", "radius"] as const).map((field) => (
                              <td key={field}>
                                <input
                                  type="number"
                                  className="input w-24 px-2 py-1 text-xs"
                                  value={edit[field] ?? s[field]}
                                  onChange={(e) =>
                                    setSkillEdits((prev) => ({
                                      ...prev,
                                      [s.id]: { ...prev[s.id], [field]: Number(e.target.value) },
                                    }))
                                  }
                                />
                              </td>
                            ))}
                            <td className="text-right">
                              <button
                                type="button"
                                className="btn-secondary btn-xs"
                                disabled={!skillEdits[s.id]}
                                onClick={() =>
                                  void run(`skill-${s.id}`, () => api.put(`/hub/battle/skills/${s.id}`, skillEdits[s.id]), "Đã lưu kỹ năng").then(() => {
                                    setSkillEdits((prev) => ({ ...prev, [s.id]: {} }));
                                    battleQuery.refetch();
                                  })
                                }
                              >
                                Lưu
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {tab === "gifts" && (
        <section className="panel space-y-5 p-5">
          <h3 className="font-display text-lg font-semibold text-rice">Luật quà tặng & sự kiện</h3>
          <div className="grid gap-2 md:grid-cols-6">
            <SelectField
              value={ruleDraft.eventType}
              onChange={(e) => setRuleDraft({ ...ruleDraft, eventType: e.target.value as TikTokEventType })}
              aria-label="Loại sự kiện"
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectField>
            <TextField
              placeholder="Tên quà / ID / từ khoá"
              value={ruleDraft.matchKey ?? ""}
              onChange={(e) => setRuleDraft({ ...ruleDraft, matchKey: e.target.value })}
            />
            <SelectField
              value={ruleDraft.action}
              onChange={(e) => setRuleDraft({ ...ruleDraft, action: e.target.value as HubGiftActionType })}
              aria-label="Hành động"
            >
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </SelectField>
            <TextField
              type="number"
              placeholder="Power"
              value={ruleDraft.power ?? 100}
              onChange={(e) => setRuleDraft({ ...ruleDraft, power: Number(e.target.value) })}
            />
            <TextField placeholder="Nhãn" value={ruleDraft.label ?? ""} onChange={(e) => setRuleDraft({ ...ruleDraft, label: e.target.value })} />
            <button
              type="button"
              className="btn-primary justify-center"
              onClick={() => {
                if (!ruleDraft.matchKey || !ruleDraft.label) {
                  toast.info("Nhập đủ match key và nhãn trước khi thêm.");
                  return;
                }
                void run(
                  "add-rule",
                  () =>
                    api.post("/hub/gift-rules", {
                      id: `rule-${Date.now()}`,
                      eventType: ruleDraft.eventType ?? "gift",
                      matchKey: ruleDraft.matchKey,
                      action: ruleDraft.action ?? "small_explosion",
                      power: Number(ruleDraft.power) || 50,
                      label: ruleDraft.label,
                      enabled: true,
                    }),
                  "Đã thêm luật",
                ).then(() => {
                  setRuleDraft({ eventType: "gift", matchKey: "", action: "small_explosion", power: 100, label: "", enabled: true });
                  rulesQuery.refetch();
                });
              }}
            >
              Thêm luật
            </button>
          </div>

          <div className="table-shell">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Sự kiện</th>
                  <th>Match key</th>
                  <th>Hành động</th>
                  <th>Power</th>
                  <th>Nhãn</th>
                  <th>Bật</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(rulesQuery.data?.rules ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="font-semibold">{r.eventType}</td>
                    <td className="font-mono text-gold-300">{r.matchKey}</td>
                    <td>{r.action}</td>
                    <td>{r.power}</td>
                    <td className="text-rice/60">{r.label}</td>
                    <td>
                      <span className={cx("chip text-[10px]", r.enabled ? "chip-jade" : "chip-red")}>{r.enabled ? "Bật" : "Tắt"}</span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-ghost btn-xs text-lacquer-300"
                        onClick={() => void run(`del-${r.id}`, () => api.del(`/hub/gift-rules/${r.id}`), "Đã xoá luật").then(() => rulesQuery.refetch())}
                        aria-label={`Xoá luật ${r.label}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <GiftRulesJson />
        </section>
      )}

      {tab === "players" && (
        <section className="panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-semibold text-rice">Người chơi & kiểm duyệt</h3>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rice/30" />
                <input
                  className="input w-56 py-1.5 pl-8 text-sm"
                  placeholder="Tìm username..."
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn-danger btn-xs"
                onClick={() => void run("reset-lb", () => api.post("/hub/players/reset-leaderboard"), "Đã đặt lại bảng xếp hạng").then(() => playersQuery.refetch())}
              >
                Reset bảng xếp hạng
              </button>
            </div>
          </div>

          <div className="table-shell">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Điểm</th>
                  <th>Hạ gục</th>
                  <th>Thắng</th>
                  <th>Trạng thái</th>
                  <th className="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(playersQuery.data ?? []).map((p) => (
                  <tr key={p.userId}>
                    <td className="font-semibold text-rice/85">{p.username}</td>
                    <td className="tabular">{p.score}</td>
                    <td className="tabular">{p.kills}</td>
                    <td className="tabular">{p.wins}</td>
                    <td>
                      <span className={cx("chip text-[10px]", p.isBlocked ? "chip-red" : "chip-jade")}>
                        {p.isBlocked ? "Đã chặn" : "Hoạt động"}
                      </span>
                    </td>
                    <td className="space-x-1.5 text-right">
                      <button type="button" className="btn-secondary btn-xs" onClick={() => void run(`rev-${p.userId}`, () => api.post(`/hub/players/${p.userId}/revive`), "Đã hồi sinh")}>
                        Hồi sinh
                      </button>
                      <button type="button" className="btn-secondary btn-xs" onClick={() => void run(`pow-${p.userId}`, () => api.post(`/hub/players/${p.userId}/power`, { delta: 15 }), "Đã cộng power")}>
                        +Power
                      </button>
                      <button type="button" className="btn-secondary btn-xs" onClick={() => void run(`kick-${p.userId}`, () => api.post(`/hub/players/${p.userId}/kick`), "Đã kick")}>
                        Kick
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        onClick={() =>
                          void run(`block-${p.userId}`, () => api.post(`/hub/players/${p.userId}/block`, { blocked: !p.isBlocked }), p.isBlocked ? "Đã bỏ chặn" : "Đã chặn").then(() =>
                            playersQuery.refetch(),
                          )
                        }
                      >
                        <ShieldAlert className="h-3 w-3" /> {p.isBlocked ? "Bỏ chặn" : "Chặn"}
                      </button>
                    </td>
                  </tr>
                ))}
                {playersQuery.data?.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-rice/30">
                      Chưa có người chơi nào trong cơ sở dữ liệu.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "effects" && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="panel space-y-3 p-5">
            <h3 className="font-display text-lg font-semibold text-rice">Hiệu ứng hình ảnh & âm thanh</h3>
            {effectEntries.map(([key, value]) => (
              <Toggle
                key={key}
                checked={Boolean(value)}
                onChange={(v) => void api.post("/hub/effects", { [key]: v }).catch((error: unknown) => toast.error("Không lưu được", errorMessage(error)))}
                label={key.replace(/([A-Z])/g, " $1")}
              />
            ))}
          </section>

          <section className="panel space-y-3 p-5">
            <h3 className="font-display text-lg font-semibold text-rice">Hiển thị UI trên OBS</h3>
            {uiEntries.map(([key, value]) => (
              <Toggle
                key={key}
                checked={Boolean(value)}
                onChange={(v) => void api.post("/hub/ui", { [key]: v }).catch((error: unknown) => toast.error("Không lưu được", errorMessage(error)))}
                label={key.replace(/([A-Z])/g, " $1")}
              />
            ))}
            <div className="rounded-xl border border-gold-400/20 bg-gold-400/[0.05] p-3 text-xs leading-relaxed text-rice/50">
              <Gift className="mb-1 h-4 w-4 text-gold-300" />
              Các thay đổi áp dụng ngay cho overlay tại <span className="font-mono text-gold-300">/overlay/hub</span> mà không cần tải lại trang.
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

const GiftRulesJson = () => {
  const rulesQuery = useApiQuery<{ rules: GiftConfigRule[] }>("/hub/gift-rules");
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-950/60 p-3">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-rice/35">Xem nhanh JSON</p>
      <pre className="scroll-thin max-h-40 text-[10px] leading-relaxed text-rice/50">{JSON.stringify(rulesQuery.data?.rules ?? [], null, 2)}</pre>
    </div>
  );
};
