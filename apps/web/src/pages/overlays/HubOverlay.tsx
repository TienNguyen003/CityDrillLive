import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Crown, Heart, Shield, Skull, Swords, Trophy, Zap } from "lucide-react";
import { useGameHub } from "../../game/hub/hooks/useGameHub";
import { ViewerBattleCanvas } from "../../game/hub/components/games/viewer-battle/ViewerBattleCanvas";
import { ZombieSurvivalCanvas } from "../../game/hub/components/games/zombie-survival/ZombieSurvivalCanvas";
import { ProgressBar } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";

/** OBS Browser Source 9:16 trong suốt cho Game Hub - không có điều khiển admin. */
export const HubOverlay = () => {
  const { status, snapshot, banners, lastEffect } = useGameHub();
  const [search] = useSearchParams();
  const transparent = search.get("transparent") !== "0";

  useEffect(() => {
    document.documentElement.classList.add("overlay-html");
    document.body.classList.add("overlay-body");
    return () => {
      document.documentElement.classList.remove("overlay-html");
      document.body.classList.remove("overlay-body");
    };
  }, []);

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

  return (
    <div className={cx("flex h-screen w-screen items-center justify-center overflow-hidden", transparent ? "bg-transparent" : "bg-ink-950")}>
      <div
        className={cx(
          "relative flex h-full max-h-screen w-auto max-w-full flex-col overflow-hidden text-rice",
          transparent ? "bg-transparent" : "bg-ink-950",
        )}
        style={{ aspectRatio: "9 / 16" }}
      >
        {ui.showHeader && (
          <header className="z-10 flex shrink-0 items-center justify-between border-b border-gold-400/25 bg-gradient-to-r from-ink-950/95 via-ink-900/90 to-ink-950/95 px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold-400/40 bg-gradient-to-br from-lacquer-600 to-gold-500 shadow-glow-red">
                {isZombie ? <Skull className="h-5 w-5 text-rice" /> : <Swords className="h-5 w-5 text-rice" />}
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-gold-400">VIETNAM LIVE GAMES</p>
                <p className="text-sm font-black uppercase tracking-tight text-rice">
                  {isZombie ? "Zombie Survival" : "Viewer Battle"}
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-jade-400/40 bg-ink-950/80 px-2.5 py-1 text-right">
              <p className="text-[9px] uppercase text-rice/40">Người chơi</p>
              <p className="text-xs font-black text-jade-300">
                {isZombie
                  ? `${snapshot?.survivorsAlive ?? 0}/${snapshot?.totalPlayers ?? 0}`
                  : `${snapshot?.aliveCount ?? 0}/${snapshot?.totalPlayers ?? 0}`}
              </p>
            </div>
          </header>
        )}

        {ui.showStatusBar && snapshot && (
          <div className="z-10 shrink-0 space-y-1.5 border-b border-white/[0.06] bg-ink-900/90 px-4 py-2">
            {snapshot.mode === "zombie-survival" ? (
              <div className="flex items-center gap-3 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex justify-between text-[11px] font-bold text-lacquer-300">
                    <span className="flex items-center gap-1">
                      <Heart className="h-3 w-3" /> MÁU CĂN CỨ
                    </span>
                    <span className="tabular">
                      {snapshot.baseHp}/{snapshot.baseMaxHp}
                    </span>
                  </div>
                  <ProgressBar value={baseHpPct} barClassName="bg-gradient-to-r from-lacquer-600 to-gold-400" />
                </div>
                <span className="chip-gold shrink-0 text-[10px]">
                  <Zap className="h-3 w-3" /> {snapshot.baseEnergy}%
                </span>
                <span className="chip-jade shrink-0 text-[10px]">
                  <Shield className="h-3 w-3" /> W{snapshot.wave}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between text-xs">
                <span className="chip-gold text-[10px]">{snapshot.subMode.toUpperCase()}</span>
                <span className="chip-jade text-[10px]">
                  {snapshot.safeZone.enabled ? `VÙNG AN TOÀN ${snapshot.arenaRadius}m` : snapshot.mapId.toUpperCase()}
                </span>
              </div>
            )}

            {activeBoss && activeBoss.hp > 0 && (
              <div>
                <div className="mb-0.5 flex justify-between text-[11px] font-black text-lacquer-300">
                  <span className="flex items-center gap-1">
                    <Skull className="h-3 w-3" /> BOSS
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

        <div className="relative min-h-0 flex-1">
          {snapshot?.mode === "viewer-battle" ? (
            <ViewerBattleCanvas
              snapshot={snapshot}
              lastEffect={lastEffect}
              effectsConfig={status?.effects}
              layoutMode="portrait"
            />
          ) : (
            <ZombieSurvivalCanvas
              snapshot={snapshot?.mode === "zombie-survival" ? snapshot : null}
              lastEffect={lastEffect}
              effectsConfig={status?.effects}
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

        {ui.showLeaderboard && (
          <footer className="z-10 shrink-0 border-t border-gold-400/20 bg-ink-950/95 px-3 py-2.5 pb-5">
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-gold-400">
              <Trophy className="h-3.5 w-3.5" /> Top 5
            </p>
            <div className="space-y-1">
              {top5.length === 0 ? (
                <p className="text-center text-xs text-rice/30">
                  {isZombie ? "Tham gia LIVE để bảo vệ căn cứ!" : "Bình luận hoặc tặng quà để vào sân!"}
                </p>
              ) : (
                top5.map((p, idx) => (
                  <div
                    key={p.userId}
                    className={cx(
                      "flex items-center justify-between rounded-lg border px-2.5 py-1 text-xs",
                      idx === 0
                        ? "border-gold-400/50 bg-gold-400/15 font-bold text-gold-200"
                        : "border-white/[0.06] bg-ink-900/75 text-rice/80",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-5 shrink-0 text-center font-black text-gold-400">#{idx + 1}</span>
                      <span className="truncate">{p.username}</span>
                    </div>
                    <div className="tabular shrink-0 text-[11px] text-jade-300">
                      {p.kills}☠ · {p.contribution ?? p.score}đ
                    </div>
                  </div>
                ))
              )}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
};
