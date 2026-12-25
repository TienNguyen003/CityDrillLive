import Phaser from 'phaser';
import { ViewerBattleSnapshot, VisualEffectEvent } from "@vlg/shared";
import { BATTLE_WORLD_HEIGHT, BATTLE_WORLD_WIDTH } from '../config/battleConfig';
import { BattleRenderer } from '../systems/BattleRenderer';
import { CameraSystem } from '../systems/CameraSystem';
import { EffectSystem } from '../systems/EffectSystem';

export class BattleScene extends Phaser.Scene {
  private readonly battleRenderer = new BattleRenderer();
  private readonly cameraSystem = new CameraSystem();
  private readonly effectSystem = new EffectSystem();
  private pendingSnapshot: ViewerBattleSnapshot | null = null;
  private latestSnapshot: ViewerBattleSnapshot | null = null;
  private layoutMode: 'desktop' | 'portrait' = 'portrait';

  constructor() {
    super({ key: 'BattleScene' });
  }

  public create(): void {
    const bridge = this.game.registry.get('battleBridge') as
      | {
          getSnapshot: () => ViewerBattleSnapshot | null;
          getLastEffect: () => VisualEffectEvent | null;
          getLayoutMode?: () => 'desktop' | 'portrait';
        }
      | undefined;

    this.layoutMode = bridge?.getLayoutMode?.() ?? 'portrait';
    this.cameraSystem.configure(this, this.layoutMode);

    this.scale.on('resize', () => {
      this.cameraSystem.applyLayoutZoom(this, this.layoutMode);
    });

    // Mouse-wheel zoom
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _go: unknown, _dx: number, dy: number) => {
      const factor = dy < 0 ? 1.14 : 0.88;
      this.cameraSystem.adjustZoom(this, factor, this.layoutMode);
    });

    // Click-and-drag pan
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      const dx = pointer.x - pointer.prevPosition.x;
      const dy = pointer.y - pointer.prevPosition.y;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        this.cameraSystem.panBy(this, dx, dy, this.layoutMode);
      }
    });

    const initial = bridge?.getSnapshot();
    if (initial) {
      this.pendingSnapshot = initial;
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.battleRenderer.destroy();
    });
  }

  public setLayoutMode(mode: 'desktop' | 'portrait'): void {
    this.layoutMode = mode;
    if (!this.scene.isActive('BattleScene')) return;
    if (mode === 'desktop') {
      this.scale.scaleMode = Phaser.Scale.RESIZE;
      this.scale.resize(this.scale.parentSize.width, this.scale.parentSize.height);
    } else {
      this.scale.scaleMode = Phaser.Scale.FIT;
      this.scale.setGameSize(BATTLE_WORLD_WIDTH, BATTLE_WORLD_HEIGHT);
    }
    this.cameraSystem.applyLayoutZoom(this, mode);
  }

  public zoomIn(): void {
    this.cameraSystem.adjustZoom(this, 1.25, this.layoutMode);
  }

  public zoomOut(): void {
    this.cameraSystem.adjustZoom(this, 0.8, this.layoutMode);
  }

  public resetZoom(): void {
    this.cameraSystem.resetZoom(this, this.layoutMode);
  }

  public applySnapshot(snapshot: ViewerBattleSnapshot): void {
    this.latestSnapshot = snapshot;
    this.pendingSnapshot = snapshot;
    if (this.scene.isActive('BattleScene')) {
      this.battleRenderer.syncSnapshot(this, snapshot);
      if (snapshot.status === 'ended' && !this.scene.isActive('VictoryScene')) {
        this.scene.launch('VictoryScene', { snapshot });
      } else if (snapshot.status !== 'ended' && this.scene.isActive('VictoryScene')) {
        this.scene.stop('VictoryScene');
      }
    }
  }

  public applyEffect(fx: VisualEffectEvent): void {
    if (!this.scene.isActive('BattleScene')) return;
    this.effectSystem.handleEffect(this, fx);
    if (fx.type === 'meteor' || fx.type === 'boss_spawn') {
      this.cameraSystem.shake(this, 0.005, 140);
    }
  }

  public override update(): void {
    if (this.pendingSnapshot) {
      this.battleRenderer.syncSnapshot(this, this.pendingSnapshot);
      this.pendingSnapshot = null;
    }
    this.battleRenderer.updateFrame();
    this.cameraSystem.updateAutoCamera(this, this.latestSnapshot, this.layoutMode);
  }
}
