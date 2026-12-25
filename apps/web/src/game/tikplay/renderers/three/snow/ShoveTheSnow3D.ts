import * as THREE from "three";
import type { ShoveTheSnowSnapshot, TikplaySnapshot } from "@vlg/shared";
import type { ThreeGameRenderer } from "../index";
import type { ThreeStage } from "../ThreeStage";
import { SnapshotTimeline, clamp01, lerp } from "../interpolate";
import { LabelLayer, drawLabelText, roundedRectPath } from "../shared/labelLayer";
import { ParticlePool } from "../shared/ParticlePool";
import { InstancedPool } from "../shared/InstancedPool";
import { cloneObject3D, enableShadows, loadGltf } from "../shared/assets";
import { disposeMaterial, disposeObject3D } from "../shared/dispose";
import { addToyLighting } from "../shared/lights";

const GRID_W = 96;
const GRID_H = 54;
const PLAY_W = 52;
const PLAY_D = 30;
const HALF_W = PLAY_W / 2;
const HALF_D = PLAY_D / 2;

const normToX = (nx: number): number => (nx - 0.5) * PLAY_W;
const normToZ = (ny: number): number => (ny - 0.5) * PLAY_D;

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

interface HelperState {
  id: string;
  kind: string;
  mesh: THREE.Object3D;
  x: number; z: number;
  tx: number; tz: number;
  bornAt: number; until: number;
}

const HELPER_ASSET: Record<string, string> = {
  penguin: "snow/glb/penguin.glb",
  reindeer: "snow/glb/reindeer.glb",
  elf: "snow/glb/snowman.glb",
  plow: "snow/glb/sled.glb",
  santa: "snow/glb/sled.glb",
};
const HELPER_COLOR: Record<string, number> = {
  penguin: 0x1f2937,
  reindeer: 0x8b5a2b,
  elf: 0x22c55e,
  plow: 0x3b82f6,
  santa: 0xef4444,
};

function makeElf(color: number): THREE.Object3D {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color, roughness: 0.72, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: 0xffe2bd, roughness: 0.75 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.9 });
  // body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.8, 10), coat);
  body.position.y = 0.75; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 10), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 }));
  belt.position.y = 0.58; g.add(belt);
  // head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), skin);
  head.position.y = 1.28; head.castShadow = true; g.add(head);
  // hat
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.72, 10), coat);
  hat.position.y = 1.75; hat.rotation.z = -0.18; hat.castShadow = true; g.add(hat);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 8, 14), trim);
  brim.rotation.x = Math.PI / 2; brim.position.y = 1.48; g.add(brim);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), trim);
  pom.position.set(0.12, 2.08, 0); g.add(pom);
  // legs/boots
  for (const sx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.35, 8), coat);
    leg.position.set(sx, 0.28, 0); leg.castShadow = true; g.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), bootMat);
    boot.position.set(sx, 0.07, 0.05); boot.castShadow = true; g.add(boot);
  }
  // tiny shovel
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9 }));
  handle.position.set(0.42, 0.75, 0.15); handle.rotation.z = -0.35; g.add(handle);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.22), new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.45, metalness: 0.25 }));
  blade.position.set(0.58, 0.38, 0.2); blade.rotation.z = -0.35; g.add(blade);
  g.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = m.receiveShadow || false; } });
  return g;
}

function tintModel(root: THREE.Object3D, colorHex: number, strength = 0.25): void {
  const tint = new THREE.Color(colorHex);
  root.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh || !m.material) return;
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    if ("color" in mat) mat.color.lerp(tint, strength);
    m.material = mat;
    m.castShadow = true;
    m.receiveShadow = true;
  });
}

function normalizeModel(root: THREE.Object3D, targetHeight: number): void {
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const h = size.y || 1;
  root.scale.setScalar(targetHeight / h);
  const box2 = new THREE.Box3().setFromObject(root);
  root.position.y -= box2.min.y;
}

export const createShoveTheSnow3D = (stage: ThreeStage): ThreeGameRenderer => {
  const { scene, camera } = stage;
  const labelParent = stage.canvas.parentElement;
  if (!labelParent) throw new Error("Three renderer: missing canvas parent");
  const labelLayer = new LabelLayer(labelParent);
  const timeline = new SnapshotTimeline<ShoveTheSnowSnapshot>({ delayMs: 160 });
  const particles = new ParticlePool();
  scene.add(particles.group);

  const debugSnow = (() => {
    try { return new URLSearchParams(window.location.search).has("snow-debug"); } catch { return false; }
  })();

  let disposed = false;
  let simTime = 0;
  let lastServerTime = -1;
  let lastSnap: ShoveTheSnowSnapshot | null = null;
  let shake = 0;
  let shakeT = 0;

  // --- Sky (sunset gradient dome) + fog ---
  scene.background = null;
  scene.fog = new THREE.Fog(0xd7c9bc, 75, 210);
  const skyGeom = new THREE.SphereGeometry(160, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x4f74c8) },      // dusk blue
      mid: { value: new THREE.Color(0xf29a7a) },      // pink-orange
      hor: { value: new THREE.Color(0xffd8b0) },      // warm horizon
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vPos;
      uniform vec3 top; uniform vec3 mid; uniform vec3 hor;
      void main(){
        float h = normalize(vPos).y;
        vec3 col = mix(hor, mid, smoothstep(0.0, 0.35, h));
        col = mix(col, top, smoothstep(0.25, 0.95, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeom, skyMat);
  scene.add(sky);

  // --- Camera (lower/closer, ~30deg, shovel prominent, horizon visible under HUD) ---
  camera.fov = 45;
  camera.near = 0.1;
  camera.far = 320;
  const camPos = new THREE.Vector3(0, 8.5, 16.5);
  const camLook = new THREE.Vector3(0, 0.8, -8);
  const camPosTarget = camPos.clone();
  const camLookTarget = camLook.clone();
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.updateProjectionMatrix();

  // --- Lights (sunset warm key + cool hemisphere shadow) ---
  const lighting = addToyLighting(scene, {
    hemisphereSky: 0xd9ecff,
    hemisphereGround: 0x9fb2c3, // cool blue-gray shadow tint (no pink/purple)
    hemisphereIntensity: 1.05,
    sunColor: 0xffc48f,
    sunIntensity: 1.7,
    sunOffset: [34, 16, 20], // low sunset angle
    target: [0, 0, 0],
    shadowBounds: 42,
    shadowMapSize: 1024,
  });
  // slight exposure bump for brighter snow
  stage.renderer.toneMappingExposure = 1.15;

  const ownedMats: THREE.Material[] = [skyMat];
  const ownedGeoms: THREE.BufferGeometry[] = [skyGeom];
  const ownedObjs: THREE.Object3D[] = [];

  // --- Ground (snowy surroundings; cleared field reveals warm stone/withered grass) ---
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.99, metalness: 0.0 });
  const base = new THREE.Mesh(new THREE.PlaneGeometry(260, 220), baseMat);
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.22;
  base.receiveShadow = true;
  scene.add(base);
  ownedMats.push(baseMat); ownedGeoms.push(base.geometry as THREE.BufferGeometry);

  // Cleared ground reveal: dark blue-gray stone pavers (high contrast against white snow)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256; stoneCanvas.height = 256;
  const sctx = stoneCanvas.getContext('2d')!;
  sctx.fillStyle = '#4a5560'; sctx.fillRect(0,0,256,256);
  sctx.strokeStyle = 'rgba(210,225,235,0.20)'; sctx.lineWidth = 3;
  for (let gx=0; gx<=256; gx+=32) { sctx.beginPath(); sctx.moveTo(gx+0.5,0); sctx.lineTo(gx+0.5,256); sctx.stroke(); }
  for (let gy=0; gy<=256; gy+=32) { sctx.beginPath(); sctx.moveTo(0,gy+0.5); sctx.lineTo(256,gy+0.5); sctx.stroke(); }
  for (let i=0;i<1400;i++){ const v=35+Math.floor(Math.random()*30); sctx.fillStyle = `rgba(${v},${v+5},${v+10},0.10)`; sctx.fillRect(Math.random()*256,Math.random()*256,2,2); }
  const stoneTex = new THREE.CanvasTexture(stoneCanvas);
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
  stoneTex.repeat.set(8, 5);
  stoneTex.colorSpace = THREE.SRGBColorSpace;
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xd8dde2, map: stoneTex, roughness: 0.96, metalness: 0.03 });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(PLAY_W + 2, PLAY_D + 2), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.y = -0.1;
  path.receiveShadow = true;
  scene.add(path);
  ownedMats.push(pathMat); ownedGeoms.push(path.geometry as THREE.BufferGeometry);

  // Subtle withered patches around (only a few) so surroundings are not flat
  const patchMat = new THREE.MeshStandardMaterial({ color: 0x9a8a68, roughness: 1, metalness: 0.0 });
  for (const [px, pz, sx, sz] of [[-34, 10, 10, 5], [36, -12, 8, 4], [-10, 28, 9, 4], [18, -28, 7, 4]] as Array<[number, number, number, number]>) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), patchMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(px, -0.2, pz);
    p.receiveShadow = true;
    scene.add(p);
    ownedGeoms.push(p.geometry as THREE.BufferGeometry);
  }
  ownedMats.push(patchMat);

  // --- Snow surface (DataTexture 96x54 + displaced plane) ---
  const snowData = new Uint8Array(GRID_W * GRID_H * 4);
  const fillSnowFull = () => {
    for (let i = 0; i < GRID_W * GRID_H; i++) {
      const o = i * 4;
      // white-blue snow (#eef6ff)
      snowData[o] = 238; snowData[o + 1] = 246; snowData[o + 2] = 255; snowData[o + 3] = 255;
    }
  };
  fillSnowFull();
  const snowTex = new THREE.DataTexture(snowData, GRID_W, GRID_H, THREE.RGBAFormat);
  snowTex.magFilter = THREE.LinearFilter;
  snowTex.minFilter = THREE.LinearFilter;
  snowTex.wrapS = THREE.ClampToEdgeWrapping;
  snowTex.wrapT = THREE.ClampToEdgeWrapping;
  snowTex.flipY = true; // row 0 = top
  snowTex.colorSpace = THREE.NoColorSpace; // mask/data texture
  snowTex.needsUpdate = true;

  const snowGeom = new THREE.PlaneGeometry(PLAY_W, PLAY_D, GRID_W - 1, GRID_H - 1);
  snowGeom.rotateX(-Math.PI / 2);
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf2f8ff,
    map: snowTex,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    emissive: new THREE.Color(0xeaf4ff),
    emissiveIntensity: 0.18,
  });
  const snowMesh = new THREE.Mesh(snowGeom, snowMat);
  snowMesh.position.y = 0;
  snowMesh.receiveShadow = true;
  snowMesh.castShadow = false;
  scene.add(snowMesh);
  ownedMats.push(snowMat); ownedGeoms.push(snowGeom);

  // Snow bank around play area
  const bankMat = new THREE.MeshStandardMaterial({ color: 0xeaf3fb, roughness: 0.96, metalness: 0.01, flatShading: true });
  const bankGeom = new THREE.BoxGeometry(PLAY_W + 1.6, 0.8, PLAY_D + 1.6);
  const bank = new THREE.Mesh(bankGeom, bankMat);
  bank.position.y = -0.42;
  bank.receiveShadow = true;
  scene.add(bank);
  ownedMats.push(bankMat); ownedGeoms.push(bankGeom);

  // --- Shovel (clear snow shovel silhouette) ---
  const shovelGroup = new THREE.Group();
  const shovelMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.38, metalness: 0.22, flatShading: true });
  const shovelEdgeMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: 0.25, metalness: 0.35, flatShading: true });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.72, metalness: 0.12, flatShading: true });

  const toolScoop = new THREE.Group();
  // scoop: curved trough (bottom + back + sides) angled down at front
  const bladeBottom = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.5), shovelMat);
  bladeBottom.position.set(0, 0.22, 1.0);
  bladeBottom.rotation.x = -0.42; // front lip tilts down toward snow (~24deg)
  bladeBottom.castShadow = true; bladeBottom.receiveShadow = true;
  toolScoop.add(bladeBottom);
  const bladeBack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.85, 0.14), shovelMat);
  bladeBack.position.set(0, 0.62, 0.35);
  bladeBack.rotation.x = -0.15;
  bladeBack.castShadow = true; toolScoop.add(bladeBack);
  const bladeLip = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.06, 0.18), shovelEdgeMat);
  bladeLip.position.set(0, 0.10, 1.72);
  bladeLip.rotation.x = -0.42;
  bladeLip.castShadow = true; toolScoop.add(bladeLip);
  const sideGeo = new THREE.BoxGeometry(0.12, 0.65, 1.35);
  const sideL = new THREE.Mesh(sideGeo, shovelMat);
  sideL.position.set(-1.04, 0.48, 0.95);
  sideL.rotation.x = -0.28; sideL.castShadow = true; toolScoop.add(sideL);
  const sideR = new THREE.Mesh(sideGeo, shovelMat);
  sideR.position.set(1.04, 0.48, 0.95);
  sideR.rotation.x = -0.28; sideR.castShadow = true; toolScoop.add(sideR);
  // neck/socket
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.35, 10), handleMat);
  socket.position.set(0, 0.92, 0.18); socket.rotation.x = -0.5; socket.castShadow = true; toolScoop.add(socket);
  // shaft angled up/back ~40deg
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.0, 10), handleMat);
  shaft.position.set(0, 1.95, -0.75);
  shaft.rotation.x = -0.72; // ~41deg
  shaft.castShadow = true; toolScoop.add(shaft);
  // D-handle
  const handleGrip = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 8, 18, Math.PI), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65, metalness: 0.1 }));
  handleGrip.position.set(0, 3.15, -1.7);
  handleGrip.rotation.x = Math.PI / 2;
  handleGrip.rotation.y = Math.PI / 2;
  handleGrip.castShadow = true; toolScoop.add(handleGrip);
  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,0.52,8), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65, metalness: 0.1 }));
  handleBar.rotation.z = Math.PI/2;
  handleBar.position.set(0, 3.15, -1.45);
  toolScoop.add(handleBar);

  shovelGroup.add(toolScoop);

  // snow pile in front of scoop when pushing
  const pushPile = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2f8ff, roughness: 0.98, emissive: new THREE.Color(0xe8f2ff), emissiveIntensity: 0.1 }));
  pushPile.scale.set(1.4, 0.65, 1.15);
  pushPile.position.set(0, 0.18, 1.45);
  pushPile.visible = false;
  toolScoop.add(pushPile);

  // alt tools (simple blue toy variants)
  const makeWheelbarrow = () => {
    const g = new THREE.Group();
    const bin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.8), new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55, flatShading: true }));
    bin.position.set(0, 0.9, 0.9); bin.castShadow = true; g.add(bin);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.22, 14), new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.7 }));
    wheel.rotation.z = Math.PI/2; wheel.position.set(0,0.45,1.8); wheel.castShadow=true; g.add(wheel);
    const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.2,8), handleMat); h1.rotation.x = -0.35; h1.position.set(-0.55,1.0,-0.4); g.add(h1);
    const h2 = h1.clone(); h2.position.x = 0.55; g.add(h2);
    g.visible = false; return g;
  };
  const makeBulldozer = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 2.2), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55, flatShading: true }));
    body.position.set(0,0.8,0); body.castShadow=true; g.add(body);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.0, 0.25), new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.4, metalness: 0.25 }));
    blade.position.set(0,0.65,1.5); blade.castShadow=true; g.add(blade);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.0,0.8,0.9), new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.3, metalness: 0.1, transparent:true, opacity:0.7 }));
    cab.position.set(0,1.55,-0.2); g.add(cab);
    g.visible = false; return g;
  };
  const toolWheel = makeWheelbarrow();
  const toolDozer = makeBulldozer();
  shovelGroup.add(toolWheel);
  shovelGroup.add(toolDozer);

  const shovelGlow = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.7, 28), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  shovelGlow.rotation.x = -Math.PI / 2;
  shovelGlow.position.y = 0.05;
  shovelGroup.add(shovelGlow);
  shovelGroup.scale.setScalar(1.55);
  scene.add(shovelGroup);
  ownedMats.push(shovelMat, shovelEdgeMat, handleMat, shovelGlow.material as THREE.Material);
  ownedGeoms.push(bladeBottom.geometry as THREE.BufferGeometry, bladeBack.geometry as THREE.BufferGeometry, bladeLip.geometry as THREE.BufferGeometry, sideGeo, socket.geometry as THREE.BufferGeometry, shaft.geometry as THREE.BufferGeometry, handleGrip.geometry as THREE.BufferGeometry, handleBar.geometry as THREE.BufferGeometry, shovelGlow.geometry as THREE.BufferGeometry, pushPile.geometry as THREE.BufferGeometry);
  ownedMats.push(pushPile.material as THREE.Material, handleGrip.material as THREE.Material, handleBar.material as THREE.Material);

  // --- Helpers / tools / elf containers ---
  const helperStates = new Map<string, HelperState>();
  const helperTemplates = new Map<string, THREE.Object3D | null>();
  const loadingKinds = new Set<string>();
  let hiddenHelperCount = 0;

  function ensureHelperTemplate(kind: string): void {
    if (helperTemplates.has(kind) || loadingKinds.has(kind)) return;
    // helpers are rendered as small elves for visual consistency
    if (kind === "elf") { helperTemplates.set(kind, null); return; }
    loadingKinds.add(kind);
    const path = HELPER_ASSET[kind];
    if (!path) { helperTemplates.set(kind, null); loadingKinds.delete(kind); return; }
    void loadGltf(path).then((gltf) => {
      if (disposed) return;
      const root = cloneObject3D(gltf.scene);
      enableShadows(root, true, true);
      const targetH = kind === "santa" ? 2.2 : kind === "plow" ? 1.8 : kind === "reindeer" ? 2.0 : 1.6;
      normalizeModel(root, targetH);
      tintModel(root, HELPER_COLOR[kind] ?? 0xffffff, kind === "plow" || kind === "santa" ? 0.25 : 0.1);
      helperTemplates.set(kind, root);
      loadingKinds.delete(kind);
    }).catch(() => {
      helperTemplates.set(kind, null);
      loadingKinds.delete(kind);
    });
  }

  // --- Town decoration (instanced where repeated) ---
  const decorRoot = new THREE.Group();
  scene.add(decorRoot);
  ownedObjs.push(decorRoot);

  async function spawnDecor(): Promise<void> {
    const load = async (p: string) => { try { const g = await loadGltf(p); if (disposed) return null; return cloneObject3D(g.scene); } catch { return null; } };

    const [cabin, pine, bare, lamp, snowman, gift, fence, snowPile, treeTall] = await Promise.all([
      load("snow/glb/wood_cabin.glb"),
      load("snow/glb/pine_snow.glb"),
      load("snow/glb/bare_tree.glb"),
      load("snow/glb/street_lamp_snow.glb"),
      load("snow/glb/snowman.glb"),
      load("snow/glb/gift_box.glb"),
      load("snow/glb/fence_snow.glb"),
      load("snow/glb/snow_pile.glb"),
      load("snow/glb/christmas_tree.glb"),
    ]);
    if (disposed) return;

    const place = (src: THREE.Object3D | null, x: number, z: number, h: number, ry = 0) => {
      if (!src) return;
      const o = cloneObject3D(src);
      normalizeModel(o, h);
      o.position.set(x, 0, z);
      o.rotation.y = ry;
      // make cabin windows/lamp glow warmly
      o.traverse((n) => {
        const m = n as THREE.Mesh;
        if (!m.isMesh || !m.material) return;
        const mat = m.material as THREE.MeshStandardMaterial;
        if ("emissive" in mat) {
          const name = (m.name || "").toLowerCase();
          const matName = ((mat.name || "") as string).toLowerCase();
          const isGlass = name.includes("window") || matName.includes("window") || matName.includes("glass") || matName.includes("light");
          if (isGlass) { mat.emissive = new THREE.Color(0xffd36a); mat.emissiveIntensity = 1.2; }
        }
      });
      decorRoot.add(o);
    };

    // Cabins (all four sides)
    place(cabin, -38, -16, 9.0, 0.25);
    place(cabin, 38, -14, 8.5, -0.35);
    place(cabin, -38, 16, 8.8, 0.55);
    place(cabin, 38, 16, 9.2, -0.6);
    place(cabin, -10, -34, 8.0, 0.05);
    place(cabin, 12, -34, 8.4, -0.1);

    const makeInstanced = (src: THREE.Object3D | null, positions: Array<[number, number, number, number]>) => {
      if (!src || positions.length === 0) return;
      const baseObj = cloneObject3D(src);
      normalizeModel(baseObj, 1);
      baseObj.updateMatrixWorld(true);
      baseObj.traverse((n) => {
        const m = n as THREE.Mesh;
        if (!m.isMesh) return;
        const geom = m.geometry.clone();
        geom.applyMatrix4(m.matrixWorld);
        const mat = (m.material as THREE.Material).clone();
        const pool = new InstancedPool({ geometry: geom, material: mat, capacity: positions.length, useColor: false, castShadow: true, receiveShadow: true });
        pool.begin();
        const d = new THREE.Object3D();
        for (const [x, z, h, ry] of positions) {
          d.position.set(x, 0, z);
          d.rotation.set(0, ry, 0);
          d.scale.setScalar(h);
          d.updateMatrix();
          pool.pushMatrix(d.matrix);
        }
        pool.end();
        scene.add(pool.mesh);
        ownedObjs.push(pool.mesh);
        ownedGeoms.push(geom);
        ownedMats.push(mat);
      });
    };

    // Pine trees (varied sizes 5-9)
    makeInstanced(pine, [
      [-30, -24, 7.5, 0], [-22, -28, 6.2, 0.6], [24, -26, 8.5, 1.2], [34, -22, 6.8, 2.1],
      [-32, 24, 7.0, 0.3], [-22, 28, 6.0, 1.4], [24, 26, 8.0, 0.8], [34, 22, 6.5, 2.4],
      [-48, -2, 9.0, 0.4], [48, 2, 8.6, 1.1], [-48, 12, 7.2, 0.9], [48, -12, 7.6, 1.7],
      [-16, 34, 6.5, 0.5], [16, 34, 7.2, 1.3], [-44, -20, 6.8, 0.7], [44, 20, 6.4, 1.8],
    ]);
    makeInstanced(treeTall, [
      [-14, -28, 8.8, 0.2], [14, -28, 8.2, 1.0], [-14, 30, 8.4, 0.7], [14, 30, 8.8, 1.9],
      [-42, -10, 7.8, 0.5], [42, 10, 7.6, 1.6],
    ]);
    makeInstanced(bare, [
      [-44, -6, 5.2, 0.1], [44, -6, 5.4, 1.2], [-44, 8, 4.8, 0.5], [44, 8, 5.0, 2.0],
      [-26, -32, 4.6, 0.8], [26, -32, 4.8, 1.5],
    ]);
    makeInstanced(lamp, [
      [-28, -11, 3.2, 0], [-28, 11, 3.2, 0], [28, -11, 3.2, Math.PI], [28, 11, 3.2, Math.PI],
      [-10, -18, 3.2, 0], [10, -18, 3.2, 0], [-10, 18, 3.2, Math.PI], [10, 18, 3.2, Math.PI],
      [-28, 0, 3.2, 0], [28, 0, 3.2, Math.PI],
    ]);
    makeInstanced(fence, [
      [-22, -18, 1.8, 0], [-18, -18, 1.8, 0], [-14, -18, 1.8, 0], [-10, -18, 1.8, 0], [10, -18, 1.8, 0], [14, -18, 1.8, 0], [18, -18, 1.8, 0], [22, -18, 1.8, 0],
      [-22, 18, 1.8, 0], [-18, 18, 1.8, 0], [-14, 18, 1.8, 0], [-10, 18, 1.8, 0], [10, 18, 1.8, 0], [14, 18, 1.8, 0], [18, 18, 1.8, 0], [22, 18, 1.8, 0],
      [-30, -14, 1.8, Math.PI / 2], [-30, -10, 1.8, Math.PI / 2], [-30, 10, 1.8, Math.PI / 2], [-30, 14, 1.8, Math.PI / 2],
      [30, -14, 1.8, Math.PI / 2], [30, -10, 1.8, Math.PI / 2], [30, 10, 1.8, Math.PI / 2], [30, 14, 1.8, Math.PI / 2],
    ]);
    makeInstanced(snowPile, [
      [-32, 4, 1.8, 0.2], [32, -4, 2.0, 1.1], [-26, -8, 1.5, 0.8], [26, 8, 1.6, 2.2], [0, 22, 1.8, 0.5], [0, -22, 1.8, 1.4],
      [-36, -4, 1.4, 0.3], [36, 4, 1.4, 1.9],
    ]);
    makeInstanced(gift, [
      [-36, -12, 1.0, 0.2], [-35, -13.5, 0.8, 0.9], [36, 13, 1.0, 0.4], [35, 11.5, 0.8, 1.2],
    ]);

    place(snowman, -6, -20, 2.8, 0.3);
    place(snowman, 7, 22, 2.6, -0.6);
    place(snowman, -34, 2, 2.4, 0.8);
  }

  void spawnDecor();

  // --- House visual enhancements (windows glow, snow roof caps, string lights, smoke) ---
  const housePositions: Array<[number,number,number,number]> = [
    [-38, -16, 9.0, 0x8b3a2a],
    [38, -14, 8.5, 0x2f5f8f],
    [-38, 16, 8.8, 0xd8c7a0],
    [38, 16, 9.2, 0x7a3f2a],
    [-10, -34, 8.0, 0x3f6a8f],
    [12, -34, 8.4, 0xcfae7a],
  ];
  const smokePuffs: Array<{x:number;y:number;z:number;phase:number}> = [];
  for (const [hx, hz, hh, wallColor] of housePositions) {
    // warm window glow (two windows)
    for (const [wx,wz,wy] of [[-1.2,1.8,hh*0.38],[1.2,1.8,hh*0.38],[-1.2,-1.8,hh*0.38],[1.2,-1.8,hh*0.38]] as Array<[number,number,number]>) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({color:0xffcc66, transparent:true, opacity:0.95, side:THREE.DoubleSide}));
      win.position.set(hx+wx, wy, hz+wz);
      win.rotation.y = wz > 0 ? 0 : Math.PI;
      scene.add(win); ownedMats.push(win.material as THREE.Material); ownedGeoms.push(win.geometry as THREE.BufferGeometry);
      const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.15), new THREE.MeshBasicMaterial({color:0x2b1d12, side:THREE.DoubleSide}));
      frame.position.set(hx+wx, wy, hz+wz + (wz>0? -0.02:0.02));
      frame.rotation.y = wz > 0 ? 0 : Math.PI;
      scene.add(frame); ownedMats.push(frame.material as THREE.Material); ownedGeoms.push(frame.geometry as THREE.BufferGeometry);
    }
    // roof snow cap
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(hh*0.95, 0.35, hh*0.75), new THREE.MeshStandardMaterial({color:0xf3f9ff, roughness:0.95}));
    roofSnow.position.set(hx, hh*0.78, hz);
    roofSnow.castShadow = true; roofSnow.receiveShadow = true;
    scene.add(roofSnow); ownedMats.push(roofSnow.material as THREE.Material); ownedGeoms.push(roofSnow.geometry as THREE.BufferGeometry);
    // colored accent/trim (diverse house identity)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(hh*1.0, 0.25, hh*0.8), new THREE.MeshStandardMaterial({color: wallColor, roughness:0.8, flatShading:true}));
    trim.position.set(hx, hh*0.2, hz);
    trim.castShadow = true; trim.receiveShadow = true;
    scene.add(trim); ownedMats.push(trim.material as THREE.Material); ownedGeoms.push(trim.geometry as THREE.BufferGeometry);
    // string lights around roofline
    const bulbColors = [0xff4444,0x44ff88,0xffdd44,0x66ccff,0xff88cc];
    for (let i=0;i<10;i++){
      const t = i/9;
      const bx = hx - hh*0.45 + t*hh*0.9;
      const by = hh*0.62 + Math.sin(t*Math.PI)*0.15;
      const bz = hz + hh*0.38;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({color: bulbColors[i%bulbColors.length]}));
      bulb.position.set(bx,by,bz);
      bulb.userData.twinkle = Math.random()*Math.PI*2;
      scene.add(bulb); ownedMats.push(bulb.material as THREE.Material); ownedGeoms.push(bulb.geometry as THREE.BufferGeometry);
      const bulb2 = bulb.clone(); bulb2.position.set(bx,by,hz - hh*0.38); bulb2.userData.twinkle = Math.random()*Math.PI*2;
      scene.add(bulb2);
    }
    // chimney smoke source
    smokePuffs.push({x: hx + hh*0.18, y: hh*0.95, z: hz - hh*0.1, phase: Math.random()*10});
  }

  // animate twinkle/smoke in update loop via globals


  // Small warm point lights for cabin windows / lamp feel (limited count)
  const warmLightA = new THREE.PointLight(0xffc86a, 2.2, 22, 2);
  warmLightA.position.set(-36, 4.5, -14);
  scene.add(warmLightA);
  const warmLightB = new THREE.PointLight(0xffc86a, 2.0, 22, 2);
  warmLightB.position.set(36, 4.5, 14);
  scene.add(warmLightB);
  const warmLightC = new THREE.PointLight(0xffc86a, 1.6, 18, 2);
  warmLightC.position.set(0, 4.0, -30);
  scene.add(warmLightC);

  // --- Snow grid update (only when serverTime changes) ---
  function updateSnowSurface(snap: ShoveTheSnowSnapshot): void {
    const w = snap.data.gridWidth || GRID_W;
    const h = snap.data.gridHeight || GRID_H;
    const grid = snap.data.grid;
    // Missing/invalid grid (before start / bad payload): show full snow. A real grid (including fully cleared zeros) is trusted.
    const forceFull = !grid || grid.length < w * h;

    const count = Math.min(w * h, GRID_W * GRID_H);
    for (let i = 0; i < count; i++) {
      const raw = forceFull ? 1 : clamp01(grid[i] ?? 1);
      const v = raw;
      const gx = i % w;
      const gy = Math.floor(i / w);
      const left = forceFull ? 1 : clamp01(grid[gy * w + Math.max(0, gx - 1)] ?? v);
      const right = forceFull ? 1 : clamp01(grid[gy * w + Math.min(w - 1, gx + 1)] ?? v);
      const up = forceFull ? 1 : clamp01(grid[Math.max(0, gy - 1) * w + gx] ?? v);
      const down = forceFull ? 1 : clamp01(grid[Math.min(h - 1, gy + 1) * w + gx] ?? v);
      const grad = Math.abs(v-left)+Math.abs(v-right)+Math.abs(v-up)+Math.abs(v-down);
      const o = i * 4;
      // bright white-blue snow; slight blue tint in shadowed edges
      const edgeShade = clamp01(grad * 0.18);
      snowData[o] = Math.round(244 - edgeShade * 18);
      snowData[o + 1] = Math.round(250 - edgeShade * 10);
      snowData[o + 2] = 255;
      // alpha reveals dark ground where cleared; keep a thin rim where snow meets cleared area
      const baseAlpha = v <= 0.02 ? 0 : Math.pow(v, 0.72);
      const rim = (v < 0.35 && grad > 0.08) ? Math.min(0.25, grad * 0.18) : 0;
      snowData[o + 3] = Math.round(clamp01(baseAlpha + rim) * 255);
    }
    snowTex.needsUpdate = true;

    const pos = snowGeom.attributes.position as THREE.BufferAttribute;
    const segX = w - 1;
    const segY = h - 1;
    for (let iy = 0; iy <= segY; iy++) {
      for (let ix = 0; ix <= segX; ix++) {
        const gi = iy * w + ix;
        const v = forceFull ? 1 : clamp01(grid[gi] ?? 1);
        const left = forceFull ? 1 : clamp01(grid[iy * w + Math.max(0, ix - 1)] ?? v);
        const right = forceFull ? 1 : clamp01(grid[iy * w + Math.min(segX, ix + 1)] ?? v);
        const up = forceFull ? 1 : clamp01(grid[Math.max(0, iy - 1) * w + ix] ?? v);
        const down = forceFull ? 1 : clamp01(grid[Math.min(segY, iy + 1) * w + ix] ?? v);
        const grad = Math.abs(v - left) + Math.abs(v - right) + Math.abs(v - up) + Math.abs(v - down);
        const bankLift = Math.min(0.28, grad * 0.12); // snow bank ridge at cleared edge
        const height = v * 0.75 + bankLift;
        const vi = iy * (segX + 1) + ix;
        pos.setY(vi, height);
      }
    }
    pos.needsUpdate = true;
    snowGeom.computeVertexNormals();
  }

  // Ensure initial full snow visible before first snapshot
  fillSnowFull();
  snowTex.needsUpdate = true;

  function syncHelpers(snap: ShoveTheSnowSnapshot): void {
    const visible = [...snap.data.helpers].sort((a,b)=>b.bornAt-a.bornAt).slice(0, 8);
    hiddenHelperCount = Math.max(0, snap.data.helpers.length - visible.length);
    const seen = new Set<string>();
    for (const h of visible) {
      seen.add(h.id);
      let st = helperStates.get(h.id);
      if (!st) {
        ensureHelperTemplate(h.kind);
        const tpl = helperTemplates.get(h.kind);
        const mesh = tpl ? cloneObject3D(tpl) : makeElf(HELPER_COLOR[h.kind] ?? 0x22c55e);
        mesh.position.set(normToX(h.x), 0, normToZ(h.y));
        scene.add(mesh);
        st = { id: h.id, kind: h.kind, mesh, x: normToX(h.x), z: normToZ(h.y), tx: normToX(h.x), tz: normToZ(h.y), bornAt: h.bornAt, until: h.until };
        helperStates.set(h.id, st);
      }
      st.tx = normToX(h.x);
      st.tz = normToZ(h.y);
      st.until = h.until;
      if (!st.mesh.userData.upgraded) {
        const tpl = helperTemplates.get(h.kind);
        if (tpl) {
          const oldMesh = st.mesh;
          const nm = cloneObject3D(tpl);
          nm.position.copy(oldMesh.position);
          nm.userData.upgraded = true;
          scene.remove(oldMesh); disposeObject3D(oldMesh);
          st.mesh = nm; scene.add(nm);
        }
      }
    }
    for (const [id, st] of helperStates) {
      if (seen.has(id)) continue;
      scene.remove(st.mesh); disposeObject3D(st.mesh); helperStates.delete(id);
    }
  }

  function emitSnowPuff(x: number, z: number, big = false): void {
    const n = big ? 16 : 6;
    for (let i = 0; i < n; i++) {
      particles.emit({
        x: x + (Math.random() - 0.5) * (big ? 2.2 : 1.2),
        y: 0.2 + Math.random() * 0.4,
        z: z + (Math.random() - 0.5) * (big ? 2.2 : 1.2),
        vx: (Math.random() - 0.5) * (big ? 3 : 1.8),
        vy: 1.2 + Math.random() * (big ? 3.2 : 1.8),
        vz: (Math.random() - 0.5) * (big ? 3 : 1.8),
        life: big ? 0.9 : 0.55,
        size: big ? 0.34 : 0.22,
        color: 0xffffff,
        endColor: 0xdbeafe,
        gravity: -6,
        drag: 1.5,
        soft: true,
      });
    }
  }

  function emitFlash(x: number, z: number, color: number): void {
    particles.emit({ x, y: 1.2, z, vx: 0, vy: 0.2, vz: 0, life: 0.25, size: 1.6, endSize: 2.4, color, endColor: 0xffffff, alpha: 0.9, gravity: 0, drag: 0, soft: false });
  }

  let lastFxSeen = 0;
  let lastFeedSeenAt = 0;
  function handleFx(snap: ShoveTheSnowSnapshot): void {
    for (const fx of snap.fx) {
      if (fx.bornAt <= lastFxSeen) continue;
      lastFxSeen = Math.max(lastFxSeen, fx.bornAt);
      const x = normToX(clamp01(fx.x));
      const z = normToZ(clamp01(fx.y));
      const k = fx.kind;
      if (k === "punch" || k === "snowball" || k === "reset") {
        emitFlash(x, z, 0xfff3b0);
        emitSnowPuff(x, z, true);
        shake = Math.max(shake, k === "reset" ? 0.45 : 0.18);
        shakeT = 0.25;
        spawnActor(k, "", x, z);
      } else if (k === "blizzard" || k === "storm") {
        emitFlash(x, z, 0xbfdbfe);
        emitSnowPuff(x, z, true);
        shake = Math.max(shake, 0.28);
        shakeT = 0.3;
        spawnActor(k, "", x, z);
      } else {
        emitSnowPuff(x, z, false);
        spawnActor(k, "", x, z);
      }
    }
  }


  // --- Gift/skill actors (visual incarnation on field) ---
  type Actor = { kind: string; name: string; obj: THREE.Object3D; x: number; z: number; vx: number; vz: number; born: number; life: number; };
  const actors: Actor[] = [];
  const makeSleigh = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2,0.6,3.2), new THREE.MeshStandardMaterial({color:0xc2410c, roughness:0.55, flatShading:true}));
    body.position.y = 0.7; body.castShadow=true; g.add(body);
    const runnerMat = new THREE.MeshStandardMaterial({color:0xd4d4d8, roughness:0.3, metalness:0.5});
    for(const sx of [-0.8,0.8]){ const r=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.12,3.6), runnerMat); r.position.set(sx,0.2,0); g.add(r); const up=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.5,0.1), runnerMat); up.position.set(sx,0.45,-1.2); g.add(up); }
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.8,10,10), new THREE.MeshStandardMaterial({color:0x16a34a, roughness:0.8}));
    bag.position.set(0,1.2,-0.6); bag.castShadow=true; g.add(bag);
    return g;
  };
  const makeSnowCloud = () => {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({color:0xe0f2fe, roughness:0.9, transparent:true, opacity:0.9});
    for(const [cx,cy,cz,sc] of [[0,0,0,1],[0.8,0.1,0.2,0.7],[-0.8,0.05,-0.1,0.75],[0.2,0.35,0,0.6]] as Array<[number,number,number,number]>){
      const p=new THREE.Mesh(new THREE.SphereGeometry(0.8*sc,10,10), m); p.position.set(cx,cy,cz); g.add(p);
    }
    return g;
  };
  const makePenguinActor = () => {
    const g=new THREE.Group();
    const body=new THREE.Mesh(new THREE.SphereGeometry(0.7,10,10), new THREE.MeshStandardMaterial({color:0x1f2937, roughness:0.7})); body.scale.set(0.8,1.1,0.8); body.position.y=0.8; body.castShadow=true; g.add(body);
    const belly=new THREE.Mesh(new THREE.SphereGeometry(0.5,10,10), new THREE.MeshStandardMaterial({color:0xf8fafc, roughness:0.8})); belly.scale.set(0.75,1,0.6); belly.position.set(0,0.75,0.25); g.add(belly);
    const beak=new THREE.Mesh(new THREE.ConeGeometry(0.12,0.25,8), new THREE.MeshStandardMaterial({color:0xf59e0b, roughness:0.6})); beak.rotation.x=Math.PI/2; beak.position.set(0,1.05,0.6); g.add(beak);
    return g;
  };
  const makeReindeerActor = () => {
    const g=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.9,1.8), new THREE.MeshStandardMaterial({color:0x8b5a2b, roughness:0.8, flatShading:true})); body.position.y=1.1; body.castShadow=true; g.add(body);
    const head=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.55,0.7), new THREE.MeshStandardMaterial({color:0xa16207, roughness:0.8, flatShading:true})); head.position.set(0,1.7,1.0); head.castShadow=true; g.add(head);
    const nose=new THREE.Mesh(new THREE.SphereGeometry(0.12,8,8), new THREE.MeshStandardMaterial({color:0xef4444, emissive:new THREE.Color(0xef4444), emissiveIntensity:0.8})); nose.position.set(0,1.65,1.38); g.add(nose);
    for(const sx of [-0.18,0.18]){ const ant=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.5,6), new THREE.MeshStandardMaterial({color:0x78350f})); ant.position.set(sx,2.1,0.9); ant.rotation.z=sx*0.8; g.add(ant); }
    for(const [lx,lz] of [[-0.25,-0.6],[0.25,-0.6],[-0.25,0.6],[0.25,0.6]] as Array<[number,number]>){ const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.06,0.8,6), new THREE.MeshStandardMaterial({color:0x6b4423})); leg.position.set(lx,0.4,lz); g.add(leg); }
    return g;
  };
  const makeSnowGun = () => {
    const g=new THREE.Group();
    const base=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.6,0.5,10), new THREE.MeshStandardMaterial({color:0x2563eb, roughness:0.5, flatShading:true})); base.position.y=0.25; base.castShadow=true; g.add(base);
    const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.22,1.6,10), new THREE.MeshStandardMaterial({color:0x60a5fa, roughness:0.4, metalness:0.3})); barrel.rotation.x=Math.PI/2; barrel.position.set(0,0.9,0.7); barrel.castShadow=true; g.add(barrel);
    return g;
  };
  function spawnActor(kind: string, name: string, x: number, z: number): void {
    if (actors.length > 10) { const oldA = actors.shift(); if (oldA) { scene.remove(oldA.obj); disposeObject3D(oldA.obj); } }
    const k = kind.toLowerCase();
    let obj: THREE.Object3D;
    let vx = (Math.random()-0.5)*2; let vz = (Math.random()-0.5)*2; let life = 3.5;
    if (k.includes('santa') || k.includes('sled') || k.includes('sleigh') || k.includes('xe trượt') || k.includes('xe truot') || k.includes('noel')) { obj = makeSleigh(); vx = 6; vz = (Math.random()-0.5)*1.2; life = 4.5; obj.rotation.y = Math.PI/2; x = -HALF_W-1; }
    else if (k.includes('blizzard') || k.includes('storm') || k.includes('cloud') || k.includes('mây') || k.includes('may') || k.includes('bão') || k.includes('bao')) { obj = makeSnowCloud(); obj.scale.setScalar(1.6); vx = 2.5; vz = 0.5; life = 4.0; obj.position.y = 4.5; x = -HALF_W-1; }
    else if (k.includes('penguin') || k.includes('cánh cụt') || k.includes('canh cut')) { obj = makePenguinActor(); vx = 3.5; vz = (Math.random()-0.5)*2; life = 4.0; x = -HALF_W-1; }
    else if (k.includes('reindeer') || k.includes('tuần lộc') || k.includes('tuan loc')) { obj = makeReindeerActor(); vx = 4.5; vz = (Math.random()-0.5)*1.5; life = 4.0; x = -HALF_W-1; }
    else if (k.includes('snowball') || k.includes('cannon') || k.includes('súng') || k.includes('sung') || k.includes('pháo') || k.includes('phao')) { obj = makeSnowGun(); vx = 0; vz = 0; life = 2.8; }
    else if (k.includes('elf') || k.includes('yêu tinh') || k.includes('yeu tinh') || k.includes('helper')) { obj = makeElf(0x22c55e); vx = (Math.random()-0.5)*2.5; vz = (Math.random()-0.5)*2.5; life = 4.0; }
    else { obj = makeElf(0x60a5fa); vx = (Math.random()-0.5)*2; vz = (Math.random()-0.5)*2; life = 2.5; }
    obj.position.set(x, obj.position.y, z);
    scene.add(obj);
    actors.push({ kind: k, name, obj, x, z, vx, vz, born: performance.now()/1000, life });
  }
  const update = (raw: TikplaySnapshot, _nowMs: number, dtSec: number): void => {
    if (disposed || raw.game !== "shove-the-snow") return;
    const snap = raw as ShoveTheSnowSnapshot;

    if (snap !== lastSnap) {
      if (!lastSnap || lastSnap.round.number !== snap.round.number) {
        const sx = normToX(snap.data.shovel.x);
        const sz = normToZ(snap.data.shovel.y);
        camPosTarget.set(sx * 0.30, 8.5, sz * 0.30 + 16.5);
        camLookTarget.set(sx * 0.30, 0.8, sz * 0.20 - 8);
        camPos.copy(camPosTarget);
        camLook.copy(camLookTarget);
      }
      lastSnap = snap;
      timeline.push(snap, _nowMs);
      syncHelpers(snap);
      handleFx(snap);
      // spawn visible actors from feed gift events
      for (const f of snap.feed.slice(0, 8)) {
        if (f.ts <= lastFeedSeenAt) continue;
        lastFeedSeenAt = Math.max(lastFeedSeenAt, f.ts);
        const gift = (f.giftName || f.text || '').toLowerCase();
        if (!gift) continue;
        const x = normToX(0.2 + Math.random()*0.6);
        const z = normToZ(0.3 + Math.random()*0.4);
        if (gift.includes('santa') || gift.includes('sleigh') || gift.includes('xe trượt') || gift.includes('noel')) spawnActor('santa-sleigh', f.viewerName, -HALF_W-1, z);
        else if (gift.includes('blizzard') || gift.includes('storm') || gift.includes('bão') || gift.includes('mây')) spawnActor('blizzard', f.viewerName, -HALF_W-1, z);
        else if (gift.includes('penguin') || gift.includes('cánh cụt')) spawnActor('penguin', f.viewerName, -HALF_W-1, z);
        else if (gift.includes('reindeer') || gift.includes('tuần lộc')) spawnActor('reindeer', f.viewerName, -HALF_W-1, z);
        else if (gift.includes('cannon') || gift.includes('súng') || gift.includes('pháo')) spawnActor('snowball-cannon', f.viewerName, x, z);
        else if (gift.includes('elf') || gift.includes('yêu tinh')) spawnActor('elf', f.viewerName, x, z);
        else if (f.kind === 'gift') spawnActor('gift', f.viewerName, x, z);
      }
      if (snap.serverTime !== lastServerTime) {
        lastServerTime = snap.serverTime;
        updateSnowSurface(snap);
      }
    }

    simTime += dtSec;
    particles.update(dtSec, camera, stage.getBufferHeight());

    const targetX = normToX(snap.data.shovel.x);
    const targetZ = normToZ(snap.data.shovel.y);
    shovelGroup.position.x = lerp(shovelGroup.position.x, targetX, 1 - Math.exp(-dtSec * 7));
    shovelGroup.position.z = lerp(shovelGroup.position.z, targetZ, 1 - Math.exp(-dtSec * 7));
    shovelGroup.position.y = 0;
    const moving = Math.abs(shovelGroup.position.x - targetX) + Math.abs(shovelGroup.position.z - targetZ) > 0.01;
    if (moving) {
      shovelGroup.rotation.y = Math.atan2(targetX - shovelGroup.position.x, targetZ - shovelGroup.position.z);
    }
    const active = snap.data.shovel.active;
    const tool = String((snap.data.shovel as any).activeTool || 'shovel');
    toolScoop.visible = tool === 'shovel' || tool === 'scoop' || !tool;
    toolWheel.visible = tool === 'wheelbarrow' || tool === 'cart';
    toolDozer.visible = tool === 'bulldozer' || tool === 'plow' || tool === 'tractor';
    if (!toolScoop.visible && !toolWheel.visible && !toolDozer.visible) toolScoop.visible = true;
    pushPile.visible = active && toolScoop.visible;
    if (pushPile.visible) { pushPile.scale.set(1.35, 0.65 + Math.sin(simTime * 10) * 0.08, 1.1); pushPile.position.z = 1.1 + Math.sin(simTime * 8) * 0.05; }
    (shovelGlow.material as THREE.MeshBasicMaterial).opacity = active ? 0.95 : 0.35;
    shovelMat.emissive.setHex(active ? 0x1d4ed8 : 0x000000);
    shovelMat.emissiveIntensity = active ? 0.45 : 0;

    // Camera follow behind/above shovel (~30deg), keep horizon/houses visible; no yaw
    camLookTarget.set(shovelGroup.position.x * 0.30, 0.8, shovelGroup.position.z * 0.20 - 8);
    camPosTarget.set(shovelGroup.position.x * 0.30, 8.5, shovelGroup.position.z * 0.30 + 16.5);
    camPos.lerp(camPosTarget, 1 - Math.exp(-dtSec * 2.2));
    camLook.lerp(camLookTarget, 1 - Math.exp(-dtSec * 2.5));

    let sx = 0; let sy = 0;
    if (shakeT > 0) {
      shakeT -= dtSec;
      const k = Math.max(0, shakeT) * shake;
      sx = (Math.random() - 0.5) * k;
      sy = (Math.random() - 0.5) * k * 0.5;
    } else {
      shake *= 0.9;
    }
    camera.position.set(camPos.x + sx, camPos.y + sy, camPos.z);
    camera.lookAt(camLook.x, camLook.y, camLook.z);

    for (const st of helperStates.values()) {
      st.x = lerp(st.x, st.tx, 1 - Math.exp(-dtSec * 4));
      st.z = lerp(st.z, st.tz, 1 - Math.exp(-dtSec * 4));
      st.mesh.position.set(st.x, 0, st.z);
      const dx = st.tx - st.x; const dz = st.tz - st.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.001) st.mesh.rotation.y = Math.atan2(dx, dz);
      st.mesh.position.y = Math.sin(simTime * 6 + st.x) * 0.05;
      if (Math.random() < 0.08) emitSnowPuff(st.x, st.z, false);
    }

    if (active && Math.random() < 0.45) {
      emitSnowPuff(shovelGroup.position.x, shovelGroup.position.z, false);
    }

    // Ambient snowfall
    if (Math.random() < 0.35) {
      particles.emit({
        x: (Math.random() - 0.5) * PLAY_W * 1.6,
        y: 10 + Math.random() * 4,
        z: (Math.random() - 0.5) * PLAY_D * 1.6,
        vx: -0.3 + Math.random() * 0.2,
        vy: -1.2 - Math.random() * 0.6,
        vz: 0.1 + Math.random() * 0.2,
        life: 4.5,
        size: 0.12,
        color: 0xffffff,
        endColor: 0xeaf4ff,
        gravity: -0.2,
        drag: 0.2,
        soft: true,
      });
    }

    const inBlizzard = snap.data.blizzardUntil > snap.serverTime;
    if (inBlizzard && Math.random() < 0.9) {
      for (let i = 0; i < 2; i++) {
        particles.emit({
          x: (Math.random() - 0.5) * PLAY_W * 1.8,
          y: 6 + Math.random() * 6,
          z: (Math.random() - 0.5) * PLAY_D * 1.8,
          vx: -2.5 + Math.random() * 0.6,
          vy: -2.2 - Math.random() * 1.2,
          vz: (Math.random() - 0.5) * 0.8,
          life: 1.8,
          size: 0.16,
          color: 0xffffff,
          endColor: 0xdbeafe,
          gravity: -0.4,
          drag: 0.1,
          soft: true,
        });
      }
    }

    // update gift actors
    const simNow = performance.now() / 1000;
    for (let i = actors.length - 1; i >= 0; i--) {
      const a = actors[i];
      if (!a) continue;
      const age = simNow - a.born;
      if (age > a.life) { scene.remove(a.obj); disposeObject3D(a.obj); actors.splice(i,1); continue; }
      a.x += a.vx * dtSec;
      a.z += a.vz * dtSec;
      if (a.x < -HALF_W-3) a.x = -HALF_W-3;
      if (a.x > HALF_W+3) a.x = HALF_W+3;
      a.obj.position.x = a.x;
      a.obj.position.z = a.z;
      if (a.kind.includes('blizzard') || a.kind.includes('storm') || a.kind.includes('cloud') || a.kind.includes('mây') || a.kind.includes('may') || a.kind.includes('bão') || a.kind.includes('bao')) {
        a.obj.position.y = 4.5 + Math.sin(simNow*2 + a.x)*0.2;
      } else {
        a.obj.position.y = Math.max(0, Math.abs(Math.sin(simNow*8 + a.x)) * 0.12);
      }
      if (a.vx*a.vx + a.vz*a.vz > 0.01) a.obj.rotation.y = Math.atan2(a.vx, a.vz);
      if (Math.random() < 0.4) emitSnowPuff(a.x, a.z, false);
      const fade = age > a.life - 0.5 ? (a.life - age) / 0.5 : 1;
      a.obj.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh && m.material) { const mat = m.material as any; if ('opacity' in mat) { mat.transparent = true; mat.opacity = Math.min((mat.userData.baseOpacity ?? mat.opacity ?? 1), clamp01(fade)); } } });
    }

    // chimney smoke (1-2 puffs/sec total across houses)
    if (Math.random() < 0.08 && smokePuffs.length) {
      const src = smokePuffs[Math.floor(Math.random()*smokePuffs.length)];
      if (src) particles.emit({ x: src.x + (Math.random()-0.5)*0.2, y: src.y, z: src.z + (Math.random()-0.5)*0.2, vx:(Math.random()-0.5)*0.15, vy:0.7+Math.random()*0.3, vz:(Math.random()-0.5)*0.15, life:2.2, size:0.28, endSize:0.7, color:0xe8edf2, endColor:0xd5dde5, gravity:-0.05, drag:0.4, alpha:0.55, soft:true });
    }
    // twinkle string lights
    scene.traverse((n)=>{ const m=n as THREE.Mesh; if (m.isMesh && m.userData && typeof m.userData.twinkle==='number' && (m.material as any)?.isMeshBasicMaterial) { const on = (Math.sin(simTime*4 + m.userData.twinkle) + 1) * 0.5; (m.material as THREE.MeshBasicMaterial).opacity = 0.45 + on*0.55; (m.material as THREE.MeshBasicMaterial).transparent = true; } });

    const ctx = labelLayer.begin();
    if (!ctx) { stage.render(); return; }

    // Snow debug mask
    if (debugSnow) {
      const dw = 192; const dh = 108;
      const img = ctx.createImageData(dw, dh);
      const grid = snap.data.grid;
      for (let y = 0; y < dh; y++) {
        for (let x = 0; x < dw; x++) {
          const gx = Math.floor((x / dw) * GRID_W);
          const gy = Math.floor((y / dh) * GRID_H);
          const v = clamp01(grid?.[gy * GRID_W + gx] ?? 1);
          const o = (y * dw + x) * 4;
          img.data[o] = Math.round(v * 255);
          img.data[o + 1] = Math.round(v * 255);
          img.data[o + 2] = Math.round((1 - v) * 80);
          img.data[o + 3] = 200;
        }
      }
      ctx.putImageData(img, 12, 60);
      ctx.strokeStyle = "#fff"; ctx.strokeRect(12, 60, dw, dh);
      ctx.fillStyle = "#fff"; ctx.font = "12px sans-serif"; ctx.fillText("snow mask (white=snow)", 14, 56);
    }

    const sp = labelLayer.project(shovelGroup.position.x, 3.2, shovelGroup.position.z, camera);
    if (sp.visible && snap.data.shovel.ownerName) {
      drawLabelText(ctx, truncate(snap.data.shovel.ownerName, 16), sp.x, sp.y, { font: "800 15px Oswald, sans-serif", color: "#dbeafe", stroke: "rgba(0,0,0,0.75)", strokeWidth: 4 });
    }

    // Labels: only top 3 contributors or helpers activated in last 3s
    const topNames = new Set((snap.leaderboard ?? []).slice(0, 3).map((c) => c.name));
    let labeled = 0;
    for (const h of snap.data.helpers) {
      const recent = (snap.serverTime - h.bornAt) <= 3000;
      const important = topNames.has(h.name) || recent;
      if (!important) continue;
      if (labeled >= 3) break;
      labeled++;
      const x = normToX(h.x);
      const z = normToZ(h.y);
      const p = labelLayer.project(x, 2.4, z, camera);
      if (!p.visible) continue;
      const name = truncate(h.name || h.kind, 10);
      ctx.font = "700 12px Oswald, sans-serif";
      const pw = ctx.measureText(name).width + 14;
      const ph = 20;
      const px = p.x - pw / 2;
      const py = p.y - ph / 2;
      ctx.save();
      roundedRectPath(ctx, px, py, pw, ph, ph / 2);
      ctx.fillStyle = "rgba(15,23,42,0.68)";
      ctx.fill();
      ctx.strokeStyle = "#93c5fd";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      drawLabelText(ctx, name, p.x, p.y + 0.5, { font: "700 12px Oswald, sans-serif", color: "#fff", stroke: "rgba(0,0,0,0.45)", strokeWidth: 2 });
      ctx.restore();
    }
    // Gift actor labels
    for (const a of actors) {
      if (!a.name) continue;
      const p = labelLayer.project(a.obj.position.x, 2.6, a.obj.position.z, camera);
      if (!p.visible) continue;
      drawLabelText(ctx, truncate(a.name, 12), p.x, p.y, { font: "700 11px Oswald, sans-serif", color: "#fde68a", stroke: "rgba(0,0,0,0.75)", strokeWidth: 3 });
    }
    if (hiddenHelperCount > 0) {
      const p = labelLayer.project(-HALF_W + 1.5, 2.2, -HALF_D + 1.2, camera);
      if (p.visible) {
        drawLabelText(ctx, `+${hiddenHelperCount} helper`, p.x, p.y, { font: "700 13px Oswald, sans-serif", color: "#dbeafe", stroke: "rgba(0,0,0,0.7)", strokeWidth: 3 });
      }
    }

    const now = snap.serverTime;
    for (const f of snap.data.floaters) {
      const age = (now - f.bornAt) / 1200;
      if (age < 0 || age > 1) continue;
      const x = normToX(clamp01(f.x));
      const z = normToZ(clamp01(f.y));
      const p = labelLayer.project(x, 1.5 + age * 1.8, z, camera);
      if (!p.visible) continue;
      const alpha = age > 0.7 ? clamp01((1 - age) / 0.3) : 1;
      drawLabelText(ctx, f.text, p.x, p.y, { font: "900 18px Oswald, sans-serif", color: f.color || "#ffffff", stroke: "rgba(0,0,0,0.75)", strokeWidth: 4, alpha });
    }

    stage.render();
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const st of helperStates.values()) { scene.remove(st.mesh); disposeObject3D(st.mesh); }
    helperStates.clear();
    for (const o of ownedObjs) { scene.remove(o); disposeObject3D(o); }
    scene.remove(base); scene.remove(path); scene.remove(snowMesh); scene.remove(bank); scene.remove(shovelGroup); scene.remove(sky);
    scene.remove(particles.group);
    particles.dispose();
    snowTex.dispose();
    stoneTex.dispose();
    for (const m of ownedMats) disposeMaterial(m);
    for (const g of ownedGeoms) g.dispose();
    labelLayer.dispose();
    lighting.dispose?.();
    warmLightA.dispose(); warmLightB.dispose(); warmLightC.dispose();
  };

  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();

  const screenToField = (clientX: number, clientY: number, rect: DOMRect) => {
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const hit = raycaster.ray.intersectPlane(groundPlane, hitPoint);
    if (!hit) return null;
    const x = hitPoint.x / PLAY_W + 0.5;
    const y = hitPoint.z / PLAY_D + 0.5;
    // allow a tiny margin so edge feels reachable
    if (x < -0.02 || x > 1.02 || y < -0.02 || y > 1.02) return null;
    return { x: clamp01(x), y: clamp01(y) };
  };

  return { update, dispose, getParticleCount: () => particles.liveCount, screenToField };
};
