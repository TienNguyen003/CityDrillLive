import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  EffectsConfig,
  ViewerBattleSnapshot,
  VisualEffectEvent,
} from "@vlg/shared";
import { BattleScene, createViewerBattleGame, UIScene } from '../../../games/viewer-battle';
import { ArenaTheme } from './ArenaMapBuilder';

interface Props {
  snapshot: ViewerBattleSnapshot | null;
  lastEffect: VisualEffectEvent | null;
  effectsConfig?: EffectsConfig;
  arenaTheme?: ArenaTheme;
  layoutMode?: 'desktop' | 'portrait';
  showZoomControls?: boolean;
}

export const ViewerBattleCanvas: React.FC<Props> = ({
  snapshot,
  lastEffect,
  effectsConfig,
  layoutMode = 'portrait',
  showZoomControls = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const snapshotRef = useRef<ViewerBattleSnapshot | null>(snapshot);
  const lastEffectRef = useRef<VisualEffectEvent | null>(lastEffect);
  const effectsRef = useRef<EffectsConfig | undefined>(effectsConfig);
  const layoutModeRef = useRef<'desktop' | 'portrait'>(layoutMode);

  snapshotRef.current = snapshot;
  lastEffectRef.current = lastEffect;
  effectsRef.current = effectsConfig;
  layoutModeRef.current = layoutMode;

  useEffect(() => {
    if (!containerRef.current) return;
    const game = createViewerBattleGame(containerRef.current, layoutModeRef.current);
    game.registry.set('battleBridge', {
      getSnapshot: () => snapshotRef.current,
      getLastEffect: () => lastEffectRef.current,
      getLayoutMode: () => layoutModeRef.current,
    });
    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    const battleScene = game.scene.getScene('BattleScene') as BattleScene | undefined;
    if (battleScene && battleScene.scene.isActive()) {
      battleScene.setLayoutMode(layoutMode);
    }
  }, [layoutMode]);

  useEffect(() => {
    const game = gameRef.current;
    if (!game || !snapshot) return;
    const battleScene = game.scene.getScene('BattleScene') as BattleScene | undefined;
    if (battleScene && battleScene.scene.isActive()) {
      battleScene.applySnapshot(snapshot);
    }
    const uiScene = game.scene.getScene('UIScene') as UIScene | undefined;
    if (uiScene && uiScene.scene.isActive()) {
      uiScene.syncHud(snapshot);
    }
  }, [snapshot]);

  useEffect(() => {
    const game = gameRef.current;
    if (!game || !lastEffect) return;
    if (effectsRef.current && !effectsRef.current.skills && !effectsRef.current.explosions) return;
    const battleScene = game.scene.getScene('BattleScene') as BattleScene | undefined;
    if (battleScene && battleScene.scene.isActive()) {
      battleScene.applyEffect(lastEffect);
    }
  }, [lastEffect]);

  const getScene = (): BattleScene | undefined => {
    const s = gameRef.current?.scene.getScene('BattleScene') as BattleScene | undefined;
    return s && s.scene.isActive() ? s : undefined;
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-slate-950 overflow-hidden">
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
