import * as THREE from "three";

/** Giải phóng texture (an toàn nếu null/undefined hoặc đã dispose). */
export const disposeTexture = (texture: THREE.Texture | null | undefined): void => {
  if (!texture) return;
  texture.dispose();
};

const isTexture = (value: unknown): value is THREE.Texture =>
  typeof value === "object" && value !== null && (value as { isTexture?: unknown }).isTexture === true;

/**
 * Giải phóng một material và toàn bộ texture gắn trực tiếp trên các thuộc tính của nó
 * (map, normalMap, roughnessMap, emissiveMap...).
 */
export const disposeMaterial = (material: THREE.Material | THREE.Material[] | null | undefined): void => {
  if (!material) return;
  if (Array.isArray(material)) {
    for (const item of material) disposeMaterial(item);
    return;
  }
  const record = material as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const value = record[key];
    if (isTexture(value)) disposeTexture(value);
  }
  material.dispose();
};

/**
 * Giải phóng geometry + material (và texture) của mọi mesh trong cây, gỡ khỏi parent.
 * Lưu ý: nếu nhiều mesh dùng chung geometry/material thì dispose lặp lại vẫn an toàn,
 * nhưng chỉ nên gọi khi không còn mesh nào khác đang dùng tài nguyên đó.
 */
export const disposeObject3D = (root: THREE.Object3D | null | undefined): void => {
  if (!root) return;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      if (mesh.material) disposeMaterial(mesh.material);
      if ((node as THREE.InstancedMesh).isInstancedMesh) (node as THREE.InstancedMesh).dispose();
    } else if ((node as THREE.Points).isPoints) {
      (node as THREE.Points).geometry?.dispose();
      const material = (node as THREE.Points).material;
      if (material) disposeMaterial(material);
    } else if ((node as THREE.Line).isLine) {
      const line = node as THREE.Line;
      line.geometry?.dispose();
      if (line.material) disposeMaterial(line.material);
    }
  });
  root.removeFromParent();
  root.clear();
};
