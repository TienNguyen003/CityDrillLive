import { useEffect, useMemo, useRef, useState } from "react";
import type { TikplayGameId, TikplaySnapshot } from "@vlg/shared";
import type { Renderer } from "./renderers/tankClash";
import { createTankClashRenderer } from "./renderers/tankClash";
import { createBloxRacersRenderer } from "./renderers/bloxRacers";
import { createBattlePetRoyaleRenderer } from "./renderers/battlePetRoyale";
import { createMarbleRushRenderer } from "./renderers/marbleRush";
import { createShoveTheSnowRenderer } from "./renderers/shoveTheSnow";
import { ThreeStage, getThreeRenderer, hasThreeRenderer } from "./renderers/three";
import type { ThreeGameRenderer, FieldPoint } from "./renderers/three";

export type FieldMapper = (clientX: number, clientY: number, rect: DOMRect) => FieldPoint | null;
import { MARBLE_FRAME_H, MARBLE_FRAME_W } from "./hud/theme";

const RENDERERS: Record<TikplayGameId, () => Renderer> = {
  "tank-clash": createTankClashRenderer,
  "blox-racers": createBloxRacersRenderer,
  "battle-pet-royale": createBattlePetRoyaleRenderer,
  "marble-rush": createMarbleRushRenderer,
  "shove-the-snow": createShoveTheSnowRenderer,
};

const readDebugFlag = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("tikplay-debug") === "1";
  } catch {
    return false;
  }
};

/**
 * Canvas sân khấu của TikPlay. Vẽ 60fps từ snapshot mới nhất (không qua React state mỗi khung hình).
 *
 * - Game có trong registry 3D (`renderers/three`) → dựng `ThreeStage` + renderer 3D trong host div.
 * - Game chưa có 3D, hoặc WebGL/asset lỗi → fallback về renderer 2D tương ứng (canvas 2D riêng).
 * - `?tikplay-debug=1`: badge nhỏ hiển thị FPS + draw call + số hạt.
 */
export const TikPlayCanvas = ({
  snapshot,
  fieldMapperRef,
}: {
  snapshot: TikplaySnapshot | null;
  fieldMapperRef?: React.MutableRefObject<FieldMapper | null>;
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const [fallbackGames, setFallbackGames] = useState<Set<TikplayGameId>>(() => new Set());

  const snapshotRef = useRef<TikplaySnapshot | null>(snapshot);
  snapshotRef.current = snapshot;

  const debugEnabled = useMemo(readDebugFlag, []);
  const gameId = snapshot?.game ?? null;
  const wants3D = gameId !== null && hasThreeRenderer(gameId) && !fallbackGames.has(gameId);
  const renderer2d = useMemo(() => (gameId && !wants3D ? RENDERERS[gameId]() : null), [gameId, wants3D]);

  useEffect(() => {
    if (!fieldMapperRef) return;
    if (!wants3D) fieldMapperRef.current = null;
    return () => {
      if (fieldMapperRef) fieldMapperRef.current = null;
    };
  }, [fieldMapperRef, wants3D, gameId]);

  // ---------------------------------------------------------------- 2D (fallback / mặc định)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !renderer2d) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("resize", resize);

    let raf = 0;
    let frames = 0;
    let lastSample = performance.now();
    const loop = (frameTime: number) => {
      raf = requestAnimationFrame(loop);
      frames += 1;
      const elapsed = frameTime - lastSample;
      if (elapsed >= 500) {
        const fps = Math.round((frames * 1000) / elapsed);
        frames = 0;
        lastSample = frameTime;
        if (debugEnabled && badgeRef.current) {
          badgeRef.current.textContent = `2D · ${fps} FPS · 1 draw call · — hạt`;
        }
      }

      const current = snapshotRef.current;
      if (!current) return;
      const { width, height } = canvas;
      if (width === 0 || height === 0) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      // Marble Rush vẽ trong world dọc 9:16 (607.5×1080); các game khác giữ world 1280×720.
      const vertical = current.game === "marble-rush";
      const worldW = vertical ? MARBLE_FRAME_W : 1280;
      const worldH = vertical ? MARBLE_FRAME_H : 720;
      ctx.setTransform(width / worldW, 0, 0, height / worldH, 0, 0);
      try {
        renderer2d(ctx, current, Date.now());
      } catch {
        /* một lỗi vẽ không được làm chết vòng lặp */
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [renderer2d, debugEnabled]);

  // ---------------------------------------------------------------- 3D (registry)
  useEffect(() => {
    if (!gameId || !wants3D) return;
    const container = hostRef.current;
    const factory = getThreeRenderer(gameId);
    if (!container || !factory) return;

    let disposed = false;
    let fallbackRequested = false;
    let stage: ThreeStage | null = null;
    let game: ThreeGameRenderer | null = null;
    let raf = 0;
    let removeContextListener: (() => void) | null = null;

    const failTo2D = () => {
      if (disposed || fallbackRequested) return;
      fallbackRequested = true;
      if (fieldMapperRef) fieldMapperRef.current = null;
      setFallbackGames((prev) => {
        if (prev.has(gameId)) return prev;
        const next = new Set(prev);
        next.add(gameId);
        return next;
      });
    };

    const start = async () => {
      try {
        const createdStage = new ThreeStage({ container });
        stage = createdStage;
        const onContextLost = (event: Event) => {
          event.preventDefault();
          failTo2D();
        };
        createdStage.canvas.addEventListener("webglcontextlost", onContextLost);
        removeContextListener = () => createdStage.canvas.removeEventListener("webglcontextlost", onContextLost);

        const createdGame = await factory(createdStage);
        if (disposed || fallbackRequested) {
          try {
            createdGame.dispose();
          } catch {
            /* bỏ qua lỗi khi đã huỷ */
          }
          if (stage === createdStage) createdStage.dispose();
          return;
        }
        game = createdGame;
        if (fieldMapperRef) fieldMapperRef.current = createdGame.screenToField ?? null;

        let lastFrame = performance.now();
        let frames = 0;
        let lastSample = lastFrame;
        let errorStreak = 0;

        const loop = (frameTime: number) => {
          if (disposed || fallbackRequested) return;
          raf = requestAnimationFrame(loop);
          const dtSec = Math.min(0.1, Math.max(0, (frameTime - lastFrame) / 1000));
          lastFrame = frameTime;
          try {
            const current = snapshotRef.current;
            if (current && current.game === gameId) {
              createdGame.update(current, Date.now(), dtSec);
            }
            createdStage.render();
            errorStreak = 0;

            frames += 1;
            const elapsed = frameTime - lastSample;
            if (elapsed >= 500) {
              const fps = Math.round((frames * 1000) / elapsed);
              frames = 0;
              lastSample = frameTime;
              if (debugEnabled && badgeRef.current) {
                const drawCalls = createdStage.getDrawCalls();
                const particles = createdGame.getParticleCount?.() ?? 0;
                badgeRef.current.textContent = `3D · ${fps} FPS · ${drawCalls} draw call · ${particles} hạt`;
              }
            }
          } catch {
            errorStreak += 1;
            if (errorStreak > 30) failTo2D();
          }
        };
        raf = requestAnimationFrame(loop);
      } catch {
        removeContextListener?.();
        removeContextListener = null;
        if (stage && !game) {
          try {
            stage.dispose();
          } catch {
            /* bỏ qua */
          }
          stage = null;
        }
        failTo2D();
      }
    };
    void start();

    return () => {
      disposed = true;
      if (fieldMapperRef) fieldMapperRef.current = null;
      cancelAnimationFrame(raf);
      removeContextListener?.();
      removeContextListener = null;
      const currentGame = game;
      const currentStage = stage;
      game = null;
      stage = null;
      try {
        currentGame?.dispose();
      } catch {
        /* dispose lỗi không được chặn unmount */
      }
      try {
        currentStage?.dispose();
      } catch {
        /* bỏ qua */
      }
    };
  }, [gameId, wants3D, debugEnabled]);

  return (
    <>
      <div ref={hostRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
      {renderer2d !== null && (
        <canvas key={gameId ?? "2d"} ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
      )}
      {debugEnabled && (
        <div
          ref={badgeRef}
          className="pointer-events-none absolute left-1/2 top-2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/20 bg-black/80 px-3 py-1 font-mono text-[11px] font-bold tabular-nums text-lime-300"
        >
          {wants3D ? "3D · …" : "2D · …"}
        </div>
      )}
    </>
  );
};
