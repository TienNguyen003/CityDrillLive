import * as THREE from "three";

/**
 * Bể hạt dùng chung cho mọi hiệu ứng 3D TikPlay.
 *
 * - Tối đa MAX_PARTICLES (400) hạt sống cùng lúc, vượt thì bỏ hạt mới.
 * - 2 lớp `THREE.Points` (tổng 2 draw call):
 *   · additive: lửa, tia lửa, flash (quầng mềm + lõi nóng)
 *   · soft: khói, bụi, hơi nước (đĩa mềm, blend thường)
 * - Kích thước hạt tính theo đơn vị world (đường kính), tự quy đổi ra pixel theo
 *   projection matrix + chiều cao buffer vẽ.
 * - Gọi `update(dt, camera, viewportHeightPx)` mỗi khung hình sau khi đã render?
 *   Không: gọi TRƯỚC `stage.render()`, viewportHeightPx lấy từ `stage.getBufferHeight()`.
 */

export const MAX_PARTICLES = 400;

export interface ParticleEmitInput {
  x: number;
  y: number;
  z?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  /** Thời gian sống (giây), mặc định 0.6. */
  life?: number;
  /** Đường kính hạt lúc mới sinh (đơn vị world), mặc định 0.5. */
  size?: number;
  /** Đường kính hạt lúc gần tắt, mặc định bằng `size`. */
  endSize?: number;
  color?: THREE.ColorRepresentation;
  endColor?: THREE.ColorRepresentation;
  /** Độ đục ban đầu 0..1, mặc định 1. */
  alpha?: number;
  /** Gia tốc trọng trường theo trục Y (âm = rơi xuống), mặc định 0. */
  gravity?: number;
  /** Hệ số cản (1/giây), mặc định 0. */
  drag?: number;
  /** true = lớp khói/bụi (blend thường), false = lớp phát sáng (additive). */
  soft?: boolean;
}

export interface ParticleBurstInput extends Omit<ParticleEmitInput, "x" | "y" | "z" | "vx" | "vy" | "vz"> {
  x: number;
  y: number;
  z?: number;
  count: number;
  /** Tốc độ ném ngẫu nhiên, mặc định 4. */
  speed?: number;
  /** Bán kính lệch vị trí ban đầu, mặc định 0.2. */
  radius?: number;
  /** Vận tốc hướng lên cộng thêm, mặc định speed * 0.5. */
  up?: number;
}

interface Particle {
  active: boolean;
  soft: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  size0: number;
  size1: number;
  r0: number;
  g0: number;
  b0: number;
  r1: number;
  g1: number;
  b1: number;
  alpha: number;
}

interface ParticleLayer {
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  points: THREE.Points;
  positions: Float32Array;
  sizes: Float32Array;
  colors: Float32Array;
  alphas: Float32Array;
  positionAttr: THREE.BufferAttribute;
  sizeAttr: THREE.BufferAttribute;
  colorAttr: THREE.BufferAttribute;
  alphaAttr: THREE.BufferAttribute;
  count: number;
}

const VERTEX_SHADER = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aAlpha;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(0.001, -mvPosition.z);
  gl_PointSize = clamp(aSize * uScale / dist, 1.0, 512.0);
}
`;

// Lưu ý: với ShaderMaterial (không phải RawShaderMaterial), three tự chèn
// tonemapping_pars_fragment + colorspace_pars_fragment vào prefix fragment,
// nên chỉ cần gọi <tonemapping_fragment> và <colorspace_fragment> ở cuối.
const FRAGMENT_SHADER = /* glsl */ `
uniform float uSoft;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(p, p);
  if (d2 > 1.0) discard;
  float d = sqrt(d2);
  float halo = smoothstep(1.0, 0.0, d);

  float alpha;
  vec3 rgb;
  if (uSoft > 0.5) {
    alpha = pow(halo, 1.8) * vAlpha;
    rgb = vColor;
  } else {
    float core = pow(smoothstep(0.55, 0.0, d), 2.0);
    alpha = clamp(halo * 0.55 + core * 0.85, 0.0, 1.0) * vAlpha;
    rgb = vColor * (1.0 + core * 1.2);
  }
  gl_FragColor = vec4(rgb, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const createLayer = (soft: boolean): ParticleLayer => {
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const sizes = new Float32Array(MAX_PARTICLES);
  const colors = new Float32Array(MAX_PARTICLES * 3);
  const alphas = new Float32Array(MAX_PARTICLES);

  const geometry = new THREE.BufferGeometry();
  const positionAttr = new THREE.BufferAttribute(positions, 3);
  const sizeAttr = new THREE.BufferAttribute(sizes, 1);
  const colorAttr = new THREE.BufferAttribute(colors, 3);
  const alphaAttr = new THREE.BufferAttribute(alphas, 1);
  positionAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positionAttr);
  geometry.setAttribute("aSize", sizeAttr);
  geometry.setAttribute("aColor", colorAttr);
  geometry.setAttribute("aAlpha", alphaAttr);
  geometry.setDrawRange(0, 0);

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uScale: { value: 600 },
      uSoft: { value: soft ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: soft ? THREE.NormalBlending : THREE.AdditiveBlending,
    toneMapped: true,
  });

  const points = new THREE.Points(geometry, material);
  points.name = soft ? "particles-soft" : "particles-additive";
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = soft ? 1 : 2;

  return { geometry, material, points, positions, sizes, colors, alphas, positionAttr, sizeAttr, colorAttr, alphaAttr, count: 0 };
};

export class ParticlePool {
  /** Thêm `group` vào scene của game renderer. */
  readonly group: THREE.Group;

  private readonly additive: ParticleLayer;
  private readonly soft: ParticleLayer;
  private readonly particles: Particle[] = [];
  private readonly freeList: number[] = [];
  private readonly scratchA = new THREE.Color();
  private readonly scratchB = new THREE.Color();
  private activeCount = 0;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles.push({
        active: false,
        soft: false,
        age: 0,
        life: 0,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        drag: 0,
        size0: 0,
        size1: 0,
        r0: 1,
        g0: 1,
        b0: 1,
        r1: 1,
        g1: 1,
        b1: 1,
        alpha: 1,
      });
      this.freeList.push(MAX_PARTICLES - 1 - i);
    }
    this.group = new THREE.Group();
    this.group.name = "particle-pool";
    this.additive = createLayer(false);
    this.soft = createLayer(true);
    this.group.add(this.soft.points, this.additive.points);
  }

  get liveCount(): number {
    return this.activeCount;
  }

  /** Phát 1 hạt. Trả về false nếu bể đã đầy (hạt bị bỏ). */
  emit(input: ParticleEmitInput): boolean {
    const index = this.freeList.pop();
    if (index === undefined) return false;
    const p = this.particles[index];
    if (!p) {
      this.freeList.push(index);
      return false;
    }

    const life = Math.max(0.02, input.life ?? 0.6);
    const size = Math.max(0.01, input.size ?? 0.5);

    this.scratchA.set(input.color ?? 0xffffff);
    if (input.endColor !== undefined) this.scratchB.set(input.endColor);
    else this.scratchB.copy(this.scratchA);

    p.active = true;
    p.soft = input.soft ?? false;
    p.age = 0;
    p.life = life;
    p.x = input.x;
    p.y = input.y;
    p.z = input.z ?? 0;
    p.vx = input.vx ?? 0;
    p.vy = input.vy ?? 0;
    p.vz = input.vz ?? 0;
    p.gravity = input.gravity ?? 0;
    p.drag = Math.max(0, input.drag ?? 0);
    p.size0 = size;
    p.size1 = Math.max(0.001, input.endSize ?? size);
    p.r0 = this.scratchA.r;
    p.g0 = this.scratchA.g;
    p.b0 = this.scratchA.b;
    p.r1 = this.scratchB.r;
    p.g1 = this.scratchB.g;
    p.b1 = this.scratchB.b;
    p.alpha = Math.min(1, Math.max(0, input.alpha ?? 1));

    this.activeCount += 1;
    return true;
  }

  /** Phát một chùm hạt ngẫu nhiên quanh (x, y, z). */
  emitBurst(input: ParticleBurstInput): void {
    const { count, speed = 4, radius = 0.2, up = speed * 0.5, ...rest } = input;
    const total = Math.max(0, Math.floor(count));
    const z0 = input.z ?? 0;
    for (let i = 0; i < total; i += 1) {
      // Hướng cầu phân bố đều.
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      const mag = speed * (0.45 + Math.random() * 0.55);
      this.emit({
        ...rest,
        x: input.x + (Math.random() * 2 - 1) * radius,
        y: input.y + (Math.random() * 2 - 1) * radius,
        z: z0 + (Math.random() * 2 - 1) * radius,
        vx: s * Math.cos(theta) * mag,
        vy: u * mag + up,
        vz: s * Math.sin(theta) * mag,
      });
    }
  }

  /**
   * Cập nhật mô phỏng + ghi buffer. Gọi mỗi khung hình TRƯỚC `stage.render()`.
   * @param viewportHeightPx chiều cao buffer vẽ (canvas.height), không phải CSS px.
   */
  update(dtSec: number, camera: THREE.Camera, viewportHeightPx: number): void {
    const dt = Math.min(0.1, Math.max(0, dtSec));
    this.additive.count = 0;
    this.soft.count = 0;

    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (!p || !p.active) continue;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.activeCount = Math.max(0, this.activeCount - 1);
        this.freeList.push(i);
        continue;
      }

      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
        p.vz *= damp;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = p.age / p.life;
      const grow = 1 - (1 - t) * (1 - t);
      const size = p.size0 + (p.size1 - p.size0) * grow;
      const fade = 1 - t;
      const alpha = p.alpha * fade * (1 - t * 0.35);

      const layer = p.soft ? this.soft : this.additive;
      const slot = layer.count;
      if (slot >= MAX_PARTICLES) continue;
      layer.count = slot + 1;

      const pos = slot * 3;
      layer.positions[pos] = p.x;
      layer.positions[pos + 1] = p.y;
      layer.positions[pos + 2] = p.z;
      layer.sizes[slot] = size;
      layer.colors[pos] = p.r0 + (p.r1 - p.r0) * t;
      layer.colors[pos + 1] = p.g0 + (p.g1 - p.g0) * t;
      layer.colors[pos + 2] = p.b0 + (p.b1 - p.b0) * t;
      layer.alphas[slot] = alpha;
    }

    const focal = camera.projectionMatrix.elements[5] ?? 1;
    const scale = focal * Math.max(1, viewportHeightPx) * 0.5;
    this.flushLayer(this.additive, scale);
    this.flushLayer(this.soft, scale);
  }

  private flushLayer(layer: ParticleLayer, scale: number): void {
    layer.material.uniforms.uScale!.value = scale;
    const count = layer.count;
    layer.geometry.setDrawRange(0, count);
    layer.points.visible = count > 0;
    if (count === 0) return;
    layer.positionAttr.needsUpdate = true;
    layer.sizeAttr.needsUpdate = true;
    layer.colorAttr.needsUpdate = true;
    layer.alphaAttr.needsUpdate = true;
  }

  /** Xoá toàn bộ hạt đang sống (vd: đổi vòng). */
  clear(): void {
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (p) p.active = false;
    }
    this.freeList.length = 0;
    for (let i = MAX_PARTICLES - 1; i >= 0; i -= 1) this.freeList.push(i);
    this.activeCount = 0;
    this.additive.count = 0;
    this.soft.count = 0;
    this.additive.geometry.setDrawRange(0, 0);
    this.soft.geometry.setDrawRange(0, 0);
    this.additive.points.visible = false;
    this.soft.points.visible = false;
  }

  dispose(): void {
    this.clear();
    for (const layer of [this.additive, this.soft]) {
      layer.points.removeFromParent();
      layer.geometry.dispose();
      layer.material.dispose();
    }
    this.group.removeFromParent();
    this.group.clear();
  }
}
