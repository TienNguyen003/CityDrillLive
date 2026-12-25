import * as THREE from "three";

/**
 * Bộ đèn chuẩn cho phong cách toy-like:
 * - 1 HemisphereLight (trời xanh nhạt + hắt đất ấm) để khối luôn rõ mặt tối.
 * - 1 DirectionalLight đổ bóng mềm (PCFSoftShadowMap) từ trên chếch xuống.
 * Mọi game 3D chỉ nên dùng bộ đèn này (tối đa 1 đèn hướng) để giữ 60fps.
 */
export interface ToyLightingOptions {
  hemisphereSky?: THREE.ColorRepresentation;
  hemisphereGround?: THREE.ColorRepresentation;
  hemisphereIntensity?: number;
  sunColor?: THREE.ColorRepresentation;
  sunIntensity?: number;
  /** Hướng đèn so với target (mặc định [18, 30, 14]). */
  sunOffset?: [number, number, number];
  /** Tâm vùng đèn chiếu tới (mặc định [0, 0, 0]). */
  target?: [number, number, number];
  /** Nửa cạnh vùng frustum bóng đổ (mặc định 34). */
  shadowBounds?: number;
  shadowMapSize?: number;
  shadowBias?: number;
  shadowNormalBias?: number;
  shadowRadius?: number;
}

export interface ToyLightingRig {
  group: THREE.Group;
  hemisphere: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  target: THREE.Object3D;
  dispose(): void;
}

const DEFAULT_SUN_OFFSET: [number, number, number] = [18, 30, 14];

export const addToyLighting = (scene: THREE.Scene, options: ToyLightingOptions = {}): ToyLightingRig => {
  const group = new THREE.Group();
  group.name = "toy-lighting";

  const hemisphere = new THREE.HemisphereLight(
    options.hemisphereSky ?? 0xd6ecff,
    options.hemisphereGround ?? 0xffb46b,
    options.hemisphereIntensity ?? 1.35,
  );
  hemisphere.position.set(0, 40, 0);

  const [tx, ty, tz] = options.target ?? [0, 0, 0];
  const [ox, oy, oz] = options.sunOffset ?? DEFAULT_SUN_OFFSET;
  const target = new THREE.Object3D();
  target.position.set(tx, ty, tz);

  const sun = new THREE.DirectionalLight(options.sunColor ?? 0xfff1d0, options.sunIntensity ?? 2.6);
  sun.position.set(tx + ox, ty + oy, tz + oz);
  sun.target = target;
  sun.castShadow = true;

  const mapSize = options.shadowMapSize ?? 1024;
  sun.shadow.mapSize.set(mapSize, mapSize);
  const bounds = options.shadowBounds ?? 34;
  sun.shadow.camera.left = -bounds;
  sun.shadow.camera.right = bounds;
  sun.shadow.camera.top = bounds;
  sun.shadow.camera.bottom = -bounds;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = Math.max(80, Math.hypot(ox, oy, oz) + bounds * 2 + 20);
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = options.shadowBias ?? -0.0004;
  sun.shadow.normalBias = options.shadowNormalBias ?? 0.03;
  sun.shadow.radius = options.shadowRadius ?? 2.5;

  group.add(hemisphere, sun, target);
  scene.add(group);

  return {
    group,
    hemisphere,
    sun,
    target,
    dispose: () => {
      sun.shadow.dispose();
      sun.dispose();
      hemisphere.dispose();
      group.removeFromParent();
      group.clear();
    },
  };
};
