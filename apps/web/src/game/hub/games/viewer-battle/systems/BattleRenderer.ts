import Phaser from 'phaser';
import { ViewerBattleSnapshot } from "@vlg/shared";
import { BattleCharacter } from '../entities/BattleCharacter';
import { BossEntity } from '../entities/Boss';
import { ProjectileEntity } from '../entities/Projectile';
import { SafeZoneEntity } from '../entities/SafeZone';
import { MapManager } from '../managers/MapManager';
import { InterpolationSystem } from './InterpolationSystem';

export class BattleRenderer {
  private readonly characters = new Map<string, BattleCharacter>();
  private readonly projectiles = new Map<string, ProjectileEntity>();
  private readonly bossEntity = new BossEntity();
  private readonly safeZoneEntity = new SafeZoneEntity();
  private readonly mapManager = new MapManager();
  private readonly interpolation = new InterpolationSystem();

  public syncSnapshot(scene: Phaser.Scene, snapshot: ViewerBattleSnapshot): void {
    const now = Date.now();
    this.mapManager.buildMap(scene, snapshot.mapId);
    this.safeZoneEntity.draw(scene, snapshot.safeZone);
    this.bossEntity.sync(scene, snapshot.boss);

    // Sync Characters
    const activeIds = new Set<string>();
    for (const p of snapshot.players) {
      activeIds.add(p.userId);
      let ent = this.characters.get(p.userId);
      if (!ent) {
        ent = new BattleCharacter(scene, p);
        this.characters.set(p.userId, ent);
      }
      ent.sync(p, now);
    }
    for (const [id, ent] of this.characters.entries()) {
      if (!activeIds.has(id)) {
        ent.destroy();
        this.characters.delete(id);
      }
    }
    this.interpolation.setTargets(snapshot.players);

    // Sync Projectiles
    const projIds = new Set<string>();
    for (const pr of snapshot.projectiles) {
      projIds.add(pr.id);
      let ent = this.projectiles.get(pr.id);
      if (!ent) {
        ent = new ProjectileEntity(scene, pr);
        this.projectiles.set(pr.id, ent);
      } else {
        ent.sync(pr);
      }
    }
    for (const [id, ent] of this.projectiles.entries()) {
      if (!projIds.has(id)) {
        ent.destroy();
        this.projectiles.delete(id);
      }
    }
  }

  public updateFrame(): void {
    this.interpolation.step(this.characters, 0.28);
  }

  public destroy(): void {
    for (const ent of this.characters.values()) ent.destroy();
    this.characters.clear();
    for (const pr of this.projectiles.values()) pr.destroy();
    this.projectiles.clear();
    this.bossEntity.destroy();
    this.safeZoneEntity.destroy();
    this.mapManager.clear();
  }
}
