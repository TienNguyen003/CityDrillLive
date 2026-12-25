import * as THREE from "three";
import { disposeMaterial } from "./dispose";

/**
 * Bọc `THREE.InstancedMesh` để vẽ đám đông / cây / đạn trong 1 draw call.
 * Mỗi khung hình: `begin()` → nhiều lần `pushMatrix()` → `end()`.
 */
export interface InstancedPoolOptions {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  capacity: number;
  /** Bật màu từng instance (mặc định false). */
  useColor?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Mặc định false để tránh bị cull sai khi instance di chuyển. */
  frustumCulled?: boolean;
  /** Nếu false, `dispose()` không giải phóng geometry/material (dùng chung). Mặc định true. */
  ownsResources?: boolean;
  name?: string;
}

const WHITE = new THREE.Color(1, 1, 1);

export class InstancedPool {
  readonly mesh: THREE.InstancedMesh;
  readonly capacity: number;
  readonly useColor: boolean;

  private readonly ownsResources: boolean;
  private readonly scratchColor = new THREE.Color();
  private visibleCount = 0;

  constructor(options: InstancedPoolOptions) {
    this.capacity = Math.max(1, Math.floor(options.capacity));
    this.useColor = options.useColor ?? false;
    this.ownsResources = options.ownsResources ?? true;

    this.mesh = new THREE.InstancedMesh(options.geometry, options.material, this.capacity);
    this.mesh.name = options.name ?? "instanced-pool";
    this.mesh.castShadow = options.castShadow ?? true;
    this.mesh.receiveShadow = options.receiveShadow ?? true;
    this.mesh.frustumCulled = options.frustumCulled ?? false;
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.useColor) {
      // setColorAt lần đầu tạo instanceColor và tô trắng toàn bộ capacity.
      this.mesh.setColorAt(0, WHITE);
      this.mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    }
  }

  /** Số instance đang hiển thị. */
  get count(): number {
    return this.visibleCount;
  }

  begin(): void {
    this.visibleCount = 0;
  }

  /** Thêm một instance từ ma trận cho trước. Trả về false nếu đã đầy capacity. */
  pushMatrix(matrix: THREE.Matrix4, color?: THREE.ColorRepresentation): boolean {
    if (this.visibleCount >= this.capacity) return false;
    const index = this.visibleCount;
    this.mesh.setMatrixAt(index, matrix);
    if (color !== undefined) {
      this.scratchColor.set(color);
      this.mesh.setColorAt(index, this.scratchColor);
    }
    this.visibleCount += 1;
    return true;
  }

  /** Tiện dụng: ghép ma trận từ vị trí / quaternion / scale rồi push. */
  pushTransform(
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
    scale: THREE.Vector3,
    color?: THREE.ColorRepresentation,
  ): boolean {
    const matrix = new THREE.Matrix4().compose(position, quaternion, scale);
    return this.pushMatrix(matrix, color);
  }

  end(): void {
    this.mesh.count = this.visibleCount;
    this.mesh.visible = this.visibleCount > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.dispose();
    if (this.ownsResources) {
      this.mesh.geometry.dispose();
      disposeMaterial(this.mesh.material);
    }
    this.mesh.removeFromParent();
    this.mesh.clear();
    this.visibleCount = 0;
  }
}
