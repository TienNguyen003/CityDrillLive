/* Procedural 3D spinner models -- one genuinely different build per shape. */
import * as THREE from 'three';

let glowTexture = null;
const nameTextures = new Map();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* Name tag above a top, drawn once per unique name and cached. */
function getNameTexture(name) {
  const key = String(name || '').trim() || '?';
  const cached = nameTextures.get(key);
  if (cached) return cached;

  const fontSize = 42;
  const padX = 26;
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `700 ${fontSize}px system-ui, sans-serif`;
  const textWidth = Math.ceil(measure.measureText(key).width);
  const width = Math.min(640, textWidth + padX * 2);
  const height = 76;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(8, 12, 22, 0.62)';
  roundRect(ctx, 3, 12, width - 6, height - 24, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, 3, 12, width - 6, height - 24, 24);
  ctx.stroke();

  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(key, width / 2, height / 2 + 1, width - padX * 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  nameTextures.set(key, texture);
  return texture;
}

function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

function material(color, { metalness = 0.85, roughness = 0.3, emissive = null, emissiveIntensity = 0.6 } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive: emissive || '#000000',
    emissiveIntensity: emissive ? emissiveIntensity : 0,
  });
}

function glowMaterial(color, opacity = 0.9) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function bladeRing(spinner, count, radius, bodyMat, edgeMat, { length = 0.42, width = 0.09, y = 0, tilt = 0 } = {}) {
  for (let i = 0; i < count; i += 1) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / count) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(width, length, 4), bodyMat);
    blade.rotation.z = -Math.PI / 2;
    blade.rotation.x = tilt;
    blade.position.set(radius + length * 0.42, y, 0);
    pivot.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, length * 0.62, width * 0.42), edgeMat);
    edge.position.set(radius + length * 0.42, y, width * 0.6);
    pivot.add(edge);
    spinner.add(pivot);
  }
}

const shapes = {
  /* Attack -- four curved fangs around a hex hub */
  fang({ spinner, height, radius, primaryMat, darkMat, accentMat, bladeCount }) {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.36, radius * 0.5, height * 0.52, 6), primaryMat);
    spinner.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, 0.028, 8, 40), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -height * 0.08;
    spinner.add(ring);
    bladeRing(spinner, bladeCount, radius * 0.55, primaryMat, accentMat, { length: radius * 1.05, width: radius * 0.22 });
    const hub = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.3, height * 0.5, 8), darkMat);
    hub.position.y = height * 0.42;
    spinner.add(hub);
  },

  /* Attack -- radiating poison spikes */
  spike({ spinner, height, radius, primaryMat, darkMat, accentMat, bladeCount }) {
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.42, 0), primaryMat);
    spinner.add(core);
    for (let i = 0; i < bladeCount; i += 1) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / bladeCount) * Math.PI * 2;
      pivot.rotation.z = -0.28;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.13, radius * 0.85, 5), accentMat);
      spike.rotation.z = -Math.PI / 2;
      spike.position.x = radius * 0.62;
      pivot.add(spike);
      spinner.add(pivot);
    }
    const belt = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.5, 0.02, 6, 32), darkMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = -height * 0.2;
    spinner.add(belt);
  },

  /* Defense -- wide heavy skirt with bolts */
  bulwark({ spinner, height, radius, primaryMat, darkMat, accentMat }) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.88, height * 0.5, 24), primaryMat);
    spinner.add(skirt);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.86, height * 0.3, 8), darkMat);
    base.position.y = -height * 0.32;
    spinner.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.97, 0.035, 10, 48), accentMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = height * 0.2;
    spinner.add(rim);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, height * 0.16, 8), accentMat);
      bolt.position.set(Math.cos(a) * radius * 0.82, height * 0.12, Math.sin(a) * radius * 0.82);
      spinner.add(bolt);
    }
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      darkMat,
    );
    dome.position.y = height * 0.25;
    spinner.add(dome);
  },

  /* Defense -- stacked ice plates and icicles */
  glacier({ spinner, height, radius, primaryMat, accentMat }) {
    for (let i = 0; i < 3; i += 1) {
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * (1 - i * 0.2), radius * (0.92 - i * 0.16), height * 0.18, 6),
        i === 1 ? accentMat : primaryMat,
      );
      plate.position.y = -height * 0.24 + i * height * 0.2;
      plate.rotation.y = (i * Math.PI) / 6;
      spinner.add(plate);
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.36, 0), primaryMat);
    crystal.position.y = height * 0.34;
    crystal.scale.y = 1.6;
    spinner.add(crystal);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.08, height * 0.5, 4), accentMat);
      icicle.position.set(Math.cos(a) * radius * 0.62, -height * 0.18, Math.sin(a) * radius * 0.62);
      icicle.rotation.x = Math.PI;
      spinner.add(icicle);
    }
  },

  /* Stamina -- tall stem with stacked discs */
  gyro({ spinner, height, radius, primaryMat, darkMat, accentMat }) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.12, radius * 0.16, height * 1.05, 10), darkMat);
    spinner.add(stem);
    for (let i = 0; i < 4; i += 1) {
      const r = radius * (0.62 - i * 0.12);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.94, height * 0.1, 20), i % 2 ? accentMat : primaryMat);
      disc.position.y = -height * 0.3 + i * height * 0.22;
      spinner.add(disc);
    }
    const cage = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, 0.018, 8, 48), accentMat);
    cage.rotation.x = Math.PI / 2;
    cage.position.y = height * 0.12;
    spinner.add(cage);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.16, 12, 12), accentMat);
    cap.position.y = height * 0.55;
    spinner.add(cap);
  },

  /* Stamina -- aerodynamic cone with swept fins */
  runner({ spinner, height, radius, primaryMat, darkMat, accentMat, bladeCount }) {
    const body = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.78, height * 0.95, 8), primaryMat);
    body.position.y = -height * 0.08;
    spinner.add(body);
    for (let i = 0; i < bladeCount; i += 1) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / bladeCount) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.7, height * 0.08, radius * 0.22), accentMat);
      fin.position.x = radius * 0.55;
      fin.rotation.z = -0.35;
      fin.rotation.y = 0.4;
      pivot.add(fin);
      spinner.add(pivot);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.22, height * 0.3, 8), darkMat);
    nose.position.y = height * 0.5;
    spinner.add(nose);
  },

  /* Balance -- twin counter-tilted rings */
  equinox({ spinner, height, radius, primaryMat, darkMat, accentMat }) {
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.82, 0.04, 12, 64), primaryMat);
    ring1.rotation.x = Math.PI / 2 - 0.32;
    spinner.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.82, 0.04, 12, 64), accentMat);
    ring2.rotation.x = Math.PI / 2 + 0.32;
    ring2.rotation.y = Math.PI / 2;
    spinner.add(ring2);
    const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.32, 20, 16), primaryMat);
    spinner.add(core);
    const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, height, 10), darkMat);
    spinner.add(axis);
  },

  /* Balance -- orbital rings with beads */
  harmony({ spinner, height, radius, primaryMat, darkMat, accentMat }) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.28, 20, 16), primaryMat);
    spinner.add(orb);
    const rings = [[Math.PI / 2, 0], [Math.PI / 2, Math.PI / 3], [0.55, Math.PI / 1.5]];
    rings.forEach(([rx, rz], i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius * (0.7 + i * 0.11), 0.022, 8, 56),
        i === 1 ? accentMat : darkMat,
      );
      ring.rotation.x = rx;
      ring.rotation.z = rz;
      spinner.add(ring);
    });
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), accentMat);
      bead.position.set(Math.cos(a) * radius * 0.7, height * 0.15, Math.sin(a) * radius * 0.7);
      spinner.add(bead);
    }
  },

  /* Legendary -- golden crown with gem */
  sovereign({ spinner, height, radius, primaryMat, darkMat, accentMat }) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.82, height * 0.4, 12), primaryMat);
    spinner.add(skirt);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.86, 0.03, 10, 48), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = height * 0.16;
    spinner.add(ring);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, height * 0.08, 24), darkMat);
    disc.position.y = height * 0.24;
    spinner.add(disc);
    for (let i = 0; i < 8; i += 1) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 8) * Math.PI * 2;
      const crownSpike = new THREE.Mesh(new THREE.ConeGeometry(0.045, height * 0.5, 4), accentMat);
      crownSpike.position.set(radius * 0.5, height * 0.5, 0);
      crownSpike.rotation.z = -0.25;
      pivot.add(crownSpike);
      spinner.add(pivot);
    }
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(radius * 0.18, 0),
      material('#ff3355', { emissive: '#ff3355', emissiveIntensity: 1.2, metalness: 0.5, roughness: 0.15 }),
    );
    gem.position.y = height * 0.2;
    spinner.add(gem);
  },

  /* Special -- void crystal with orbiting shards */
  prism({ spinner, height, radius, primaryMat, accentMat, glowMat, glow }) {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.5, 0), primaryMat);
    core.scale.y = 1.35;
    spinner.add(core);
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.24, 0), glowMat);
    spinner.add(inner);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.OctahedronGeometry(radius * 0.52, 0)),
      new THREE.LineBasicMaterial({ color: glow, transparent: true, opacity: 0.9 }),
    );
    spinner.add(edges);
    for (let i = 0; i < 5; i += 1) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 5) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(radius * 0.16, 0), accentMat);
      shard.position.set(radius * 0.75, Math.sin(i * 1.7) * height * 0.3, 0);
      shard.rotation.set(i, i * 2, i * 3);
      pivot.add(shard);
      spinner.add(pivot);
    }
  },
};

export function buildTop(design = {}) {
  const primary = design.primary || '#8899aa';
  const secondary = design.secondary || '#141821';
  const accent = design.accent || '#ffffff';
  const glow = design.glow || accent;
  const metalness = design.metalness ?? 0.85;
  const roughness = design.roughness ?? 0.28;
  const height = design.scale?.height ?? 0.34;
  const radius = design.scale?.radius ?? 0.42;
  const bladeCount = Math.max(2, design.blade_count ?? 4);

  const group = new THREE.Group();
  const bank = new THREE.Group();
  const spinner = new THREE.Group();
  group.add(bank);
  bank.add(spinner);

  const primaryMat = material(primary, { metalness, roughness, emissive: primary, emissiveIntensity: 0.08 });
  const darkMat = material(secondary, { metalness: Math.min(1, metalness + 0.1), roughness: roughness + 0.08 });
  const accentMat = material(accent, { metalness: 0.7, roughness: 0.18, emissive: accent, emissiveIntensity: 0.7 });
  const glowMat = glowMaterial(glow, 0.85);

  const ctx = { spinner, design, height, radius, primaryMat, darkMat, accentMat, glowMat, glow, bladeCount };
  (shapes[design.shape] || shapes.equinox)(ctx);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.22, height * 0.4, 12), accentMat);
  tip.rotation.x = Math.PI;
  tip.position.y = -height / 2 - height * 0.1;
  spinner.add(tip);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.2, height * 0.1, 16), accentMat);
  cap.position.y = height / 2;
  spinner.add(cap);

  const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color: glow, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glowSprite.scale.setScalar(radius * 3.2);
  group.add(glowSprite);

  const aura = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.16, 0.018, 8, 48), glowMaterial('#ffffff', 0.9));
  aura.rotation.x = Math.PI / 2;
  aura.visible = false;
  group.add(aura);

  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(radius + 0.22, 24, 16),
    new THREE.MeshBasicMaterial({
      color: '#a78bfa', transparent: true, opacity: 0.13,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  shield.visible = false;
  group.add(shield);

  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = false;
    }
  });

  return { group, bank, spinner, aura, shield, glowSprite, height, radius };
}

export class TopView {
  constructor(design) {
    const built = buildTop(design);
    this.group = built.group;
    this.bank = built.bank;
    this.spinner = built.spinner;
    this.aura = built.aura;
    this.shield = built.shield;
    this.glowSprite = built.glowSprite;
    this.radius = built.radius;
    this.height = built.height;
    this.color = design.glow || '#7dd3fc';
    this.targetP = new THREE.Vector3(0, 0.6, 0);
    this.targetQ = new THREE.Quaternion();
    this.spinRatio = 1;
    this.seed = Math.random() * 10;
    this.prevPos = new THREE.Vector3(0, 0.6, 0);
    this.velocity = new THREE.Vector3();
    this.speed = 0;
    this._bankQ = new THREE.Quaternion();
    this._identityQ = new THREE.Quaternion();
    this._axis = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._invQ = new THREE.Quaternion();

    this.name = '';
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({
      map: getNameTexture('?'),
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }));
    this.label.renderOrder = 20;
    this.label.scale.set(0.6, 0.2, 1);
    this.group.add(this.label);

    this.group.position.copy(this.targetP);
    this.prevPos.copy(this.targetP);
  }

  setName(name) {
    const key = String(name || '').trim() || '?';
    if (this.name === key) return;
    this.name = key;
    const texture = getNameTexture(key);
    this.label.material.map = texture;
    this.label.material.needsUpdate = true;
    const worldHeight = 0.24;
    this.label.scale.set(worldHeight * (texture.image.width / texture.image.height), worldHeight, 1);
  }

  setTarget(p, q, spinRatio = 1) {
    this.targetP.set(p[0], p[1], p[2]);
    this.targetQ.set(q[0], q[1], q[2], q[3]);
    this.spinRatio = Math.max(0, Math.min(1, spinRatio));
  }

  setBuffs(buffs = []) {
    this.aura.visible = buffs.length > 0;
    if (buffs.length) {
      this.aura.material.color.set(buffs[0].color || '#ffffff');
      this.aura.scale.setScalar(1 + Math.min(0.5, buffs.length * 0.07));
    }
    const invincible = buffs.some((b) => b.key === 'invincible');
    const shielded = invincible || buffs.some((b) => b.key === 'shield');
    this.shield.visible = shielded;
    if (shielded) this.shield.material.color.set(invincible ? '#ffffff' : '#a78bfa');
  }

  update(dt, time) {
    const k = Math.min(1, dt * 9);
    this.group.position.lerp(this.targetP, k);
    this.group.quaternion.slerp(this.targetQ, k);

    // velocity estimate from actual movement -> lean into the travel direction
    const dx = this.group.position.x - this.prevPos.x;
    const dz = this.group.position.z - this.prevPos.z;
    this.prevPos.copy(this.group.position);
    const inv = 1 / Math.max(dt, 1e-4);
    this.velocity.x += (dx * inv - this.velocity.x) * Math.min(1, dt * 8);
    this.velocity.z += (dz * inv - this.velocity.z) * Math.min(1, dt * 8);
    this.speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.speed > 0.05) {
      this._dir.set(this.velocity.x, 0, this.velocity.z).normalize();
      this._axis.set(0, 1, 0).cross(this._dir).normalize();
      this._bankQ.setFromAxisAngle(this._axis, Math.min(0.42, this.speed * 0.055));
    } else {
      this._bankQ.identity();
    }
    this.bank.quaternion.slerp(this._bankQ, Math.min(1, dt * 7));

    this.spinner.rotation.y += dt * (16 + this.spinRatio * 30 + this.speed * 2.5);
    const wobble = (1 - this.spinRatio) * 0.2;
    this.spinner.rotation.x = Math.sin(time * 9 + this.seed) * wobble;
    this.spinner.rotation.z = Math.cos(time * 7.3 + this.seed) * wobble;
    this.aura.rotation.y -= dt * 1.4;
    this.aura.rotation.x = Math.PI / 2 + Math.sin(time * 2 + this.seed) * 0.15;
    // Keep the name tag above the top in world space, whatever the tilt.
    this._invQ.copy(this.group.quaternion).invert();
    this.label.position.set(0, this.height + 0.42, 0).applyQuaternion(this._invQ);
    if (this.shield.visible) this.shield.material.opacity = 0.1 + Math.abs(Math.sin(time * 5)) * 0.06;
    this.glowSprite.material.opacity = 0.5 + Math.sin(time * 3 + this.seed) * 0.15;
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
