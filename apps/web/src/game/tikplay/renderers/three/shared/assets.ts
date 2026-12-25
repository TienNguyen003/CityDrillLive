import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { disposeObject3D, disposeTexture } from "./dispose";

/**
 * Tải tài nguyên 3D của TikPlay từ `public/assets/tikplay/` (đã copy ở bước 0).
 * Mỗi file chỉ parse 1 lần; các renderer gọi `clearAssetCache()` khi unmount để giải phóng.
 */

function assetRoot(): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base.endsWith("/") ? base : `${base}/`}assets/tikplay/`;
}

/** Đường dẫn tương đối tính từ `assets/tikplay/` (vd: "blox/glb/vehicle-racer.glb"). */
export const assetUrl = (path: string): string => `${assetRoot()}${path.replace(/^\/+/, "")}`;

const gltfCache = new Map<string, Promise<GLTF>>();
const fbxCache = new Map<string, Promise<THREE.Group>>();
const objCache = new Map<string, Promise<THREE.Group>>();
const textureCache = new Map<string, Promise<THREE.Texture>>();

const loadCached = <T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> => {
  const existing = cache.get(key);
  if (existing) return existing;
  let promise: Promise<T>;
  promise = load().catch((error: unknown) => {
    if (cache.get(key) === promise) cache.delete(key);
    throw error;
  });
  cache.set(key, promise);
  return promise;
};

const gltfLoader = new GLTFLoader();
const fbxLoader = new FBXLoader();
const objLoader = new OBJLoader();
const textureLoader = new THREE.TextureLoader();

/** Tải GLTF/GLB (cache theo đường dẫn). Trả về template - dùng `cloneObject3D` khi cần nhiều bản. */
export const loadGltf = (path: string): Promise<GLTF> => {
  const url = assetUrl(path);
  return loadCached(gltfCache, url, () => gltfLoader.loadAsync(url));
};

/** Tải FBX (cache theo đường dẫn). */
export const loadFbx = (path: string): Promise<THREE.Group> => {
  const url = assetUrl(path);
  return loadCached(fbxCache, url, () => fbxLoader.loadAsync(url));
};

/** Tải OBJ (cache theo đường dẫn). */
export const loadObj = (path: string): Promise<THREE.Group> => {
  const url = assetUrl(path);
  return loadCached(objCache, url, () => objLoader.loadAsync(url));
};

export interface LoadTextureOptions {
  /** Mặc định "srgb" cho texture màu; dùng "linear" cho roughness/metalness/height. */
  colorSpace?: "srgb" | "linear" | "none";
  flipY?: boolean;
  wrap?: THREE.Wrapping;
  repeat?: [number, number];
}

export const loadTexture = (path: string, options: LoadTextureOptions = {}): Promise<THREE.Texture> => {
  const colorSpace = options.colorSpace ?? "srgb";
  const flipY = options.flipY ?? true;
  const wrap = options.wrap ?? THREE.ClampToEdgeWrapping;
  const repeat = options.repeat ?? [1, 1];
  const url = assetUrl(path);
  const key = `tex:${url}:${colorSpace}:${flipY}:${wrap}:${repeat[0]}x${repeat[1]}`;
  return loadCached(textureCache, key, async () => {
    const texture = await textureLoader.loadAsync(url);
    texture.colorSpace =
      colorSpace === "srgb" ? THREE.SRGBColorSpace : colorSpace === "linear" ? THREE.LinearSRGBColorSpace : THREE.NoColorSpace;
    texture.flipY = flipY;
    texture.wrapS = wrap;
    texture.wrapT = wrap;
    texture.repeat.set(repeat[0], repeat[1]);
    texture.needsUpdate = true;
    return texture;
  });
};

/**
 * Nhân bản một cây Object3D. Mặc định clone cả material (texture vẫn dùng chung với template)
 * để có thể đổi màu/tint từng bản mà không ảnh hưởng bản khác. Geometry dùng chung.
 */
export const cloneObject3D = (source: THREE.Object3D, options: { cloneMaterials?: boolean } = {}): THREE.Object3D => {
  const copy = source.clone(true);
  if (options.cloneMaterials ?? true) {
    copy.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (Array.isArray(mesh.material)) mesh.material = mesh.material.map((material) => material.clone());
      else if (mesh.material) mesh.material = mesh.material.clone();
    });
  }
  return copy;
};

/** Bật castShadow/receiveShadow cho toàn bộ mesh con. */
export const enableShadows = (root: THREE.Object3D, cast = true, receive = true): void => {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
  });
};

/** Giải phóng tài nguyên một GLTF đã load. */
export const disposeGltf = (gltf: GLTF): void => {
  disposeObject3D(gltf.scene);
};

/**
 * Giải phóng và xoá toàn bộ cache tài nguyên. Chỉ gọi khi không còn renderer nào đang dùng
 * template/clone từ cache (thường gọi trong cleanup của game renderer).
 */
export const clearAssetCache = (): Promise<void> => {
  const pending: Array<Promise<unknown>> = [];
  for (const promise of gltfCache.values()) {
    pending.push(promise.then((gltf) => disposeObject3D(gltf.scene)).catch(() => undefined));
  }
  for (const promise of fbxCache.values()) {
    pending.push(promise.then((object) => disposeObject3D(object)).catch(() => undefined));
  }
  for (const promise of objCache.values()) {
    pending.push(promise.then((object) => disposeObject3D(object)).catch(() => undefined));
  }
  for (const promise of textureCache.values()) {
    pending.push(promise.then((texture) => disposeTexture(texture)).catch(() => undefined));
  }
  gltfCache.clear();
  fbxCache.clear();
  objCache.clear();
  textureCache.clear();
  return Promise.all(pending).then(() => undefined);
};
