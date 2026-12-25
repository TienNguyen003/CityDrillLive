import Phaser from 'phaser';
import { GamePlayerState, ViewerBattleSnapshot } from "@vlg/shared";
import { BATTLE_WORLD_HEIGHT, BATTLE_WORLD_WIDTH } from '../config/battleConfig';

interface PlayerCluster {
  players: GamePlayerState[];
  x: number;
  y: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  activity: number;
}

interface CameraFocus {
  x: number;
  y: number;
  zoom: number;
}

export class CameraSystem {
  private userZoomMultiplier = 1;
  private baseZoom = 1;
  private panOffsetX = 0;
  private panOffsetY = 0;
  private manualOverride = false;
  private extraCameras: Phaser.Cameras.Scene2D.Camera[] = [];
  private focusX = BATTLE_WORLD_WIDTH / 2;
  private focusY = BATTLE_WORLD_HEIGHT / 2;
  private currentAutoZoom = 0;
  private focusReady = false;
  private camFocus: CameraFocus[] = [];

  public configure(scene: Phaser.Scene, layoutMode: 'desktop' | 'portrait' = 'portrait'): void {
    this.applyLayoutZoom(scene, layoutMode);
  }

  public getBaseZoom(scene: Phaser.Scene, layoutMode: 'desktop' | 'portrait'): number {
    const cam = scene.cameras.main;
    const sw = scene.scale.width || cam.width;
    const sh = scene.scale.height || cam.height;
    if (layoutMode === 'desktop') {
      return Math.max(0.15, Math.min(sw / BATTLE_WORLD_WIDTH, sh / BATTLE_WORLD_HEIGHT));
    }
    return 1;
  }

  private clearExtraCameras(scene: Phaser.Scene): void {
    for (const c of this.extraCameras) {
      scene.cameras.remove(c, true);
    }
    this.extraCameras = [];
    const sw = scene.scale.width;
    const sh = scene.scale.height;
    scene.cameras.main.setViewport(0, 0, sw, sh);
  }

  public applyLayoutZoom(scene: Phaser.Scene, layoutMode: 'desktop' | 'portrait'): void {
    const cam = scene.cameras.main;
    cam.removeBounds();
    this.baseZoom = this.getBaseZoom(scene, layoutMode);
    if (!this.manualOverride && this.extraCameras.length === 0) {
      cam.setViewport(0, 0, scene.scale.width, scene.scale.height);
    }
    const targetZoom = Phaser.Math.Clamp(this.baseZoom * this.userZoomMultiplier, this.baseZoom * 0.85, 3.2);
    cam.setZoom(targetZoom);

    if (this.userZoomMultiplier <= 1.02) {
      this.panOffsetX = 0;
      this.panOffsetY = 0;
    } else {
      const maxPan = BATTLE_WORLD_WIDTH * 0.45;
      this.panOffsetX = Phaser.Math.Clamp(this.panOffsetX, -maxPan, maxPan);
      this.panOffsetY = Phaser.Math.Clamp(this.panOffsetY, -maxPan, maxPan);
    }

    cam.centerOn(BATTLE_WORLD_WIDTH / 2 + this.panOffsetX, BATTLE_WORLD_HEIGHT / 2 + this.panOffsetY);
  }

  public adjustZoom(scene: Phaser.Scene, deltaFactor: number, layoutMode: 'desktop' | 'portrait'): number {
    this.manualOverride = true;
    this.clearExtraCameras(scene);
    this.userZoomMultiplier = Phaser.Math.Clamp(this.userZoomMultiplier * deltaFactor, 0.9, 5.0);
    this.applyLayoutZoom(scene, layoutMode);
    return this.userZoomMultiplier;
  }

  public resetZoom(scene: Phaser.Scene, layoutMode: 'desktop' | 'portrait'): number {
    this.manualOverride = false;
    this.userZoomMultiplier = 1;
    this.panOffsetX = 0;
    this.panOffsetY = 0;
    this.focusReady = false;
    this.camFocus = [];
    this.clearExtraCameras(scene);
    this.applyLayoutZoom(scene, layoutMode);
    return 1;
  }

  public panBy(scene: Phaser.Scene, screenDx: number, screenDy: number, layoutMode: 'desktop' | 'portrait'): void {
    this.manualOverride = true;
    this.clearExtraCameras(scene);
    const cam = scene.cameras.main;
    this.panOffsetX -= screenDx / Math.max(0.1, cam.zoom);
    this.panOffsetY -= screenDy / Math.max(0.1, cam.zoom);
    this.applyLayoutZoom(scene, layoutMode);
  }

  /**
   * Auto-focus camera on the active combat.
   * When 3..8 players remain, the screen splits into 2..4 mini-cameras
   * (4 -> 2 cams, 6 -> 3 cams, 8 -> 4 cams), one per duel/cluster,
   * so every fight is visible at the same time.
   */
  public updateAutoCamera(
    scene: Phaser.Scene,
    snapshot: ViewerBattleSnapshot | null,
    layoutMode: 'desktop' | 'portrait'
  ): void {
    if (this.manualOverride || !snapshot) return;

    const alive = snapshot.players.filter((p) => p.alive);
    const sw = scene.scale.width;
    const sh = scene.scale.height;
    this.baseZoom = this.getBaseZoom(scene, layoutMode);

    // Idle / finished / nobody alive: show the whole arena.
    if (snapshot.status !== 'running' || alive.length === 0) {
      if (this.extraCameras.length > 0) this.clearExtraCameras(scene);
      this.camFocus = [];
      this.focusReady = false;
      const cam = scene.cameras.main;
      cam.setViewport(0, 0, sw, sh);
      cam.setZoom(this.baseZoom);
      cam.centerOn(BATTLE_WORLD_WIDTH / 2, BATTLE_WORLD_HEIGHT / 2);
      return;
    }

    // Split-screen multi-cam when 3..8 players remain (4->2, 6->3, 8->4).
    const splitCount =
      alive.length >= 3 && alive.length <= 8 ? Math.min(4, Math.ceil(alive.length / 2)) : 1;

    if (splitCount > 1) {
      if (this.camFocus.length !== splitCount) this.camFocus = [];
      const clusters = this.assignClustersToCams(this.clusterPlayers(alive, splitCount));
      this.ensureCameraCount(scene, splitCount, sw, sh, layoutMode);
      const allCams = [scene.cameras.main, ...this.extraCameras];

      allCams.forEach((cam, idx) => {
        const cluster = clusters[idx % clusters.length]!;
        const targetZoom = this.fitZoom(cluster, cam.width, cam.height, 2.8);
        let focus = this.camFocus[idx];
        if (!focus) {
          focus = { x: cluster.x, y: cluster.y, zoom: targetZoom };
          this.camFocus[idx] = focus;
        } else {
          focus.x += (cluster.x - focus.x) * 0.1;
          focus.y += (cluster.y - focus.y) * 0.1;
          focus.zoom += (targetZoom - focus.zoom) * 0.07;
        }
        cam.setZoom(focus.zoom);
        cam.centerOn(focus.x, focus.y);
      });
      return;
    }

    // Single camera: stable overview while many players are alive,
    // tight framing once only a couple remain.
    if (this.extraCameras.length > 0) this.clearExtraCameras(scene);
    this.camFocus = [];

    const cam = scene.cameras.main;
    cam.setViewport(0, 0, sw, sh);

    const cluster = this.makeCluster(alive);
    const targetX = (cluster.minX + cluster.maxX) / 2;
    const targetY = (cluster.minY + cluster.maxY) / 2;
    const maxZoom = alive.length <= 2 ? 2.6 : this.baseZoom * 1.35;
    const targetZoom = this.fitZoom(cluster, cam.width, cam.height, maxZoom);

    if (!this.focusReady) {
      this.focusX = targetX;
      this.focusY = targetY;
      this.currentAutoZoom = targetZoom;
      this.focusReady = true;
    } else {
      const dist = Math.hypot(targetX - this.focusX, targetY - this.focusY);
      if (dist > 900) {
        // Snap when the action jumps far away (e.g. after split-screen ends).
        this.focusX = targetX;
        this.focusY = targetY;
        this.currentAutoZoom = targetZoom;
      } else if (dist > 10) {
        this.focusX += (targetX - this.focusX) * 0.06;
        this.focusY += (targetY - this.focusY) * 0.06;
      }
      if (Math.abs(targetZoom - this.currentAutoZoom) > 0.01) {
        this.currentAutoZoom += (targetZoom - this.currentAutoZoom) * 0.06;
      }
    }

    cam.setZoom(Phaser.Math.Clamp(this.currentAutoZoom, this.baseZoom, 2.6));
    cam.centerOn(this.focusX, this.focusY);
  }

  private ensureCameraCount(
    scene: Phaser.Scene,
    count: number,
    sw: number,
    sh: number,
    layoutMode: 'desktop' | 'portrait'
  ): void {
    const neededExtra = count - 1;
    while (this.extraCameras.length > neededExtra) {
      const rem = this.extraCameras.pop();
      if (rem) scene.cameras.remove(rem, true);
    }
    while (this.extraCameras.length < neededExtra) {
      const cam = scene.cameras.add(0, 0, 100, 100);
      cam.removeBounds();
      this.extraCameras.push(cam);
    }

    const gap = 4;
    const allCams = [scene.cameras.main, ...this.extraCameras];
    const c0 = allCams[0]!;
    const c1 = allCams[1]!;
    const c2 = allCams[2]!;
    const c3 = allCams[3]!;
    if (count === 2) {
      if (layoutMode === 'desktop') {
        const w = Math.floor((sw - gap) / 2);
        c0.setViewport(0, 0, w, sh);
        c1.setViewport(w + gap, 0, w, sh);
      } else {
        const h = Math.floor((sh - gap) / 2);
        c0.setViewport(0, 0, sw, h);
        c1.setViewport(0, h + gap, sw, h);
      }
    } else if (count === 3) {
      const w = Math.floor((sw - gap) / 2);
      const h = Math.floor((sh - gap) / 2);
      c0.setViewport(0, 0, w, h);
      c1.setViewport(w + gap, 0, w, h);
      c2.setViewport(0, h + gap, sw, h);
    } else {
      const w = Math.floor((sw - gap) / 2);
      const h = Math.floor((sh - gap) / 2);
      c0.setViewport(0, 0, w, h);
      c1.setViewport(w + gap, 0, w, h);
      c2.setViewport(0, h + gap, w, h);
      c3.setViewport(w + gap, h + gap, w, h);
    }
  }

  /** Agglomerative clustering: merge the closest groups until only `targetCount` remain. */
  private clusterPlayers(players: GamePlayerState[], targetCount: number): PlayerCluster[] {
    let clusters = players.map((p) => this.makeCluster([p]));
    const count = Math.max(1, Math.min(targetCount, clusters.length));

    while (clusters.length > count) {
      let bestI = 0;
      let bestJ = 1;
      let bestDist = Infinity;
      for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
          const ca = clusters[i]!;
          const cb = clusters[j]!;
          const d = Math.hypot(ca.x - cb.x, ca.y - cb.y);
          if (d < bestDist) {
            bestDist = d;
            bestI = i;
            bestJ = j;
          }
        }
      }
      const merged = this.makeCluster([...clusters[bestI]!.players, ...clusters[bestJ]!.players]);
      clusters = clusters.filter((_, idx) => idx !== bestI && idx !== bestJ);
      clusters.push(merged);
    }
    return clusters;
  }

  private makeCluster(players: GamePlayerState[]): PlayerCluster {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let sumX = 0;
    let sumY = 0;
    let activity = 0;

    for (const p of players) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
      sumX += p.x;
      sumY += p.y;
      if (p.aiState === 'ATTACK' || p.aiState === 'USE_SKILL' || p.aiState === 'CHASE_TARGET') {
        activity += 1;
      } else if (p.aiState === 'DODGE' || p.aiState === 'RETREAT') {
        activity += 0.4;
      }
    }

    const n = Math.max(1, players.length);
    return { players, x: sumX / n, y: sumY / n, minX, maxX, minY, maxY, activity };
  }

  /** Keep camera <-> cluster assignment stable between frames so cams don't swap views. */
  private assignClustersToCams(clusters: PlayerCluster[]): PlayerCluster[] {
    if (clusters.length <= 1 || this.camFocus.length !== clusters.length) return clusters;

    const remaining = [...clusters];
    const ordered: PlayerCluster[] = [];
    for (let i = 0; i < clusters.length; i++) {
      const prev = this.camFocus[i]!;
      let bestIdx = 0;
      let bestDist = Infinity;
      remaining.forEach((c, idx) => {
        const d = Math.hypot(c.x - prev.x, c.y - prev.y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      ordered.push(remaining[bestIdx]!);
      remaining.splice(bestIdx, 1);
    }
    return ordered;
  }

  /** Zoom needed so the cluster (with padding) fills the given viewport. */
  private fitZoom(cluster: PlayerCluster, vw: number, vh: number, maxZoom: number): number {
    const padX = 300;
    const padY = 260;
    const w = Math.max(480, cluster.maxX - cluster.minX + padX);
    const h = Math.max(420, cluster.maxY - cluster.minY + padY);
    const z = Math.min(vw / w, vh / h);
    return Phaser.Math.Clamp(z, this.baseZoom, maxZoom);
  }

  public shake(scene: Phaser.Scene, intensity = 0.004, duration = 120): void {
    scene.cameras.main.shake(duration, intensity);
  }
}
