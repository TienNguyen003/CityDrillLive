import * as THREE from "three";
import { PET_SPECIES_BY_ID } from "@vlg/shared";
import type { BattlePetRoyaleSnapshot, TikplaySnapshot } from "@vlg/shared";
import type { ThreeGameRenderer } from "../index";
import type { ThreeStage } from "../ThreeStage";
import { SnapshotTimeline, clamp01, lerp } from "../interpolate";
import { LabelLayer, drawLabelText, roundedRectPath } from "../shared/labelLayer";
import { ParticlePool } from "../shared/ParticlePool";
import { disposeMaterial, disposeObject3D } from "../shared/dispose";
import { assetUrl } from "../shared/assets";

const WORLD_W = 1280;
const WORLD_H = 720;
const SCALE = 0.045;
const CX = WORLD_W / 2;
const CY = WORLD_H / 2;
const toX = (x: number) => (x - CX) * SCALE;
const toZ = (y: number) => (y - CY) * SCALE;

interface PetState {
  id: string;
  ownerName: string;
  speciesId: string;
  element: string;
  rarity: string;
  level: number;
  hp: number; maxHp: number;
  tx: number; tz: number;
  x: number; z: number;
  alive: boolean;
  targetId: string | null;
  isBoss: boolean;
  shield: number;
  mesh: THREE.Object3D;
  color: THREE.Color;
}

function truncate(s: string, n: number): string { return s.length > n ? s.slice(0, n - 1) + "…" : s; }

const ELEMENT_SPRITE: Record<string, { folder: string; base: string }> = {
  fire: { folder: "pet/Fire/Ember_Puff", base: "ember_puff" },
  water: { folder: "pet/Water/Gel_Slime", base: "gel_slime" },
  nature: { folder: "pet/Grass/Leaf_Kid", base: "leaf_kid" },
  shadow: { folder: "pet/Shadow/Gloom_Bun", base: "gloom_bun" },
  // earth/light have no direct pack; map to closest available for visual variety
  earth: { folder: "pet/Frost/Snow_Puff", base: "snow_puff" },
  light: { folder: "pet/Fire/Ember_Puff", base: "ember_puff" },
};

const textureLoader = new THREE.TextureLoader();
const texCache = new Map<string, Promise<THREE.Texture | null>>();

const loadPetTexture = (element: string, stageNum: number, pose: string): Promise<THREE.Texture | null> => {
  const info = ELEMENT_SPRITE[element];
  if (!info) return Promise.resolve(null);
  const path = `${info.folder}/${info.base}_${stageNum}/${info.base}_${stageNum}_${pose}.png`;
  const url = assetUrl(path);
  const cached = texCache.get(url);
  if (cached) return cached;
  const p = textureLoader.loadAsync(url).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }).catch(() => null);
  texCache.set(url, p);
  return p;
};

const fallbackPet = (color: THREE.Color): THREE.Object3D => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08, flatShading: true }));
  body.position.y = 0.8; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  for (const sx of [-0.2, 0.2]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat); e.position.set(sx, 0.95, 0.58); g.add(e); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.35, 12), new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(0.7), roughness: 0.7, flatShading: true }));
  base.position.y = 0.18; base.castShadow = true; g.add(base);
  return g;
};

const makeSpritePet = (texture: THREE.Texture): THREE.Object3D => {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: 0.08, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);
  plane.position.y = 1.2;
  plane.castShadow = true;
  g.add(plane);
  // shadow blob
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03;
  g.add(shadow);
  return g;
};

export const createBattlePetRoyale3D = (stage: ThreeStage): ThreeGameRenderer => {
  const { scene, camera } = stage;
  const labelParent = stage.canvas.parentElement; if (!labelParent) throw new Error('Three renderer: missing canvas parent'); const labelLayer = new LabelLayer(labelParent);
  const timeline = new SnapshotTimeline<BattlePetRoyaleSnapshot>({ delayMs: 160 });
  const particles = new ParticlePool();
  scene.add(particles.group);

  scene.background = new THREE.Color(0x2d1a45);
  scene.fog = new THREE.FogExp2(0x2d1a45, 0.012);
  camera.fov = 44; camera.near = 0.1; camera.far = 260;
  camera.position.set(0, 32, 24); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();

  const hemi = new THREE.HemisphereLight(0xffe6c7, 0x6b4b2a, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.0); sun.position.set(14, 36, 14); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const d = 28; sun.shadow.camera.left = -d; sun.shadow.camera.right = d; sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 120; sun.shadow.bias = -0.0005;
  scene.add(sun); scene.add(sun.target);

  // Arena
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xe9bf72, roughness: 0.95, metalness: 0.02, flatShading: true });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(24, 25, 1.2, 48), floorMat);
  floor.position.y = -0.6; floor.receiveShadow = true; scene.add(floor);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x7c4a22, roughness: 0.8, flatShading: true });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(24.2, 0.45, 8, 64), ringMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.05; ring.receiveShadow = true; scene.add(ring);

  const ownedMats: THREE.Material[] = [floorMat, ringMat];
  const ownedGeoms: THREE.BufferGeometry[] = [floor.geometry as THREE.BufferGeometry, ring.geometry as THREE.BufferGeometry];

  const pets = new Map<string, PetState>();
  let lastSnap: BattlePetRoyaleSnapshot | null = null;
  let simTime = 0;
  let disposed = false;

  const ensureSprite = async (st: PetState) => {
    const stageNum = st.level >= 20 ? 3 : st.level >= 10 ? 2 : 1;
    const tex = await loadPetTexture(st.element, stageNum, st.alive ? "idle" : "faint");
    if (disposed || !tex) return;
    // replace mesh only if still same pet and still placeholder/fallback
    const cur = pets.get(st.id);
    if (!cur || cur.mesh.userData.spriteApplied) return;
    const old = cur.mesh;
    const sprite = makeSpritePet(tex);
    sprite.position.copy(old.position);
    sprite.userData.spriteApplied = true;
    scene.remove(old); disposeObject3D(old);
    cur.mesh = sprite; scene.add(sprite);
  };

  const syncPets = (snap: BattlePetRoyaleSnapshot) => {
    const seen = new Set<string>();
    for (const p of snap.data.pets) {
      seen.add(p.id);
      let st = pets.get(p.id);
      if (!st) {
        const species = PET_SPECIES_BY_ID[p.speciesId];
        const color = new THREE.Color(species?.palette?.[0] ?? p.color ?? "#94a3b8");
        const mesh = fallbackPet(color);
        mesh.position.set(toX(p.x), 0, toZ(p.y));
        scene.add(mesh);
        st = { id: p.id, ownerName: p.ownerName, speciesId: p.speciesId, element: p.element, rarity: p.rarity, level: p.level, hp: p.hp, maxHp: p.maxHp, tx: p.x, tz: p.y, x: toX(p.x), z: toZ(p.y), alive: p.alive, targetId: p.targetId, isBoss: p.isBoss, shield: p.shield, mesh, color };
        pets.set(p.id, st);
        void ensureSprite(st);
      }
      st.ownerName = p.ownerName; st.level = p.level; st.hp = p.hp; st.maxHp = p.maxHp; st.tx = p.x; st.tz = p.y;
      st.alive = p.alive; st.targetId = p.targetId; st.isBoss = p.isBoss; st.shield = p.shield; st.element = p.element;
      if (!st.alive && Math.random() < 0.02) { /* small poof handled below */ }
    }
    for (const [id, st] of pets) { if (seen.has(id)) continue; scene.remove(st.mesh); disposeObject3D(st.mesh); pets.delete(id); }
  };

  const update = (raw: TikplaySnapshot, _nowMs: number, dtSec: number): void => {
    if (disposed || raw.game !== "battle-pet-royale") return;
    const snap = raw as BattlePetRoyaleSnapshot;
    if (snap !== lastSnap) { lastSnap = snap; timeline.push(snap, _nowMs); syncPets(snap); }
    simTime += dtSec;
    particles.update(dtSec, camera, stage.getBufferHeight());

    // zone hint
    const zoneR = Math.max(2, (snap.data.zoneRadius ?? 600) * SCALE);

    for (const st of pets.values()) {
      const tx = toX(st.tx); const tz = toZ(st.tz);
      st.x = lerp(st.x, tx, 1 - Math.exp(-dtSec * 5));
      st.z = lerp(st.z, tz, 1 - Math.exp(-dtSec * 5));
      st.mesh.position.set(st.x, 0, st.z);
      // face camera for sprite planes
      if (st.mesh.userData.spriteApplied) {
        st.mesh.children.forEach((c) => { if ((c as THREE.Mesh).isMesh && (c as THREE.Mesh).geometry instanceof THREE.PlaneGeometry) { c.quaternion.copy(camera.quaternion); } });
      } else {
        st.mesh.rotation.y += dtSec * 0.5;
      }
      const s = st.isBoss ? 1.8 : 1;
      st.mesh.scale.setScalar(s * (st.alive ? 1 : 0.9));
      if (st.alive && st.shield > 0 && Math.random() < 0.1) {
        particles.emit({ x: st.x + (Math.random() - 0.5) * 1.2, y: 1.2, z: st.z + (Math.random() - 0.5) * 1.2, vx: 0, vy: 0.8, vz: 0, life: 0.4, size: 0.16, color: 0x93c5fd, endColor: 0xffffff, soft: false });
      }
    }

    const ctx = labelLayer.begin();
    if (!ctx) { stage.render(); return; }
    const list = Array.from(pets.values()).sort((a, b) => (b.alive ? 1 : 0) - (a.alive ? 1 : 0) || b.level - a.level).slice(0, 18);
    for (const st of list) {
      const sp = labelLayer.project(st.x, st.isBoss ? 3.2 : 2.4, st.z, camera);
      if (!sp.visible) continue;
      const name = truncate(st.ownerName, 10);
      ctx.font = `800 12px Oswald, sans-serif`;
      const pw = Math.max(44, ctx.measureText(name).width + 18); const ph = 20; const px = sp.x - pw / 2; const py = sp.y - ph / 2;
      ctx.save(); roundedRectPath(ctx, px, py, pw, ph, ph / 2); ctx.fillStyle = st.alive ? 'rgba(15,10,30,0.72)' : 'rgba(30,20,20,0.55)'; ctx.fill(); ctx.strokeStyle = st.alive ? '#f9a8d4' : '#64748b'; ctx.lineWidth = 1.5; ctx.stroke();
      drawLabelText(ctx, name, sp.x, sp.y + 0.5, { font: `800 12px Oswald, sans-serif`, color: st.alive ? '#fff' : '#cbd5e1', stroke: 'rgba(0,0,0,0.5)', strokeWidth: 2 });
      // hp bar
      const bw = pw; const bh = 4; const by = py + ph + 2; ctx.fillStyle = 'rgba(0,0,0,0.55)'; roundedRectPath(ctx, px, by, bw, bh, 2); ctx.fill();
      const ratio = clamp01(st.hp / Math.max(1, st.maxHp)); ctx.fillStyle = ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#facc15' : '#f87171'; roundedRectPath(ctx, px, by, bw * ratio, bh, 2); ctx.fill();
      ctx.restore();
    }

    // zone ring visual (subtle)
    void zoneR;

    stage.render();
  };

  const dispose = () => {
    if (disposed) return; disposed = true;
    for (const st of pets.values()) { scene.remove(st.mesh); disposeObject3D(st.mesh); }
    pets.clear();
    scene.remove(floor); scene.remove(ring); scene.remove(particles.group); particles.dispose();
    for (const m of ownedMats) disposeMaterial(m); for (const g of ownedGeoms) g.dispose();
    hemi.dispose(); sun.dispose(); labelLayer.dispose();
  };

  return { update, dispose, getParticleCount: () => particles.liveCount };
};

