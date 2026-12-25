import { useEffect, useRef } from "react";
import type { ArenaSnapshot } from "@vlg/shared";
import { playCaptureSound, playCountdownSound, playGiftSound, resumeArenaAudio } from "./arenaSound";

/** Phát âm thanh ngắn khi có sự kiện mới hoặc 10 giây cuối - tôn trọng nút bật/tắt. */
export const useArenaSound = (snapshot: ArenaSnapshot, enabled: boolean): void => {
  const lastTs = useRef(0);
  const lastSecond = useRef<number | null>(null);

  useEffect(() => {
    const resume = () => resumeArenaAudio();
    window.addEventListener("pointerdown", resume, { once: true });
    return () => window.removeEventListener("pointerdown", resume);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const newest = snapshot.recentEvents[0];
    if (!newest) return;
    if (lastTs.current === 0) {
      lastTs.current = newest.ts;
      return;
    }
    if (newest.ts <= lastTs.current) return;
    const fresh = snapshot.recentEvents.filter((event) => event.ts > lastTs.current);
    lastTs.current = newest.ts;
    if (fresh.some((event) => event.kind === "capture")) playCaptureSound();
    const gift = fresh.find((event) => event.kind === "gift" && event.giftTier);
    if (gift?.giftTier) playGiftSound(gift.giftTier);
  }, [snapshot.recentEvents, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const second = snapshot.remainingSec;
    if (lastSecond.current === second) return;
    lastSecond.current = second;
    if (second > 0 && second <= 10) playCountdownSound();
  }, [snapshot.remainingSec, enabled]);
};
