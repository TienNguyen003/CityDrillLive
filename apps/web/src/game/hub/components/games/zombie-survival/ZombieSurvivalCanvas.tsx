import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { GAME_WORLD_HEIGHT, GAME_WORLD_WIDTH } from "@vlg/shared";
import {
  EffectsConfig,
  VisualEffectEvent,
  ZombieSurvivalSnapshot,
} from "@vlg/shared";
import { ZombieGameScene } from '../../../games/zombie-survival/scenes/ZombieGameScene';

interface Props {
  snapshot: ZombieSurvivalSnapshot | null;
  lastEffect: VisualEffectEvent | null;
  effectsConfig?: EffectsConfig;
  showZoomControls?: boolean;
}

export const ZombieSurvivalCanvas: React.FC<Props> = ({
  snapshot,
  lastEffect,
  effectsConfig,
  showZoomControls = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const snapshotRef = useRef<ZombieSurvivalSnapshot | null>(snapshot);
  const effectsRef = useRef<EffectsConfig | undefined>(effectsConfig);
  const pendingEffectsRef = useRef<VisualEffectEvent[]>([]);

  snapshotRef.current = snapshot;
  effectsRef.current = effectsConfig;

  useEffect(() => {
    if (lastEffect) {
      pendingEffectsRef.current.push(lastEffect);
    }
  }, [lastEffect]);

  useEffect(() => {
    if (!containerRef.current) return;

    const scene = new ZombieGameScene({
      getSnapshot: () => snapshotRef.current,
      getEffectsConfig: () => effectsRef.current,
      popPendingEffects: () => {
        const list = pendingEffectsRef.current;
        pendingEffectsRef.current = [];
        return list;
      },
    });

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      width: containerRef.current.clientWidth || GAME_WORLD_WIDTH,
      height: containerRef.current.clientHeight || GAME_WORLD_HEIGHT,
      parent: containerRef.current,
      backgroundColor: '#1f2e1b',
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [scene],
    });
    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  const getScene = (): ZombieGameScene | undefined => {
    const s = gameRef.current?.scene.getScene('ZombieGameScene') as ZombieGameScene | undefined;
    return s && s.scene.isActive() ? s : undefined;
  };

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />

      {showZoomControls && (
        <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-slate-900/85 border border-slate-700/80 rounded-xl p-1 shadow-xl backdrop-blur-sm z-30">
          <button
            onClick={() => getScene()?.zoomOut()}
            title="Zoom Out"
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-200 transition"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={() => getScene()?.resetZoom()}
            title="Reset Zoom"
            className="px-2 py-1 rounded-lg hover:bg-slate-800 text-[11px] font-bold text-amber-300 flex items-center gap-1 transition"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Fit
          </button>
          <button
            onClick={() => getScene()?.zoomIn()}
            title="Zoom In"
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-200 transition"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
