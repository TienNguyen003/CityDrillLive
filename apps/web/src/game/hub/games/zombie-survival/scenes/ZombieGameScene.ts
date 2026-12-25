import Phaser from 'phaser';
import {
  EffectsConfig,
  VisualEffectEvent,
  ZombieSurvivalSnapshot,
} from "@vlg/shared";
import {
  GAME_WORLD_HEIGHT,
  GAME_WORLD_WIDTH,
} from "@vlg/shared";
import {
  buildZombieWorld,
  ZombieWorldHandle,
} from '../../../components/games/zombie-survival/ZombieMapBuilder';
import { SurvivorEntity } from '../entities/SurvivorEntity';
import { ZombieEntity } from '../entities/ZombieEntity';
import { AssetManager } from '../managers/AssetManager';
import { EffectManager } from '../managers/EffectManager';

export interface ZombieSceneData {
  getSnapshot: () => ZombieSurvivalSnapshot | null;
  getEffectsConfig: () => EffectsConfig | undefined;
  popPendingEffects: () => VisualEffectEvent[];
}

export class ZombieGameScene extends Phaser.Scene {
  private hpGraphics!: Phaser.GameObjects.Graphics;
  private worldHandle!: ZombieWorldHandle;
  private effectManager = new EffectManager();
  private survivors = new Map<string, SurvivorEntity>();
  private zombies = new Map<string, ZombieEntity>();
  private toxicSprites = new Map<string, Phaser.GameObjects.Sprite>();
  private bridge!: ZombieSceneData;
  private baseZoom = 1;
  private userZoom = 1;
  private panX = 0;
  private panY = 0;
  private readonly focusX = GAME_WORLD_WIDTH / 2;
  private readonly focusY = GAME_WORLD_HEIGHT / 2;

  constructor(bridge: ZombieSceneData) {
    super('ZombieGameScene');
    this.bridge = bridge;
  }

  preload() {
    AssetManager.preload(this);
  }

  create() {
    try {
      AssetManager.initialize(this);
    } catch (err) {
      console.warn('[ZombieGameScene] AssetManager.initialize error:', err);
    }
    this.worldHandle = buildZombieWorld(this);
    this.hpGraphics = this.add.graphics().setDepth(20);
    this.applyCameraFit(this.scale.width, this.scale.height);
    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      this.applyCameraFit(gameSize.width, gameSize.height);
    });

    // Mouse-wheel zoom
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _objs: unknown, _dx: number, dy: number) => {
      if (dy < 0) this.zoomIn();
      else this.zoomOut();
    });

    // Click-and-drag pan
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      const dx = pointer.x - pointer.prevPosition.x;
      const dy = pointer.y - pointer.prevPosition.y;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) this.panBy(dx, dy);
    });
  }

  private applyCameraFit(width: number, height: number): void {
    this.baseZoom = Math.max(
      0.5,
      Math.min(width / GAME_WORLD_WIDTH, height / GAME_WORLD_HEIGHT)
    );
    this.applyCamera();
  }

  private applyCamera(): void {
    const cam = this.cameras.main;
    const zoom = this.baseZoom * this.userZoom;
    cam.setZoom(zoom);

    const halfW = this.scale.width / (2 * zoom);
    const halfH = this.scale.height / (2 * zoom);
    let cx = this.focusX + this.panX;
    let cy = this.focusY + this.panY;
    cx =
      halfW >= GAME_WORLD_WIDTH / 2
        ? GAME_WORLD_WIDTH / 2
        : Phaser.Math.Clamp(cx, halfW, GAME_WORLD_WIDTH - halfW);
    cy =
      halfH >= GAME_WORLD_HEIGHT / 2
        ? GAME_WORLD_HEIGHT / 2
        : Phaser.Math.Clamp(cy, halfH, GAME_WORLD_HEIGHT - halfH);
    this.panX = cx - this.focusX;
    this.panY = cy - this.focusY;
    cam.centerOn(cx, cy);
  }

  public zoomIn(): void {
    this.userZoom = Math.min(4, this.userZoom * 1.25);
    this.applyCamera();
  }

  public zoomOut(): void {
    this.userZoom = Math.max(0.6, this.userZoom / 1.25);
    this.applyCamera();
  }

  public resetZoom(): void {
    this.userZoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.applyCamera();
  }

  public panBy(dx: number, dy: number): void {
    const zoom = this.baseZoom * this.userZoom;
    this.panX -= dx / zoom;
    this.panY -= dy / zoom;
    this.applyCamera();
  }

  override update() {
    if (!this.worldHandle || !this.hpGraphics) return;
    const snap = this.bridge.getSnapshot();
    const g = this.hpGraphics;
    g.clear();
    if (!snap) return;

    this.worldHandle.updateBaseLevel(snap.wave);
    this.worldHandle.updateTurrets(snap.zombies);

    // Toxic zones
    const seenToxic = new Set<string>();
    for (const tz of snap.toxicZones) {
      seenToxic.add(tz.id);
      if (!this.toxicSprites.has(tz.id)) {
        const sp = this.add
          .sprite(tz.x, tz.y, 'fx_poison')
          .setDepth(3)
          .setScale(tz.radius / 32)
          .setAlpha(0.7);
        sp.play({ key: 'fx_poison_play', repeat: -1 });
        this.toxicSprites.set(tz.id, sp);
      }
    }
    for (const [tid, sp] of this.toxicSprites) {
      if (!seenToxic.has(tid)) {
        sp.destroy();
        this.toxicSprites.delete(tid);
      }
    }

    // Zombies
    const seenZombies = new Set<string>();
    for (const z of snap.zombies) {
      seenZombies.add(z.id);
      let ent = this.zombies.get(z.id);
      if (!ent) {
        ent = new ZombieEntity(this, z);
        this.zombies.set(z.id, ent);
      } else {
        ent.sync(z);
      }

      const bw = z.type === 'boss' ? 68 : 34;
      const ratio = Math.max(0, z.hp / z.maxHp);
      g.fillStyle(0x000000, 0.75);
      g.fillRect(ent.sprite.x - bw / 2, ent.sprite.y - 34, bw, 5);
      g.fillStyle(0xef4444, 1);
      g.fillRect(ent.sprite.x - bw / 2, ent.sprite.y - 34, bw * ratio, 5);
    }
    for (const [zid, ent] of this.zombies) {
      if (!seenZombies.has(zid)) {
        ent.destroy();
        this.zombies.delete(zid);
      }
    }

    // Survivors
    const seenPlayers = new Set<string>();
    for (const p of snap.players) {
      seenPlayers.add(p.userId);
      let ent = this.survivors.get(p.userId);
      if (!ent) {
        ent = new SurvivorEntity(this, p);
        this.survivors.set(p.userId, ent);
      } else {
        ent.sync(p, snap.zombies);
      }

      if (p.alive) {
        const ratio = Math.max(0, p.hp / p.maxHp);
        g.fillStyle(0x000000, 0.75);
        g.fillRect(ent.sprite.x - 16, ent.sprite.y - 28, 32, 4);
        g.fillStyle(0x22c55e, 1);
        g.fillRect(ent.sprite.x - 16, ent.sprite.y - 28, 32 * ratio, 4);
      }
    }
    for (const [uid, ent] of this.survivors) {
      if (!seenPlayers.has(uid)) {
        ent.destroy();
        this.survivors.delete(uid);
      }
    }

    // Visual Effects
    const fxConfig = this.bridge.getEffectsConfig();
    for (const fx of this.bridge.popPendingEffects()) {
      this.effectManager.play(this, fx, fxConfig);
    }
  }
}
