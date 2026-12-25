import { useEffect, useState } from "react";
import type {
  BattleDamageNumberEvent,
  GameSnapshot,
  HubSystemStatus,
  NotificationBanner,
  VisualEffectEvent,
} from "@vlg/shared";
import { soundManager } from "../services/audio";
import { connectSocket } from "../../../lib/socket";

/** Kết nối các sự kiện realtime của Game Hub (server là nguồn chân lý). */
export function useGameHub() {
  const [status, setStatus] = useState<HubSystemStatus | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [banners, setBanners] = useState<NotificationBanner[]>([]);
  const [lastEffect, setLastEffect] = useState<VisualEffectEvent | null>(null);
  const [lastDamage, setLastDamage] = useState<BattleDamageNumberEvent | null>(null);

  useEffect(() => {
    const socket = connectSocket();

    const onStatus = (data: HubSystemStatus) => {
      setStatus(data);
      soundManager.enabled = data.effects.sound;
    };
    const onSnapshot = (data: GameSnapshot) => setSnapshot(data);
    const onEffect = (fx: VisualEffectEvent) => {
      setLastEffect(fx);
      if (fx.type === "explosion" || fx.type === "air_support" || fx.type === "meteor") {
        soundManager.playExplosion();
      } else if (fx.type === "level_up") {
        soundManager.playLevelUp();
      } else if (fx.type === "boss_spawn") {
        soundManager.playBoss();
      } else {
        soundManager.playGift();
      }
    };
    const onBanner = (banner: NotificationBanner) => {
      setBanners((prev) => [banner, ...prev].slice(0, 4));
    };
    const onDamage = (dmg: BattleDamageNumberEvent) => setLastDamage(dmg);

    socket.on("hub:status", onStatus);
    socket.on("hub:snapshot", onSnapshot);
    socket.on("hub:effect", onEffect);
    socket.on("hub:banner", onBanner);
    socket.on("hub:damage", onDamage);

    return () => {
      socket.off("hub:status", onStatus);
      socket.off("hub:snapshot", onSnapshot);
      socket.off("hub:effect", onEffect);
      socket.off("hub:banner", onBanner);
      socket.off("hub:damage", onDamage);
    };
  }, []);

  return { status, snapshot, banners, lastEffect, lastDamage };
}
