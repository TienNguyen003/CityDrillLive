/* Procedural 3D arena: concave bowl, neon grid, ring wall, pylons, floating shards. */
import * as THREE from 'three';

export function bowlHeight(r, arena) {
  const R = arena.radius ?? 6;
  const depth = arena.bowl_depth ?? 0.85;
  const clamped = Math.min(Math.abs(r), R);
  return -depth * Math.pow(clamped / R, 2);
}

export function buildArena(scene, cfg = {}) {
  const group = new THREE.Group();
  scene.add(group);

  const R = cfg.radius ?? 6;
  const depth = cfg.bowl_depth ?? 0.85;
  const segments = cfg.segments ?? 96;
  const ringColor = new THREE.Color(cfg.ring_color ?? '#ffffff');
  const accentColor = new THREE.Color(cfg.accent_color ?? '#94a3b8');
  const gridColor = new THREE.Color(cfg.grid_color ?? '#334155');
  const wallHeight = cfg.wall_height ?? 0.9;
  const thickness = cfg.wall_thickness ?? 0.35;

  // ---- bowl floor -------------------------------------------------------
  const profile = [];
  const rings = 32;
  for (let i = 0; i <= rings; i += 1) {
    const r = (i / rings) * R;
    profile.push(new THREE.Vector2(r, bowlHeight(r, cfg)));
  }
  const floorGeo = new THREE.LatheGeometry(profile, segments);
  const floorMat = new THREE.MeshStandardMaterial({
    color: cfg.floor_color ?? '#0f172a',
    metalness: 0.45,
    roughness: 0.55,
    emissive: new THREE.Color('#1e293b'),
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  group.add(floor);

  const centerGlow = new THREE.Mesh(
    new THREE.CircleGeometry(R * 0.24, 64),
    new THREE.MeshBasicMaterial({
      color: ringColor, transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  centerGlow.rotation.x = -Math.PI / 2;
  centerGlow.position.y = bowlHeight(0, cfg) + 0.012;
  group.add(centerGlow);

  // ---- neon grid following the bowl curvature ---------------------------
  for (let i = 1; i <= 8; i += 1) {
    const r = (i / 8) * R * 0.985;
    const points = [];
    for (let j = 0; j <= 128; j += 1) {
      const a = (j / 128) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * r, bowlHeight(r, cfg) + 0.006, Math.sin(a) * r));
    }
    const major = i % 4 === 0;
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: major ? ringColor : gridColor,
      transparent: true,
      opacity: major ? 0.95 : 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    group.add(new THREE.Line(geo, mat));
  }
  for (let s = 0; s < 16; s += 1) {
    const a = (s / 16) * Math.PI * 2;
    const points = [];
    for (let j = 0; j <= 24; j += 1) {
      const r = (j / 24) * R;
      points.push(new THREE.Vector3(Math.cos(a) * r, bowlHeight(r, cfg) + 0.006, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color: gridColor, transparent: true, opacity: 0.35 });
    group.add(new THREE.Line(geo, mat));
  }

  // ---- center emblem -----------------------------------------------------
  const emblem = new THREE.Group();
  const emblemRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.035, 12, 64),
    new THREE.MeshBasicMaterial({
      color: ringColor, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  emblemRing.rotation.x = Math.PI / 2;
  emblemRing.position.y = bowlHeight(0, cfg) + 0.035;
  emblem.add(emblemRing);

  const emblemCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2, 0),
    new THREE.MeshStandardMaterial({
      color: accentColor, emissive: accentColor, emissiveIntensity: 1.8,
      metalness: 0.6, roughness: 0.2,
    }),
  );
  emblemCore.position.y = 0.5;
  emblem.add(emblemCore);
  group.add(emblem);

  // ---- ring wall ---------------------------------------------------------
  const wallGeo = new THREE.CylinderGeometry(R + thickness / 2, R + thickness / 2, wallHeight, segments, 1, true);
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x0b1018, metalness: 0.9, roughness: 0.28, side: THREE.DoubleSide,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = wallHeight / 2 - depth;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const rimTop = new THREE.Mesh(
    new THREE.TorusGeometry(R + thickness / 2, 0.045, 10, 128),
    new THREE.MeshBasicMaterial({
      color: accentColor, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = wallHeight - depth;
  group.add(rimTop);

  const rimBottom = new THREE.Mesh(
    new THREE.TorusGeometry(R + thickness / 2, 0.028, 8, 128),
    new THREE.MeshBasicMaterial({
      color: ringColor, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  rimBottom.rotation.x = Math.PI / 2;
  rimBottom.position.y = -depth + 0.02;
  group.add(rimBottom);

  // ---- outer platform ----------------------------------------------------
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 2.6, R + 3.2, 0.6, segments),
    new THREE.MeshStandardMaterial({ color: 0x070a10, metalness: 0.85, roughness: 0.42 }),
  );
  platform.position.y = -depth - 0.3;
  platform.receiveShadow = true;
  group.add(platform);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(R + 2.55, 0.03, 8, 128),
    new THREE.MeshBasicMaterial({
      color: ringColor, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = -depth + 0.005;
  group.add(outerRing);

  // ---- pylons ------------------------------------------------------------
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const pylon = new THREE.Group();
    const tall = 0.9 + (i % 2) * 0.5;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, tall, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x0d1420, metalness: 0.9, roughness: 0.3 }),
    );
    base.position.y = tall / 2;
    base.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.06, 0.32),
      new THREE.MeshBasicMaterial({ color: i % 2 ? accentColor : ringColor }),
    );
    cap.position.y = tall;
    pylon.add(base, cap);
    pylon.position.set(Math.cos(a) * (R + 1.7), -depth, Math.sin(a) * (R + 1.7));
    group.add(pylon);
  }

  // ---- floating shards ---------------------------------------------------
  const floaters = [];
  const shardGeo = new THREE.TetrahedronGeometry(0.22, 0);
  for (let i = 0; i < 14; i += 1) {
    const color = i % 3 === 0 ? accentColor : ringColor;
    const shard = new THREE.Mesh(shardGeo, new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 0.55,
      metalness: 0.7, roughness: 0.25, transparent: true, opacity: 0.75,
    }));
    const a = Math.random() * Math.PI * 2;
    const rad = R + 2 + Math.random() * 4.5;
    shard.position.set(Math.cos(a) * rad, 1.5 + Math.random() * 5, Math.sin(a) * rad);
    shard.userData = {
      baseY: shard.position.y,
      phase: Math.random() * Math.PI * 2,
      speed: 0.3 + Math.random() * 0.6,
    };
    group.add(shard);
    floaters.push(shard);
  }

  let elapsed = 0;
  function update(dt) {
    elapsed += dt;
    emblemCore.rotation.y += dt * 0.8;
    emblemCore.position.y = 0.5 + Math.sin(elapsed * 1.6) * 0.08;
    emblemRing.rotation.z += dt * 0.4;
    for (const shard of floaters) {
      const u = shard.userData;
      shard.position.y = u.baseY + Math.sin(elapsed * u.speed + u.phase) * 0.5;
      shard.rotation.x += dt * 0.3 * u.speed;
      shard.rotation.y += dt * 0.5 * u.speed;
    }
  }

  function dispose() {
    scene.remove(group);
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  return { group, update, dispose, bowlHeight: (r) => bowlHeight(r, cfg), cfg };
}
