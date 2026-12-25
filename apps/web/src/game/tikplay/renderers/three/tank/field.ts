import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { ThreeStage } from "../ThreeStage";
import { loadFbx } from "../shared/assets";
import { disposeMaterial } from "../shared/dispose";
import { InstancedPool } from "../shared/InstancedPool";
import { clamp01 } from "../interpolate";
import { FIELD_LENGTH, FIELD_WIDTH } from "./constants";
import { createAdTexture, createBackdropTexture, createPitchTexture, type AdBoardKind } from "./textures";

/**
 * Sân vận động Tank Clash 3D.
 * - Ưu tiên `soccer_field.fbx` (FBXLoader): gộp lưới theo material, chuẩn hoá đúng sân 64×36 Three
 *   (tâm sân = tâm world; 1 world px = 0.05 Three), thay vật liệu toy-like bão hoà.
 * - FBX thiếu/lỗi → sân procedural (mặt cỏ + khán đài bậc + khung thành) với texture 2048px có vạch kẻ.
 * - Khán giả InstancedMesh (2 draw call: thân + đầu) nhảy theo `excitement`.
 * - 3 biển quảng cáo LED: TANK CLASH / JOIN THE BATTLE / TIKPLAY.
 */

export interface StadiumBuild {
  usedFbx: boolean;
  crowdCount: number;
  /** Cao độ mặt cỏ (Three units): FBX ~0.105, procedural = 0. */
  groundY: number;
  update(dtSec: number, simTime: number, excitement: number): void;
  dispose(): void;
}

type BucketKey = "grass" | "lines" | "goalFrame" | "net" | "standFrame" | "standTrim";

interface Bucket {
  pos: number[];
  norm: number[];
}

const BUCKET_KEYS: BucketKey[] = ["grass", "lines", "goalFrame", "net", "standFrame", "standTrim"];

const createBuckets = (): Record<BucketKey, Bucket> => ({
  grass: { pos: [], norm: [] },
  lines: { pos: [], norm: [] },
  goalFrame: { pos: [], norm: [] },
  net: { pos: [], norm: [] },
  standFrame: { pos: [], norm: [] },
  standTrim: { pos: [], norm: [] },
});

const classify = (meshName: string, materialName: string): BucketKey => {
  const mat = materialName.toLowerCase();
  if (/goal/i.test(meshName)) return mat.includes("net") ? "net" : "goalFrame";
  if (/bleacher|stand/i.test(meshName)) {
    return mat.includes("metal.003") || mat.includes("seat") || mat.includes("trim") ? "standTrim" : "standFrame";
  }
  if (mat.includes("green") || mat.includes("grass")) return "grass";
  if (mat.includes("line") || mat.includes("white")) return "lines";
  return "grass";
};

const buildGeometryFromBucket = (bucket: Bucket, withUv: boolean): THREE.BufferGeometry | null => {
  const vertices = bucket.pos.length / 3;
  if (vertices === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(bucket.pos, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(bucket.norm, 3));
  if (withUv) {
    const uv = new Float32Array(vertices * 2);
    for (let i = 0; i < vertices; i += 1) {
      const x = bucket.pos[i * 3] ?? 0;
      const z = bucket.pos[i * 3 + 2] ?? 0;
      uv[i * 2] = (x + FIELD_LENGTH / 2) / FIELD_LENGTH;
      uv[i * 2 + 1] = (z + FIELD_WIDTH / 2) / FIELD_WIDTH;
    }
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
};

// ---------------------------------------------------------------------------
// Khán giả
// ---------------------------------------------------------------------------

const SHIRT_COLORS = [
  0xef4444, 0xff8c1a, 0xffd23f, 0x3ddc84, 0x22d3ee, 0x38bdf8, 0x3b82f6, 0x8b5cf6, 0xa855f7, 0xff6fb5, 0xfb7185, 0xfde047,
  0x84cc16, 0x5eead4,
];
const SKIN_COLORS = [0xf8d5b5, 0xeab38c, 0xd99a6c, 0xb97a52, 0x8d5a3b, 0xffe0bd];

interface Seat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  phase: number;
  speed: number;
  amp: number;
  color: THREE.Color;
  skin: THREE.Color;
}

const createSeats = (standBoxes: THREE.Box3[]): Seat[] => {
  let seed = 0x51a7c0de;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const seats: Seat[] = [];
  for (const box of standBoxes) {
    const width = box.max.x - box.min.x;
    const depth = box.max.z - box.min.z;
    const height = box.max.y - box.min.y;
    if (width < 2 || depth < 0.4) continue;
    const side = (box.min.z + box.max.z) / 2 >= 0 ? 1 : -1;
    const nearZ = side > 0 ? box.min.z + depth * 0.2 : box.max.z - depth * 0.2;
    const farZ = side > 0 ? box.max.z - depth * 0.14 : box.min.z + depth * 0.14;
    const rows = 4;
    const cols = Math.max(6, Math.min(26, Math.floor(width / 0.46)));
    for (let r = 0; r < rows; r += 1) {
      const t = rows > 1 ? r / (rows - 1) : 0;
      const z = nearZ + (farZ - nearZ) * t;
      const y = box.min.y + height * (0.26 + 0.62 * t);
      for (let c = 0; c < cols; c += 1) {
        const x = box.min.x + ((c + 0.5) / cols) * width + (random() - 0.5) * 0.12;
        const shirt = SHIRT_COLORS[Math.floor(random() * SHIRT_COLORS.length)] ?? 0xef4444;
        const skin = SKIN_COLORS[Math.floor(random() * SKIN_COLORS.length)] ?? 0xf8d5b5;
        seats.push({
          x,
          y: y + (random() - 0.5) * 0.05,
          z: z + (random() - 0.5) * 0.08,
          yaw: (random() - 0.5) * 0.55,
          scale: 0.86 + random() * 0.3,
          phase: random() * Math.PI * 2,
          speed: 0.75 + random() * 0.55,
          amp: 0.75 + random() * 0.55,
          color: new THREE.Color(shirt),
          skin: new THREE.Color(skin),
        });
      }
    }
  }
  return seats;
};

// ---------------------------------------------------------------------------
// Sân procedural (fallback khi FBX lỗi)
// ---------------------------------------------------------------------------

const makeBox = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(x, y, z);
  return geometry;
};

const mergeAndDispose = (geometries: THREE.BufferGeometry[]): THREE.BufferGeometry | null => {
  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();
  return merged;
};

// ---------------------------------------------------------------------------
// Builder chính
// ---------------------------------------------------------------------------

interface AdBoardSpec {
  kind: AdBoardKind;
  x: number;
  width: number;
  height: number;
  z: number;
  y: number;
}

const AD_BOARDS: AdBoardSpec[] = [
  { kind: "tank", x: -17.6, width: 12.4, height: 2.2, z: -19.55, y: 1.1 },
  { kind: "join", x: 0, width: 15.4, height: 2.2, z: -19.6, y: 1.1 },
  { kind: "tikplay", x: 17.6, width: 12.4, height: 2.2, z: -19.55, y: 1.1 },
];

export const buildStadium = async (stage: ThreeStage): Promise<StadiumBuild> => {
  const scene = stage.scene;
  const group = new THREE.Group();
  group.name = "tank-stadium";
  scene.add(group);

  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];
  const anisotropy = Math.min(8, stage.renderer.capabilities.getMaxAnisotropy());

  const backdropTexture = createBackdropTexture();
  scene.background = backdropTexture;
  const fog = new THREE.Fog(0x0b1734, 125, 250);
  scene.fog = fog;

  let usedFbx = false;
  let groundY = 0;
  const standBoxes: THREE.Box3[] = [];

  // ------------------------------------------------------------ 1. Sân cỏ + khán đài
  const buildFromFbx = async (): Promise<void> => {
    const fbx = await loadFbx("tank/soccer_field.fbx");
    fbx.updateMatrixWorld(true);

    const leafMeshes: THREE.Mesh[] = [];
    let pitchBox: THREE.Box3 | null = null;
    fbx.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      leafMeshes.push(mesh);
      if (/^Soccer_Field/.test(mesh.name)) {
        mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox?.clone();
        if (box) {
          box.applyMatrix4(mesh.matrixWorld);
          pitchBox = pitchBox ? pitchBox.union(box) : box;
        }
      }
    });
    if (!pitchBox || leafMeshes.length === 0) throw new Error("FBX sân không có lưới hợp lệ");

    const box: THREE.Box3 = pitchBox;
    const lengthX = box.max.x - box.min.x;
    const widthZ = box.max.z - box.min.z;
    if (lengthX <= 0 || widthZ <= 0) throw new Error("FBX sân không có kích thước");
    // Sân trong FBX dài ~2438 đơn vị (không phải 1280) → scale theo đúng khung 64×36 Three.
    const sx = FIELD_LENGTH / lengthX;
    const sz = FIELD_WIDTH / widthZ;
    const sy = (sx + sz) / 2;
    const cx = (box.max.x + box.min.x) / 2;
    const cz = (box.max.z + box.min.z) / 2;
    const bake = new THREE.Matrix4().makeScale(sx, sy, sz).multiply(new THREE.Matrix4().makeTranslation(-cx, 0, -cz));

    const buckets = createBuckets();
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (const mesh of leafMeshes) {
      const geometry = mesh.geometry;
      const posAttr = geometry.attributes.position;
      if (!posAttr) continue;
      const normAttr = geometry.attributes.normal;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const matrix = new THREE.Matrix4().multiplyMatrices(bake, mesh.matrixWorld);
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
      const index = geometry.index;
      const total = index ? index.count : posAttr.count;
      const groups = geometry.groups.length > 0 ? geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];
      const isBleacher = /bleacher/i.test(mesh.name);
      const meshBox = new THREE.Box3();

      for (const groupDef of groups) {
        const material = materials[groupDef.materialIndex ?? 0] ?? materials[0];
        const bucket = buckets[classify(mesh.name, material?.name ?? "")];
        const start = Math.max(0, groupDef.start);
        const end = Math.min(total, groupDef.start + groupDef.count);
        for (let i = start; i < end; i += 3) {
          for (let k = 0; k < 3; k += 1) {
            const vertexIndex = index ? index.getX(i + k) : i + k;
            v.fromBufferAttribute(posAttr, vertexIndex).applyMatrix4(matrix);
            bucket.pos.push(v.x, v.y, v.z);
            if (isBleacher) meshBox.expandByPoint(v);
            if (normAttr) n.fromBufferAttribute(normAttr, vertexIndex).applyMatrix3(normalMatrix).normalize();
            else n.set(0, 1, 0);
            bucket.norm.push(n.x, n.y, n.z);
          }
        }
      }
      if (isBleacher && !meshBox.isEmpty()) standBoxes.push(meshBox);
    }

    const hasLineGeometry = buckets.lines.pos.length / 9 >= 12;
    // Mặt cỏ trong FBX nằm ở y ≈ 4.09 (thang gốc) → sau bake ≈ 0.105; lấy đúng đỉnh cỏ
    // làm cao độ mặt sân để xe, vòng xung kích, hố đen không bị chìm dưới cỏ.
    let grassTop = 0;
    for (let i = 1; i < buckets.grass.pos.length; i += 3) {
      const py = buckets.grass.pos[i] ?? 0;
      if (py > grassTop) grassTop = py;
    }
    groundY = grassTop;
    const grassTexture = createPitchTexture({ withLines: !hasLineGeometry, anisotropy });
    ownedTextures.push(grassTexture);
    const materials: Record<BucketKey, THREE.Material> = {
      grass: new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 0.88, metalness: 0.02, flatShading: true }),
      lines: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.55,
        metalness: 0.0,
        emissive: 0xffffff,
        emissiveIntensity: 0.14,
        flatShading: true,
      }),
      goalFrame: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5, metalness: 0.12, flatShading: true }),
      net: new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        roughness: 0.8,
        metalness: 0,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
        flatShading: true,
      }),
      standFrame: new THREE.MeshStandardMaterial({ color: 0x27345f, roughness: 0.62, metalness: 0.22, flatShading: true }),
      standTrim: new THREE.MeshStandardMaterial({ color: 0x4259a4, roughness: 0.58, metalness: 0.16, flatShading: true }),
    };
    for (const key of BUCKET_KEYS) {
      ownedMaterials.push(materials[key]);
      const geometry = buildGeometryFromBucket(buckets[key], key === "grass");
      if (!geometry) continue;
      ownedGeometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, materials[key]);
      mesh.name = `stadium-${key}`;
      mesh.castShadow = key === "standFrame" || key === "standTrim" || key === "goalFrame";
      mesh.receiveShadow = key === "grass" || key === "lines" || key === "standFrame" || key === "standTrim" || key === "goalFrame";
      if (key === "net") mesh.renderOrder = 1;
      group.add(mesh);
    }
    usedFbx = true;
  };

  const buildProcedural = (): void => {
    const apronGeom = new THREE.PlaneGeometry(150, 110);
    apronGeom.rotateX(-Math.PI / 2);
    apronGeom.translate(0, -0.08, 0);
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x0c1b33, roughness: 0.95, metalness: 0.0 });
    ownedGeometries.push(apronGeom);
    ownedMaterials.push(apronMat);
    const apron = new THREE.Mesh(apronGeom, apronMat);
    apron.name = "stadium-apron";
    apron.receiveShadow = true;
    group.add(apron);

    const pitchTexture = createPitchTexture({ withLines: true, anisotropy });
    ownedTextures.push(pitchTexture);
    const grassMat = new THREE.MeshStandardMaterial({ map: pitchTexture, roughness: 0.88, metalness: 0.02 });
    ownedMaterials.push(grassMat);
    const grassGeom = new THREE.PlaneGeometry(FIELD_LENGTH, FIELD_WIDTH);
    grassGeom.rotateX(-Math.PI / 2);
    grassGeom.translate(0, 0, 0);
    ownedGeometries.push(grassGeom);
    const grass = new THREE.Mesh(grassGeom, grassMat);
    grass.name = "stadium-procedural-grass";
    grass.receiveShadow = true;
    group.add(grass);

    // Khung thành 2 bên.
    const goalParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1] as const) {
      const gx = side * (FIELD_LENGTH / 2 - 0.9);
      const post = 0.2;
      goalParts.push(makeBox(post, 2.1, post, gx, 1.05, -2.5), makeBox(post, 2.1, post, gx, 1.05, 2.5));
      goalParts.push(makeBox(post, post, 5.2, gx, 2.1, 0));
      goalParts.push(makeBox(post * 0.7, 1.1, post * 0.7, gx - side * 1.2, 0.55, -2.5), makeBox(post * 0.7, 1.1, post * 0.7, gx - side * 1.2, 0.55, 2.5));
      goalParts.push(makeBox(post * 0.7, post * 0.7, 5.2, gx - side * 1.2, 1.1, 0));
    }
    const goalMerged = mergeAndDispose(goalParts);
    if (goalMerged) {
      ownedGeometries.push(goalMerged);
      const goalMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5, metalness: 0.12, flatShading: true });
      ownedMaterials.push(goalMat);
      const goalMesh = new THREE.Mesh(goalMerged, goalMat);
      goalMesh.name = "stadium-procedural-goals";
      goalMesh.castShadow = true;
      goalMesh.receiveShadow = true;
      group.add(goalMesh);
    }

    // Khán đài bậc hai bên sân.
    const standParts: THREE.BufferGeometry[] = [];
    const trimParts: THREE.BufferGeometry[] = [];
    const standCenters = [-21.3, -7.1, 7.1, 21.3];
    for (const side of [-1, 1] as const) {
      for (const centerX of standCenters) {
        const standBox = new THREE.Box3();
        for (let row = 0; row < 4; row += 1) {
          const h = 0.46 * (row + 1);
          const z = side * (20.9 + row * 0.95);
          standParts.push(makeBox(13.4, h, 0.98, centerX, h / 2, z));
          const boxMin = new THREE.Vector3(centerX - 6.7, 0, Math.min(z - 0.5, z + 0.5));
          const boxMax = new THREE.Vector3(centerX + 6.7, 1.84, Math.max(z - 0.5, z + 0.5));
          standBox.union(new THREE.Box3(boxMin, boxMax));
        }
        trimParts.push(makeBox(13.6, 0.16, 0.2, centerX, 2.32, side * 24.35));
        standBoxes.push(standBox);
      }
    }
    const standsMerged = mergeAndDispose(standParts);
    if (standsMerged) {
      ownedGeometries.push(standsMerged);
      const standMat = new THREE.MeshStandardMaterial({ color: 0x27345f, roughness: 0.62, metalness: 0.22, flatShading: true });
      ownedMaterials.push(standMat);
      const standMesh = new THREE.Mesh(standsMerged, standMat);
      standMesh.name = "stadium-procedural-stands";
      standMesh.castShadow = true;
      standMesh.receiveShadow = true;
      group.add(standMesh);
    }
    const trimMerged = mergeAndDispose(trimParts);
    if (trimMerged) {
      ownedGeometries.push(trimMerged);
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.55, metalness: 0.18, flatShading: true });
      ownedMaterials.push(trimMat);
      const trimMesh = new THREE.Mesh(trimMerged, trimMat);
      trimMesh.name = "stadium-procedural-trim";
      trimMesh.castShadow = true;
      trimMesh.receiveShadow = true;
      group.add(trimMesh);
    }
  };

  try {
    await buildFromFbx();
  } catch {
    // Dọn phần đã thêm (nếu có) rồi dựng sân procedural.
    for (const geometry of ownedGeometries) geometry.dispose();
    for (const material of ownedMaterials) disposeMaterial(material);
    for (const texture of ownedTextures) texture.dispose();
    ownedGeometries.length = 0;
    ownedMaterials.length = 0;
    ownedTextures.length = 0;
    for (const child of [...group.children]) group.remove(child);
    standBoxes.length = 0;
    usedFbx = false;
    groundY = 0;
    buildProcedural();
  }

  // ------------------------------------------------------------ 2. Biển quảng cáo LED
  for (const spec of AD_BOARDS) {
    const texture = createAdTexture(spec.kind, anisotropy);
    ownedTextures.push(texture);
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      emissive: 0xffffff,
      emissiveMap: texture,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      metalness: 0.0,
    });
    ownedMaterials.push(material);
    const geometry = new THREE.PlaneGeometry(spec.width, spec.height);
    ownedGeometries.push(geometry);
    const board = new THREE.Mesh(geometry, material);
    board.name = `ad-${spec.kind}`;
    board.position.set(spec.x, spec.y, spec.z);
    board.rotation.x = -0.14;
    board.castShadow = false;
    board.receiveShadow = false;
    group.add(board);
  }

  // ------------------------------------------------------------ 3. Khán giả (InstancedMesh)
  const seats = createSeats(standBoxes);
  let bodyPool: InstancedPool | null = null;
  let headPool: InstancedPool | null = null;
  if (seats.length > 0) {
    const bodyGeometry = new THREE.CapsuleGeometry(0.14, 0.2, 3, 6);
    bodyGeometry.translate(0, 0.24, 0);
    const bodyMaterial = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.04, flatShading: true });
    bodyPool = new InstancedPool({
      geometry: bodyGeometry,
      material: bodyMaterial,
      capacity: seats.length,
      useColor: true,
      castShadow: false,
      receiveShadow: false,
      ownsResources: true,
      name: "crowd-bodies",
    });
    group.add(bodyPool.mesh);

    const headGeometry = new THREE.IcosahedronGeometry(0.115, 1);
    headGeometry.translate(0, 0.58, 0);
    const headMaterial = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.02, flatShading: true });
    headPool = new InstancedPool({
      geometry: headGeometry,
      material: headMaterial,
      capacity: seats.length,
      useColor: true,
      castShadow: false,
      receiveShadow: false,
      ownsResources: true,
      name: "crowd-heads",
    });
    group.add(headPool.mesh);
  }

  const dummy = new THREE.Object3D();
  let disposed = false;

  const update = (_dtSec: number, simTime: number, excitement: number): void => {
    if (disposed || !bodyPool || !headPool || seats.length === 0) return;
    const ex = clamp01(excitement);
    bodyPool.begin();
    headPool.begin();
    for (const seat of seats) {
      const bounce =
        ex > 0.03 ? Math.abs(Math.sin(simTime * seat.speed * (4.5 + ex * 7) + seat.phase)) * (0.04 + ex * 0.52) * seat.amp : 0;
      dummy.position.set(seat.x, seat.y + bounce, seat.z);
      dummy.rotation.set(0, seat.yaw, Math.sin(simTime * seat.speed * 2 + seat.phase) * 0.07 * ex);
      dummy.scale.set(seat.scale, seat.scale * (1 + bounce * 0.25), seat.scale);
      dummy.updateMatrix();
      bodyPool.pushMatrix(dummy.matrix, seat.color);
      headPool.pushMatrix(dummy.matrix, seat.skin);
    }
    bodyPool.end();
    headPool.end();
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    bodyPool?.dispose();
    headPool?.dispose();
    bodyPool = null;
    headPool = null;
    for (const geometry of ownedGeometries) geometry.dispose();
    for (const material of ownedMaterials) disposeMaterial(material);
    for (const texture of ownedTextures) texture.dispose();
    ownedGeometries.length = 0;
    ownedMaterials.length = 0;
    ownedTextures.length = 0;
    group.removeFromParent();
    group.clear();
    if (scene.background === backdropTexture) scene.background = new THREE.Color(0x0a1220);
    if (scene.fog === fog) scene.fog = null;
    backdropTexture.dispose();
  };

  return { usedFbx, crowdCount: seats.length, groundY, update, dispose };
};
