import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Crown,
  Flame,
  Heart,
  Maximize2,
  Monitor,
  Shield,
  Skull,
  Smartphone,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import type { BattleMapId } from "@vlg/shared";
import { useGameHub } from "../game/hub/hooks/useGameHub";
import { ViewerBattleCanvas } from "../game/hub/components/games/viewer-battle/ViewerBattleCanvas";
import { ZombieSurvivalCanvas } from "../game/hub/components/games/zombie-survival/ZombieSurvivalCanvas";
import { GameTopBar } from "../components/layout/GameTopBar";
import { ProgressBar } from "../components/ui/Misc";
import { api } from "../lib/api";
import { cx } from "../lib/cx";

const MAP_OPTIONS: Array<{ id: BattleMapId; label: string }> = [
  { id: "fantasy-forest", label: "Rừng huyền thoại" },
  { id: "village-forest", label: "Làng & rừng" },
  { id: "dungeon", label: "Hầm ngục" },
  { id: "sketch-town", label: "Phố ký hoạ" },
];

export const HubStagePage = () => {
  const { status, snapshot, banners, lastEffect } = useGameHub();
  const [layoutMode, setLayoutMode] = useState<"desktop" | "portrait">(() =>
    new URLSearchParams(window.location.search).get("mode") === "9:16" ? "portrait" : "desktop",
  );

  const ui = status?.uiVisibility ?? {
    showHeader: true,
    showLeaderboard: true,
    showNotifications: true,
    showStatusBar: true,
  };
  const isZombie = snapshot?.mode === "zombie-survival";
  const top5 = snapshot?.leaderboard.slice(0, 5) ?? [];
  const activeBoss =
    snapshot?.mode === "zombie-survival"
      ? snapshot.zombies.find((z) => z.type === "boss")
      : snapshot?.mode === "viewer-battle"
        ? snapshot.boss
        : null;
  const baseHpPct =
    snapshot?.mode === "zombie-survival"
      ? Math.max(0, Math.min(100, (snapshot.baseHp / Math.max(1, snapshot.baseMaxHp)) * 100))
      : 100;
  const isDesktop = layoutMode === "desktop";

  const changeMap = (mapId: BattleMapId) => {
    void api.post("/hub/game/start", { mode: "viewer-battle", mapId }).catch(() => {});
  };

  return (
    <div className="flex min-h-screen flex-col bg-ink-950">
      <GameTopBar
        title="Game Hub"
        subtitle="Zombie Survival · Viewer Battle"
        backTo="/"
        right={
          <>
            <Link to="/overlay/hub" target="_blank" className="btn-secondary btn-xs">
              <Maximize2 className="h-3.5 w-3.5" /> Overlay
            </Link>
            <Link to="/admin/hub" className="btn-secondary btn-xs">
              <Shield className="h-3.5 w-3.5" /> Điều khiển
            </Link>
          </>
        }
      />

      <div className="mx-auto flex w-full max-w-[1720px] min-h-0 flex-1 flex-col gap-4 p-4 lg:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={cx("chip", isZombie ? "chip-jade" : "chip-gold")}>
                {isZombie ? <Skull className="h-3.5 w-3.5" /> : <Swords className="h-3.5 w-3.5" />}
                {isZombie ? "Zombie Survival" : "Viewer Battle"}
              </span>
              <span className="chip">
                <span className={cx("h-1.5 w-1.5 rounded-full", snapshot?.status === "running" ? "animate-pulse bg-jade-400" : "bg-rice/25")} />
                {snapshot?.status?.toUpperCase() ?? "IDLE"}
              </span>
              {snapshot && (
                <span className="chip-red">
                  <Heart className="h-3 w-3" />
                  {isZombie
                    ? `${snapshot.survivorsAlive}/${snapshot.totalPlayers}`
                    : `${snapshot.aliveCount}/${snapshot.totalPlayers}`}{" "}
                  còn sống
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!isZombie && (
                <select
                  value={snapshot?.mode === "viewer-battle" ? snapshot.mapId : "fantasy-forest"}
                  onChange={(e) => changeMap(e.target.value as BattleMapId)}
                  className="select w-auto py-1.5 text-xs"
                >
                  {MAP_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex rounded-xl border border-white/10 bg-ink-950/60 p-0.5">
                <button
                  type="button"
                  onClick={() => setLayoutMode("desktop")}
                  className={cx(
                    "flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition",
                    isDesktop ? "bg-gold-400/15 text-gold-200" : "text-rice/40 hover:text-rice",
                  )}
                >
                  <Monitor className="h-3.5 w-3.5" /> 16:9
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode("portrait")}
                  className={cx(
                    "flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition",
                    !isDesktop ? "bg-lacquer-500/15 text-lacquer-300" : "text-rice/40 hover:text-rice",
                  )}
                >
                  <Smartphone className="h-3.5 w-3.5" /> 9:16
                </button>
              </div>
            </div>
          </div>

          {ui.showStatusBar && snapshot && (
            <div className="panel mb-3 space-y-2 px-4 py-3">
              {snapshot.mode === "zombie-survival" ? (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-[180px] flex-1">
                    <div className="mb-1 flex justify-between text-[11px] font-bold text-lacquer-300">
                      <span className="flex items-center gap-1">
                        <Heart className="h-3 w-3" /> MÁU CĂN CỨ
                      </span>
                      <span className="tabular">
                        {snapshot.baseHp}/{snapshot.baseMaxHp}
                      </span>
                    </div>
                    <ProgressBar value={baseHpPct} barClassName="bg-gradient-to-r from-lacquer-600 to-gold-400" />
                  </div>
                  <span className="chip-gold">
                    <Zap className="h-3.5 w-3.5" /> {snapshot.baseEnergy}%
                  </span>
                  <span className="chip-jade">
                    <Shield className="h-3.5 w-3.5" /> Wave {snapshot.wave}/{snapshot.targetWaves}
                  </span>
                  <span className="chip">{snapshot.survivalTimeSeconds ?? 0}s sống sót</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="chip-gold">
                    <Trophy className="h-3.5 w-3.5" /> {snapshot.subMode.toUpperCase()}
                  </span>
                  {snapshot.safeZone.enabled ? (
                    <span className="chip-red">
                      <Flame className="h-3.5 w-3.5" /> Vùng an toàn {snapshot.arenaRadius}m · tầng{" "}
                      {snapshot.safeZone.stage}/{snapshot.safeZone.totalStages}
                    </span>
                  ) : (
                    <span className="chip-jade">
                      <Flame className="h-3.5 w-3.5" /> Toàn bản đồ · {snapshot.mapId}
                    </span>
                  )}
                  <span className="chip">{snapshot.elapsedSeconds}s</span>
                </div>
              )}

              {activeBoss && activeBoss.hp > 0 && (
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold text-lacquer-300">
                    <span className="flex items-center gap-1">
                      <Skull className="h-3 w-3" /> BOSS HP
                    </span>
                    <span className="tabular">
                      {Math.max(0, Math.round(activeBoss.hp))}/{Math.round(activeBoss.maxHp)}
                    </span>
                  </div>
                  <ProgressBar
                    value={Math.max(0, Math.min(100, (activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100))}
                    barClassName="bg-gradient-to-r from-lacquer-700 via-lacquer-500 to-gold-400"
                  />
                </div>
              )}
            </div>
          )}

          <div
            className={cx(
              "relative mx-auto w-full overflow-hidden rounded-2xl border border-gold-400/15 bg-ink-950 shadow-panel",
              isDesktop ? "aspect-video" : "aspect-[9/16] max-w-[440px] max-h-[78vh]",
            )}
          >
            {snapshot?.mode === "viewer-battle" ? (
              <ViewerBattleCanvas
                snapshot={snapshot}
                lastEffect={lastEffect}
                effectsConfig={status?.effects}
                layoutMode={layoutMode}
                showZoomControls
              />
            ) : (
              <ZombieSurvivalCanvas
                snapshot={snapshot?.mode === "zombie-survival" ? snapshot : null}
                lastEffect={lastEffect}
                effectsConfig={status?.effects}
                showZoomControls
              />
            )}

            {ui.showNotifications && banners.length > 0 && (
              <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-1.5">
                {banners.slice(0, 3).map((b) => (
                  <div key={b.id} className="glass flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold text-rice shadow-panel">
                    <span className="text-gold-400">★</span>
                    <span className="truncate">{b.text}</span>
                  </div>
                ))}
              </div>
            )}

            {snapshot?.status === "ended" && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-ink-950/90 p-6 text-center backdrop-blur-md">
                <Crown className="mb-3 h-14 w-14 animate-bounce text-gold-400" />
                <h2 className="text-gradient-gold font-display text-2xl font-semibold">
                  {snapshot.mode === "zombie-survival"
                    ? snapshot.winnerTeam
                      ? "CHIẾN THẮNG! CĂN CỨ AN TOÀN!"
                      : "CĂN CỨ BỊ PHÁ HUỶ!"
                    : "NHÀ VÔ ĐỊCH ARENA!"}
                </h2>
                {"restartInSeconds" in snapshot && snapshot.restartInSeconds !== undefined && (
                  <p className="mt-2 animate-pulse rounded-full border border-gold-400/50 bg-gold-400/10 px-4 py-1.5 text-xs font-bold text-gold-200">
                    Ván tiếp theo sau {snapshot.restartInSeconds}s...
                  </p>
                )}
                {snapshot.mode === "viewer-battle" && snapshot.nextRoundInSeconds !== undefined && (
                  <p className="mt-2 animate-pulse rounded-full border border-gold-400/50 bg-gold-400/10 px-4 py-1.5 text-xs font-bold text-gold-200">
                    Ván tiếp theo sau {snapshot.nextRoundInSeconds}s...
                  </p>
                )}
                <div className="mt-4 w-full max-w-xs space-y-2">
                  {top5.slice(0, 3).map((p, idx) => (
                    <div
                      key={p.userId}
                      className={cx(
                        "rounded-xl border px-4 py-2.5 text-left",
                        idx === 0
                          ? "border-gold-400/60 bg-gold-400/15 text-gold-100"
                          : "border-white/10 bg-ink-900/90 text-rice/80",
                      )}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wider">
                        {idx === 0 ? "👑 TOP 1 MVP" : idx === 1 ? "🥈 TOP 2" : "🥉 TOP 3"}
                      </p>
                      <p className="text-lg font-extrabold">{p.username}</p>
                      <p className="text-xs opacity-80">
                        {p.kills} hạ gục · {p.score} điểm
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[340px]">
          <div className="panel p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="eyebrow flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5" /> Bảng xếp hạng
              </p>
              <span className="text-[10px] uppercase tracking-wider text-rice/30">
                {snapshot?.totalPlayers ?? 0} người chơi
              </span>
            </div>
            <div className="space-y-1.5">
              {top5.length === 0 ? (
                <p className="py-4 text-center text-xs text-rice/30">
                  {isZombie ? "Tham gia LIVE để bảo vệ căn cứ!" : "Bình luận hoặc tặng quà để vào sân!"}
                </p>
              ) : (
                top5.map((p, idx) => (
                  <div
                    key={p.userId}
                    className={cx(
                      "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs",
                      idx === 0
                        ? "border-gold-400/50 bg-gold-400/10 font-bold text-gold-200"
                        : "border-white/[0.06] bg-ink-950/60 text-rice/75",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-5 shrink-0 text-center font-bold text-gold-400">#{idx + 1}</span>
                      <span className="truncate">{p.username}</span>
                    </div>
                    <div className="tabular shrink-0 text-[11px] text-jade-300">
                      {p.kills}☠ · {p.contribution ?? p.score}đ
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="panel flex min-h-[180px] flex-1 flex-col p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="eyebrow flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5" /> Dòng sự kiện
              </p>
              {status?.tiktok && (
                <span className={cx("chip text-[10px]", status.tiktok.connected ? "chip-jade" : "chip-gold")}>
                  {status.tiktok.connected ? "LIVE" : status.tiktok.testMode ? "TEST" : "OFFLINE"}
                </span>
              )}
            </div>
            <div className="scroll-thin flex-1 space-y-1.5 pr-1">
              {banners.length === 0 ? (
                <p className="py-4 text-center text-xs text-rice/30">Chưa có sự kiện nào.</p>
              ) : (
                banners.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-ink-950/70 px-3 py-2 text-xs text-rice/70"
                  >
                    <span className="text-gold-400">★</span>
                    <span className="min-w-0 flex-1">{b.text}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="panel p-4">
            <p className="eyebrow mb-2">Liên kết nhanh</p>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/admin/hub" className="btn-secondary btn-xs justify-center">
                <Shield className="h-3.5 w-3.5" /> Admin Hub
              </Link>
              <Link to="/overlay/hub" target="_blank" className="btn-secondary btn-xs justify-center">
                <Maximize2 className="h-3.5 w-3.5" /> Overlay
              </Link>
              <Link to="/battle" className="btn-secondary btn-xs justify-center">
                <Swords className="h-3.5 w-3.5" /> Vietnam Battle
              </Link>
              <Link to="/territory" className="btn-secondary btn-xs justify-center">
                <Flame className="h-3.5 w-3.5" /> Territory War
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
