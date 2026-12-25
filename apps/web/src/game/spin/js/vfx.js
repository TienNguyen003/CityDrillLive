/* Particle bursts and shockwave rings for hits, knockouts and victory. */
import * as THREE from 'three';

const MAX_BURSTS = 40;

export class VFX {
  constructor(scene) {
    this.scene = scene;
    this.bursts = [];
    this.rings = [];
  }

  spawnHit(position, color = '#ffffff', strength = 1) {
    if (this.bursts.length >= MAX_BURSTS) return;
    const count = Math.min(46, Math.round(12 + strength * 16));
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = position[0];
      positions[i * 3 + 1] = position[1];
      positions[i * 3 + 2] = position[2];
      const dir = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() * 0.9,
        Math.random() - 0.5,
      ).normalize();
      velocities.push(dir.multiplyScalar((1.2 + Math.random() * 3.2) * strength));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size: 0.085,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.bursts.push({ points, velocities, life: 0, maxLife: 0.65 + Math.random() * 0.25 });
  }

  spawnRing(position, color = '#2de2ff', maxScale = 2.4) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.31, 48),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(position[0], Math.max(0.08, position[1] - 0.12), position[2]);
    this.scene.add(ring);
    this.rings.push({ ring, life: 0, maxLife: 0.55, maxScale });
  }

  spawnExplosion(position, color = '#ff2e88') {
    this.spawnRing(position, color, 4.5);
    this.spawnRing(position, '#ffffff', 3);
    this.spawnHit(position, color, 3);
    this.spawnHit(position, '#ffffff', 2);
  }

  spawnConfetti(position, colors = ['#ffd166', '#2de2ff', '#ff2e88', '#34d399']) {
    for (const color of colors) this.spawnHit(position, color, 1.6);
  }

  update(dt) {
    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const burst = this.bursts[i];
      burst.life += dt;
      const attr = burst.points.geometry.attributes.position;
      const arr = attr.array;
      for (let j = 0; j < burst.velocities.length; j += 1) {
        const v = burst.velocities[j];
        arr[j * 3] += v.x * dt;
        arr[j * 3 + 1] += (v.y - 3.2 * burst.life) * dt;
        arr[j * 3 + 2] += v.z * dt;
      }
      attr.needsUpdate = true;
      burst.points.material.opacity = Math.max(0, 1 - burst.life / burst.maxLife);
      if (burst.life >= burst.maxLife) {
        this.scene.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        this.bursts.splice(i, 1);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i];
      r.life += dt;
      const t = r.life / r.maxLife;
      r.ring.scale.setScalar(1 + t * r.maxScale);
      r.ring.material.opacity = Math.max(0, 0.9 * (1 - t));
      if (r.life >= r.maxLife) {
        this.scene.remove(r.ring);
        r.ring.geometry.dispose();
        r.ring.material.dispose();
        this.rings.splice(i, 1);
      }
    }
  }
}
