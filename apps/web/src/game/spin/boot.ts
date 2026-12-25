import * as THREE from "three";
import { createScene } from "./js/scene.js";
import { buildArena } from "./js/arena.js";
import { TopView } from "./js/tops.js";
import { VFX } from "./js/vfx.js";
import { UI, esc } from "./js/ui.js";
import { AudioEngine } from "./js/audio.js";
import { connectSocket } from "../../lib/socket";

const GIFT_ICONS: Record<string, string> = { small: "◆", medium: "✦", large: "★", special: "♛" };

/**
 * Khởi động sân khấu Spin Clash 3D vào DOM đã render bởi React.
 * Trả về hàm dọn dẹp để gọi khi rời trang.
 */
export const bootSpinArena = (root: HTMLElement): (() => void) => {
  const canvas = root.querySelector<HTMLCanvasElement>("#arena-canvas");
  if (!canvas) return () => {};

  const ui = new UI();
  const audio = new AudioEngine();
  const three = createScene(canvas);
  const { scene, cameraRig } = three;
  const vfx = new VFX(scene);

  let arena: { update: (dt: number) => void; dispose: () => void } | null = null;
  let catalog = new Map<string, { design?: Record<string, unknown> }>();
  const topViews = new Map<string, InstanceType<typeof TopView>>();
  let lastLeaderboardJson = "";
  let lastCountdown: number | null = null;

  const configureArena = (cfg: Record<string, unknown>) => {
    if (arena) arena.dispose();
    arena = buildArena(scene, cfg || {});
    three.applyArenaCamera(cfg || {});
  };

  const fallbackDesign = (top: { color?: string }) => {
    const color = top.color || "#8899aa";
    return {
      shape: "equinox",
      primary: color,
      secondary: "#141821",
      accent: "#ffffff",
      glow: color,
      scale: { radius: 0.42, height: 0.34 },
    };
  };

  const syncTops = (tops: Array<Record<string, any>>) => {
    const seen = new Set<string>();
    for (const top of tops) {
      if (!top.alive) continue;
      seen.add(top.id);
      let view = topViews.get(top.id);
      if (!view) {
        const info = catalog.get(top.type);
        view = new TopView(info?.design || fallbackDesign(top));
        view.setName(top.name || top.username);
        scene.add(view.group);
        topViews.set(top.id, view);
        view.group.position.set(top.p[0], top.p[1], top.p[2]);
      }
      view.setTarget(top.p, top.q, top.spin ?? 1);
      view.setBuffs(top.buffs || []);
    }
    for (const [id, view] of topViews) {
      if (!seen.has(id)) {
        view.dispose();
        topViews.delete(id);
      }
    }
  };

  const applyState = (state: any) => {
    if (!state || state.type !== "state") return;
    ui.setRound(state.round);
    if (
      state.round?.countdown !== null &&
      state.round?.countdown !== undefined &&
      state.round.countdown !== lastCountdown
    ) {
      lastCountdown = state.round.countdown;
      audio.countdown();
    }
    const aliveTops = (state.tops || []).filter((top: any) => top.alive);
    ui.renderPlayers(aliveTops);
    const inBattle = ["battle", "final_battle"].includes(state.round?.phase);
    const rows = inBattle
      ? (state.leaderboard || []).filter((row: any) => row.alive)
      : state.leaderboard || [];
    const lbJson = JSON.stringify(rows);
    if (lbJson !== lastLeaderboardJson) {
      lastLeaderboardJson = lbJson;
      ui.renderLeaderboard(rows);
    }
    syncTops(state.tops || []);
    const phase = state.round?.phase;
    if (phase === "final_battle") cameraRig.zoomTarget = 1.12;
    else if (phase === "battle") cameraRig.zoomTarget = 1.04;
    else cameraRig.zoomTarget = 1;
  };

  const handleEvent = (evt: any) => {
    switch (evt.event) {
      case "gift": {
        const icon = GIFT_ICONS[evt.tier] || "◆";
        audio.gift();
        ui.pushFeed({
          icon,
          color: evt.color || "#f5c451",
          title: `<b>${esc(evt.name)}</b> tặng <span class="gift-name">${esc(evt.gift)}</span> ×${esc(evt.quantity)}`,
          sub: esc(evt.message),
        });
        break;
      }
      case "buff": {
        ui.pushFeed({
          icon: "⚡",
          color: evt.color || "#f5c451",
          title: `<b>${esc(evt.name)}</b> → <span style="color:${esc(evt.color)}">${esc(evt.buff_name)}</span>${evt.stacks > 1 ? ` x${evt.stacks}` : ""}`,
          sub: esc(evt.message),
        });
        break;
      }
      case "hit": {
        if (!evt.at) break;
        audio.hit(Boolean(evt.crit));
        vfx.spawnHit(evt.at, evt.color || "#ffffff", Math.min(2.4, 0.7 + evt.damage * 0.03));
        three.addShake(Math.min(0.6, evt.damage * 0.012 + (evt.crit ? 0.18 : 0)));
        break;
      }
      case "knockout": {
        if (evt.at) vfx.spawnExplosion(evt.at, evt.color || "#f43f5e");
        audio.knockout();
        three.addShake(0.5);
        ui.pushFeed({
          icon: "☠",
          color: evt.color || "#f43f5e",
          title: `<b>${esc(evt.name)}</b> bị loại`,
          sub: esc(evt.killer ? `Hạ gục bởi ${evt.killer}` : evt.message),
        });
        break;
      }
      case "phase": {
        if (evt.phase === "battle") {
          audio.battle();
          ui.showBanner(evt.message || "LET IT RIP!", "BẮT ĐẦU", { duration: 1900 });
        } else if (evt.phase === "final_battle") {
          audio.battle();
          ui.showBanner("TRẬN CHUNG KẾT", evt.message || "", { duration: 2400, kind: "gold" });
        } else if (evt.phase === "waiting") {
          ui.showBanner("SPIN CLASH LIVE", evt.message || "GỬI QUÀ ĐỂ THAM GIA", { duration: 2000 });
        }
        break;
      }
      case "victory": {
        const winner = evt.winner;
        audio.victory();
        ui.showBanner("CHIẾN THẮNG", winner ? `${winner.name} • ${winner.type_name}` : "", {
          duration: 3400,
          kind: "green",
        });
        vfx.spawnConfetti([0, 0.6, 0], ["#f5c451", "#2dd4bf", "#f43f5e", "#34d399"]);
        if (winner) {
          ui.pushFeed({
            icon: "🏆",
            color: "#f5c451",
            title: `<b>${esc(winner.name)}</b> VÔ ĐỊCH`,
            sub: `${esc(winner.type_name)} • ${Math.round(winner.damage)} dmg`,
          });
        }
        break;
      }
      case "combo": {
        ui.showBanner(`COMBO ×${evt.count}`, evt.gift || "", { duration: 1300, kind: "gold" });
        break;
      }
      case "upgrade": {
        ui.pushFeed({
          icon: "⬆",
          color: "#34d399",
          title: `<b>${esc(evt.name)}</b> nâng cấp Lv.${evt.level}`,
          sub: `+${Math.round(evt.hp_gain)} HP`,
        });
        break;
      }
      case "join":
      case "follow": {
        ui.pushFeed({ icon: "➜", color: "#2dd4bf", title: esc(evt.message || `${evt.name} tham gia`) });
        break;
      }
      case "announcement": {
        ui.pushFeed({ icon: "📣", color: "#a78bfa", title: esc(evt.message) });
        break;
      }
      case "gift_unmapped":
      case "arena_full":
      case "gift_error": {
        ui.pushFeed({ icon: "!", color: "#f5c451", title: esc(evt.message) });
        break;
      }
      default:
        break;
    }
  };

  const socket = connectSocket();
  socket.on("spin:state", applyState);
  socket.on("spin:event", handleEvent);
  ui.setConnection("connecting");

  const onConnect = () => ui.setConnection("online");
  const onDisconnect = () => ui.setConnection("offline");
  socket.on("connect", onConnect);
  socket.on("disconnect", onDisconnect);
  if (socket.connected) ui.setConnection("online");

  fetch("/api/spin/config")
    .then((res) => res.json())
    .then((cfg: any) => {
      catalog = new Map((cfg?.tops || []).map((t: any) => [t.key, t]));
      ui.setMaxTops(cfg?.rounds?.max_tops);
      configureArena(cfg?.arena);
    })
    .catch(() => configureArena({}));

  fetch("/api/spin/state")
    .then((res) => res.json())
    .then((state) => applyState(state))
    .catch(() => {});

  const clock = new THREE.Clock();
  let elapsed = 0;
  let raf = 0;
  const animate = () => {
    raf = requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    elapsed += dt;
    audio.tick(dt);
    three.updateCamera(dt, elapsed);
    if (arena) arena.update(dt);
    for (const view of topViews.values()) {
      view.update(dt, elapsed);
      if (view.speed > 2.4 && Math.random() < dt * 3) {
        vfx.spawnHit([view.group.position.x, 0.1, view.group.position.z], view.color, 0.2);
      }
    }
    vfx.update(dt);
    three.render();
  };
  animate();

  return () => {
    cancelAnimationFrame(raf);
    socket.off("spin:state", applyState);
    socket.off("spin:event", handleEvent);
    socket.off("connect", onConnect);
    socket.off("disconnect", onDisconnect);
    for (const view of topViews.values()) view.dispose();
    topViews.clear();
    arena?.dispose();
    three.dispose?.();
  };
};
