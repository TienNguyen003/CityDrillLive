import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { loadGltf } from "../shared/assets";
import { disposeMaterial, disposeTexture } from "../shared/dispose";
import { InstancedPool } from "../shared/InstancedPool";
import { createTintableTexture } from "./textures";

/**
 * Mô hình xe tăng Tank Clash 3D (2 InstancedMesh: thân + tháp pháo).
 *
 * - Ưu tiên `tank/tank-clash/ArmTank.gltf` (GLTFLoader): tách geometry thân (`Base`) và
 *   tháp pháo (`Barrel`, nòng hướng +Z) khỏi template, bỏ skinning attribute.
 * - Texture palette gốc được chuyển thành texture xám sáng "tintable" để nhân `instanceColor`
 *   theo màu từng người chơi (giữ chi tiết UV).
 * - glTF thiếu/lỗi → geometry procedural chunky (vẫn cùng 2 pool, cùng kích thước).
 * - Pool không sở hữu tài nguyên; `TankModel.dispose()` giải phóng geometry/material/texture.
 */

export interface TankModel {
  usedGltf: boolean;
  hullPool: InstancedPool;
  turretPool: InstancedPool;
  dispose(): void;
}

const cleanGeometry = (source: THREE.BufferGeometry): THREE.BufferGeometry | null => {
  const position = source.getAttribute("position");
  if (!position || position.count === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", position.clone());
  const normal = source.getAttribute("normal");
  if (normal) geometry.setAttribute("normal", normal.clone());
  const uv = source.getAttribute("uv");
  if (uv) geometry.setAttribute("uv", uv.clone());
  if (source.index) geometry.setIndex(source.index.clone());
  if (!normal) geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
};

const mergeParts = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry | null => {
  if (parts.length === 0) return null;
  // mergeGeometries yêu cầu cùng bộ attribute + cùng kiểu index.
  const normalized = parts.map((part) => {
    const geometry = part.index ? part : part.toNonIndexed();
    return geometry;
  });
  const merged = mergeGeometries(normalized, false);
  for (const part of parts) part.dispose();
  for (const geometry of normalized) if (!parts.includes(geometry)) geometry.dispose();
  if (merged) {
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
  }
  return merged;
};

/** Xe tăng procedural dự phòng: thân hộp + xích, tháp pháo vòm + nòng. Kích thước ~0.5×0.6 đơn vị model. */
const buildFallbackGeometry = (): { hull: THREE.BufferGeometry; turret: THREE.BufferGeometry } | null => {
  const hullParts: THREE.BufferGeometry[] = [];
  const chassis = new THREE.BoxGeometry(0.4, 0.15, 0.5);
  chassis.translate(0, 0.095, 0);
  hullParts.push(chassis);
  for (const side of [-1, 1] as const) {
    const track = new THREE.BoxGeometry(0.1, 0.18, 0.58);
    track.translate(side * 0.2, 0.09, 0);
    hullParts.push(track);
    const fender = new THREE.BoxGeometry(0.12, 0.04, 0.6);
    fender.translate(side * 0.2, 0.19, 0);
    hullParts.push(fender);
  }
  const turretParts: THREE.BufferGeometry[] = [];
  const dome = new THREE.CylinderGeometry(0.15, 0.17, 0.12, 10);
  dome.translate(0, 0.25, 0);
  turretParts.push(dome);
  const hatch = new THREE.SphereGeometry(0.075, 8, 6);
  hatch.translate(-0.04, 0.325, -0.02);
  turretParts.push(hatch);
  const barrel = new THREE.BoxGeometry(0.075, 0.075, 0.44);
  barrel.translate(0, 0.27, 0.25);
  turretParts.push(barrel);
  const muzzle = new THREE.CylinderGeometry(0.058, 0.058, 0.09, 8);
  muzzle.rotateX(Math.PI / 2);
  muzzle.translate(0, 0.27, 0.48);
  turretParts.push(muzzle);

  const hull = mergeParts(hullParts);
  const turret = mergeParts(turretParts);
  if (!hull || !turret) {
    hull?.dispose();
    turret?.dispose();
    for (const part of hullParts) part.dispose();
    for (const part of turretParts) part.dispose();
    return null;
  }
  return { hull, turret };
};

export const buildTankModel = async (scene: THREE.Scene, capacity: number): Promise<TankModel> => {
  let hullGeometry: THREE.BufferGeometry | null = null;
  let turretGeometry: THREE.BufferGeometry | null = null;
  let tintable: THREE.CanvasTexture | null = null;
  let usedGltf = false;

  try {
    const gltf = await loadGltf("tank/tank-clash/ArmTank.gltf");
    const meshes: THREE.Mesh[] = [];
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) meshes.push(mesh);
    });
    let sourceMap: THREE.Texture | null = null;
    for (const mesh of meshes) {
      const geometry = cleanGeometry(mesh.geometry);
      if (!geometry) continue;
      const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (!sourceMap) {
        const map = (material as THREE.MeshStandardMaterial | undefined)?.map;
        if (map) sourceMap = map;
      }
      const name = mesh.name.toLowerCase();
      let isTurret: boolean;
      if (/barrel|turret|gun/.test(name)) isTurret = true;
      else if (/base|hull|body|chassis/.test(name)) isTurret = false;
      else isTurret = (geometry.boundingBox?.max.y ?? 0) > 0.25;

      if (isTurret) {
        if (!turretGeometry) turretGeometry = geometry;
        else geometry.dispose();
      } else if (!hullGeometry) {
        hullGeometry = geometry;
      } else {
        geometry.dispose();
      }
    }
    if (hullGeometry && turretGeometry) {
      tintable = createTintableTexture(sourceMap);
      usedGltf = true;
    } else {
      hullGeometry?.dispose();
      turretGeometry?.dispose();
      hullGeometry = null;
      turretGeometry = null;
    }
  } catch {
    hullGeometry?.dispose();
    turretGeometry?.dispose();
    hullGeometry = null;
    turretGeometry = null;
    tintable?.dispose();
    tintable = null;
    usedGltf = false;
  }

  if (!hullGeometry || !turretGeometry) {
    const fallback = buildFallbackGeometry();
    if (!fallback) throw new Error("Không dựng được mô hình xe tăng");
    hullGeometry = fallback.hull;
    turretGeometry = fallback.turret;
  }

  const material = new THREE.MeshStandardMaterial({
    map: tintable,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.12,
    flatShading: true,
  });

  const hullPool = new InstancedPool({
    geometry: hullGeometry,
    material,
    capacity,
    useColor: true,
    castShadow: true,
    receiveShadow: true,
    ownsResources: false,
    name: "tanks-hull",
  });
  const turretPool = new InstancedPool({
    geometry: turretGeometry,
    material,
    capacity,
    useColor: true,
    castShadow: true,
    receiveShadow: true,
    ownsResources: false,
    name: "tanks-turret",
  });
  scene.add(hullPool.mesh, turretPool.mesh);

  let disposed = false;
  return {
    usedGltf,
    hullPool,
    turretPool,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      hullPool.dispose();
      turretPool.dispose();
      hullGeometry?.dispose();
      turretGeometry?.dispose();
      disposeMaterial(material);
      disposeTexture(tintable);
      hullGeometry = null;
      turretGeometry = null;
      tintable = null;
    },
  };
};
