import { useEffect, useRef } from "react";
import { DRILL_LAYERS, layerAtDepth, RESOURCE_BY_ID, DRILL_MAX_DEPTH } from "@vlg/shared";
import type { DrillSnapshot, DrillLayerDef } from "@vlg/shared";
import { cx } from "../../lib/cx";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "rock" | "spark" | "dust";
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const roundRectPath = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
};

const cargoTotal = (cargo: Record<string, number>): number =>
  Object.values(cargo).reduce((sum, n) => sum + n, 0);

export const DrillCanvas = ({ snapshot, className }: { snapshot: DrillSnapshot; className?: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snapRef = useRef(snapshot);
  snapRef.current = snapshot;
  const displayDepth = useRef(snapshot.machine.depth);
  const prevCargo = useRef(cargoTotal(snapshot.cargo));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    const particles: Particle[] = [];
    const floats: FloatText[] = [];
    let raf = 0;
    let last = performance.now();
    let time = 0;

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(320, Math.round(rect?.width ?? 1220));
      h = Math.max(240, Math.round(rect?.height ?? 1000));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();

    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      time += dt;
      const snap = snapRef.current;
      const target = snap.machine.depth;
      displayDepth.current += (target - displayDepth.current) * Math.min(1, dt * 5);
      const depth = displayDepth.current;

      const total = cargoTotal(snap.cargo);
      if (total > prevCargo.current) {
        const layer = layerAtDepth(depth);
        const pick = layer.resources[Math.floor(hash(time * 13) * layer.resources.length)];
        const def = pick ? RESOURCE_BY_ID[pick.id] : undefined;
        floats.push({
          x: w / 2 + (hash(time) - 0.5) * 90,
          y: h * 0.5,
          text: `+ ${def?.name ?? "quặng"}`,
          color: def?.color ?? "#f5c451",
          life: 1,
        });
        if (floats.length > 6) floats.shift();
      }
      prevCargo.current = total;

      drawScene(ctx, w, h, depth, snap, particles, floats, dt, time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={cx("block h-full w-full", className)}
      role="img"
      aria-label="Khung cảnh khoan Deep Drill"
    />
  );
};

// ---------------------------------------------------------------------------
// Vẽ
// ---------------------------------------------------------------------------

const drawScene = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  depth: number,
  snap: DrillSnapshot,
  particles: Particle[],
  floats: FloatText[],
  dt: number,
  time: number,
): void => {
  const layer = layerAtDepth(depth);
  const pxPerM = Math.max(14, h / 46);
  const machineY = h * 0.54;
  const cx = w / 2;
  const worldY = (d: number): number => machineY + (d - depth) * pxPerM;
  const viewTop = depth - machineY / pxPerM;
  const viewBottom = depth + (h - machineY) / pxPerM;

  ctx.clearRect(0, 0, w, h);

  // ---- Nền & các tầng địa chất ----
  for (const l of DRILL_LAYERS) {
    const y1 = worldY(l.from);
    const y2 = worldY(l.to);
    if (y2 < -40 || y1 > h + 40) continue;
    const grad = ctx.createLinearGradient(0, y1, 0, y2);
    grad.addColorStop(0, l.palette[0]);
    grad.addColorStop(0.55, l.palette[1]);
    grad.addColorStop(1, l.palette[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y1, w, y2 - y1);
    drawLayerTexture(ctx, w, h, l, worldY, depth);
    drawLayerBoundary(ctx, w, l, worldY(l.from));
  }

  // Bầu trời khi còn gần mặt đất
  const surfaceY = worldY(0);
  if (surfaceY > -160 && surfaceY < h + 40) {
    const sky = ctx.createLinearGradient(0, surfaceY - 400, 0, surfaceY);
    sky.addColorStop(0, "#0a1626");
    sky.addColorStop(0.6, "#1b2333");
    sky.addColorStop(1, "#3a2a1e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, Math.max(-400, surfaceY - 500), w, Math.min(surfaceY, h + 200) - Math.max(-400, surfaceY - 500));
    ctx.fillStyle = "rgba(244,236,216,0.8)";
    ctx.beginPath();
    ctx.arc(w * 0.78, surfaceY - 130, 26, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 24; i++) {
      ctx.globalAlpha = 0.25 + hash(i) * 0.5;
      ctx.fillRect(hash(i * 3) * w, surfaceY - 60 - hash(i * 7) * 180, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    // mặt đất
    ctx.fillStyle = "#2f3d24";
    ctx.beginPath();
    ctx.moveTo(0, surfaceY);
    for (let x = 0; x <= w; x += 24) {
      ctx.lineTo(x, surfaceY - 6 - Math.sin(x * 0.02) * 4);
    }
    ctx.lineTo(w, surfaceY);
    ctx.lineTo(w, surfaceY + 30);
    ctx.lineTo(0, surfaceY + 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3f5230";
    for (let i = 0; i < 26; i++) {
      const gx = i * 41 + 10;
      ctx.fillRect(gx, surfaceY - 14 - hash(i) * 8, 2, 12);
    }
  }

  // ---- Hầm khoan ----
  drawShaft(ctx, w, h, depth, worldY, machineY, cx, snap.status);

  // ---- Dung nham / nước / khí ----
  drawWorldDetails(ctx, w, h, layer, worldY, viewTop, viewBottom, snap, time, depth);

  // ---- Mốc độ sâu ----
  drawDepthTicks(ctx, w, h, depth, pxPerM, machineY);

  // ---- Hạt & hiệu ứng ----
  updateParticles(particles, dt);
  drawParticles(ctx, particles);

  // ---- Máy khoan ----
  drawMachine(ctx, cx, machineY, time, snap, layer);

  // ---- Trùm lòng đất ----
  if (snap.boss) drawBoss(ctx, cx, machineY + 340, time, snap.boss.hp / Math.max(1, snap.boss.maxHp));

  // ---- Chữ nổi ----
  for (const f of floats) {
    f.life -= dt * 0.75;
    f.y -= 34 * dt;
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.font = "700 17px 'Be Vietnam Pro', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // ---- Lớp phủ hiệu ứng ----
  drawEffectOverlay(ctx, w, h, snap, time);

  // ---- Vignette ----
  const vignette = ctx.createRadialGradient(cx, h * 0.5, h * 0.25, cx, h * 0.5, h * 0.85);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.62)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // ---- Sinh hạt ----
  const drilling = snap.status === "running";
  if (drilling) {
    const tipY = machineY + 214;
    const rate = 2;
    for (let i = 0; i < rate; i++) {
      const angle = Math.PI * (0.15 + Math.random() * 0.7);
      const speed = 60 + Math.random() * 160;
      particles.push({
        x: cx + (Math.random() - 0.5) * 34,
        y: tipY,
        vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1),
        vy: Math.abs(Math.sin(angle)) * speed * 0.7,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 1,
        size: 1.5 + Math.random() * 3,
        color: layer.palette[0],
        kind: Math.random() > 0.8 ? "spark" : "rock",
      });
    }
    if (Math.random() > 0.5) {
      particles.push({
        x: cx + (Math.random() - 0.5) * 80,
        y: machineY - 120,
        vx: (Math.random() - 0.5) * 20,
        vy: -20 - Math.random() * 30,
        life: 1.4,
        maxLife: 1.4,
        size: 2 + Math.random() * 3,
        color: "rgba(180,190,205,0.4)",
        kind: "dust",
      });
    }
    if (particles.length > 220) particles.splice(0, particles.length - 220);
  }
};

const drawLayerTexture = (
  ctx: CanvasRenderingContext2D,
  w: number,
  _h: number,
  layer: DrillLayerDef,
  worldY: (d: number) => number,
  _depth: number,
): void => {
  for (let i = 0; i < 34; i++) {
    const d = layer.from + hash(layer.index * 100 + i) * (layer.to - layer.from);
    const y = worldY(d);
    const x = hash(i * 3.3 + layer.index * 9) * w;
    const r = 1.5 + hash(i * 7 + layer.index) * 5;
    ctx.fillStyle = i % 3 === 0 ? "rgba(0,0,0,0.22)" : "rgba(255,255,255,0.045)";
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r, hash(i) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // tinh thể phát sáng
  for (let i = 0; i < 5; i++) {
    const d = layer.from + hash(layer.index * 31 + i * 7) * (layer.to - layer.from);
    const y = worldY(d);
    const x = (hash(i * 17 + layer.index) > 0.5 ? 0.14 : 0.86) * w + (hash(i) - 0.5) * w * 0.2;
    const resId = layer.resources[i % layer.resources.length]?.id ?? "stone";
    const color = RESOURCE_BY_ID[resId]?.color ?? "#f5c451";
    const size = 4 + hash(i * 5) * 7;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.55 + Math.sin(i) * 0.15;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.7, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
};

const drawLayerBoundary = (
  ctx: CanvasRenderingContext2D,
  w: number,
  layer: DrillLayerDef,
  y: number,
): void => {
  if (y < -20 || y > 1080 + 20) return;
  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, y + Math.sin(x * 0.012 + layer.index) * 8 + (hash(x + layer.index) - 0.5) * 10);
  }
  ctx.strokeStyle = "rgba(245,196,81,0.10)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = "600 11px 'Be Vietnam Pro', sans-serif";
  ctx.fillStyle = "rgba(245,196,81,0.35)";
  ctx.textAlign = "right";
  ctx.fillText(`TẦNG ${String(layer.index + 1).padStart(2, "0")} · ${layer.name.toUpperCase()}`, w - 22, y + 18);
};

const drawShaft = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  depth: number,
  worldY: (d: number) => number,
  machineY: number,
  cx: number,
  status: DrillSnapshot["status"],
): void => {
  const shaftHalf = 58;
  const topY = Math.max(-40, worldY(0));
  const bottomY = machineY + 120;
  const grad = ctx.createLinearGradient(cx - shaftHalf, 0, cx + shaftHalf, 0);
  grad.addColorStop(0, "rgba(4,6,10,0.92)");
  grad.addColorStop(0.5, "rgba(10,14,22,0.88)");
  grad.addColorStop(1, "rgba(4,6,10,0.92)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - shaftHalf, topY);
  for (let y = topY; y <= bottomY; y += 30) {
    ctx.lineTo(cx - shaftHalf + Math.sin(y * 0.05) * 3 + hash(y) * 4, y);
  }
  for (let y = bottomY; y >= topY; y -= 30) {
    ctx.lineTo(cx + shaftHalf - Math.sin(y * 0.06) * 3 - hash(y + 2) * 4, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(245,196,81,0.14)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // khung chống hầm
  const start = Math.floor((depth - machineY / 22) / 24) * 24;
  for (let d = start; d <= depth + 24; d += 24) {
    if (d < 0) continue;
    const y = worldY(d);
    if (y < -40 || y > h + 40) continue;
    ctx.strokeStyle = "rgba(120,85,45,0.75)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - shaftHalf - 6, y);
    ctx.lineTo(cx - shaftHalf + 4, y + 4);
    ctx.moveTo(cx + shaftHalf + 6, y);
    ctx.lineTo(cx + shaftHalf - 4, y + 4);
    ctx.stroke();
    ctx.strokeStyle = "rgba(90,62,32,0.7)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - shaftHalf, y);
    ctx.lineTo(cx + shaftHalf, y);
    ctx.stroke();
    ctx.strokeStyle = "rgba(245,196,81,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - shaftHalf, y - 5);
    ctx.lineTo(cx + shaftHalf, y - 5);
    ctx.stroke();
  }

  // thang
  ctx.strokeStyle = "rgba(200,190,170,0.18)";
  ctx.lineWidth = 1.2;
  for (let d = Math.floor((depth - 30) / 2) * 2; d <= depth; d += 2) {
    const y = worldY(d);
    if (y < 0 || y > h) continue;
    ctx.beginPath();
    ctx.moveTo(cx + shaftHalf - 14, y);
    ctx.lineTo(cx + shaftHalf - 4, y + 6);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(200,190,170,0.12)";
  ctx.beginPath();
  ctx.moveTo(cx + shaftHalf - 14, worldY(depth - 30));
  ctx.lineTo(cx + shaftHalf - 14, machineY);
  ctx.moveTo(cx + shaftHalf - 4, worldY(depth - 30));
  ctx.lineTo(cx + shaftHalf - 4, machineY);
  ctx.stroke();

  // đèn hầm
  for (let d = Math.floor((depth - 30) / 12) * 12; d <= depth + 12; d += 12) {
    const y = worldY(d);
    if (y < 0 || y > h) continue;
    const flicker = 0.6 + Math.sin(y * 0.1 + Date.now() * 0.002) * 0.15;
    ctx.fillStyle = `rgba(253,230,138,${0.55 * flicker})`;
    ctx.beginPath();
    ctx.arc(cx - shaftHalf + 16, y + 6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(253,230,138,${0.06 * flicker})`;
    ctx.beginPath();
    ctx.arc(cx - shaftHalf + 16, y + 6, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  void status;
};

const drawWorldDetails = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layer: DrillLayerDef,
  worldY: (d: number) => number,
  viewTop: number,
  viewBottom: number,
  snap: DrillSnapshot,
  time: number,
  depth: number,
): void => {
  const hasLava = layer.hazards.some((hz) => hz.id === "lava") || snap.effects.some((e) => e.kind === "lava");
  if (hasLava) {
    for (let d = Math.floor(viewTop / 17) * 17; d < viewBottom; d += 17) {
      const y = worldY(d);
      const side = hash(d) > 0.5 ? 1 : -1;
      const x = w / 2 + side * (w * 0.24 + hash(d * 3) * w * 0.2);
      const r = 30 + hash(d * 7) * 60;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, "rgba(251,146,60,0.5)");
      glow.addColorStop(0.5, "rgba(234,88,12,0.22)");
      glow.addColorStop(1, "rgba(234,88,12,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(251,146,60,0.55)";
      ctx.beginPath();
      ctx.ellipse(x, y + 6, r * 0.34, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let b = 0; b < 3; b++) {
        const bx = x + (hash(d + b) - 0.5) * r * 0.4;
        const by = y + 6 - ((time * 20 + b * 15 + d) % 40);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = "#fdba74";
        ctx.beginPath();
        ctx.arc(bx, by, 1.5 + hash(b) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  if (snap.effects.some((e) => e.kind === "gas")) {
    for (let i = 0; i < 7; i++) {
      const x = (hash(i * 5 + time * 0.05) * w + time * (8 + i * 3)) % w;
      const y = h * 0.35 + hash(i * 3) * h * 0.4 + Math.sin(time + i) * 20;
      const r = 46 + hash(i) * 42;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(132,204,22,0.16)");
      g.addColorStop(1, "rgba(132,204,22,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // nước rỉ
  for (let i = 0; i < 7; i++) {
    const x = hash(i * 11) * w;
    const y = ((time * 40 + i * 130) % h) * 0.9;
    ctx.strokeStyle = "rgba(56,189,248,0.18)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 12);
    ctx.stroke();
  }
  void depth;
};

const drawDepthTicks = (
  ctx: CanvasRenderingContext2D,
  _w: number,
  h: number,
  depth: number,
  pxPerM: number,
  machineY: number,
): void => {
  const start = Math.floor((depth - machineY / pxPerM) / 10) * 10;
  const end = depth + (h - machineY) / pxPerM;
  ctx.textAlign = "left";
  for (let d = Math.max(0, start); d <= Math.min(DRILL_MAX_DEPTH, end); d += 10) {
    const y = machineY + (d - depth) * pxPerM;
    if (y < 30 || y > h - 10) continue;
    const major = d % 50 === 0;
    ctx.strokeStyle = major ? "rgba(245,196,81,0.35)" : "rgba(244,236,216,0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(16 + (major ? 16 : 8), y);
    ctx.stroke();
    if (major) {
      ctx.font = "600 10px 'Be Vietnam Pro', sans-serif";
      ctx.fillStyle = "rgba(245,196,81,0.5)";
      ctx.fillText(`${d} m`, 38, y + 3.5);
    }
  }
};

const drawMachine = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  snap: DrillSnapshot,
  layer: DrillLayerDef,
): void => {
  const active = snap.status === "running";
  const vib = active ? Math.sin(time * 46) * 1.8 : 0;
  ctx.save();
  ctx.translate(x + vib, y);

  // Đèn pha
  const lamp = ctx.createLinearGradient(0, 80, 0, 330);
  lamp.addColorStop(0, "rgba(253,230,138,0.22)");
  lamp.addColorStop(1, "rgba(253,230,138,0)");
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.moveTo(-26, 90);
  ctx.lineTo(-120, 330);
  ctx.lineTo(120, 330);
  ctx.lineTo(26, 90);
  ctx.closePath();
  ctx.fill();

  // Chân chống
  ctx.strokeStyle = "rgba(148,163,184,0.55)";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-52, -40);
  ctx.lineTo(-104, 30);
  ctx.moveTo(52, -40);
  ctx.lineTo(104, 30);
  ctx.stroke();
  ctx.strokeStyle = "rgba(245,196,81,0.3)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-104, 30);
  ctx.lineTo(-104, 52);
  ctx.moveTo(104, 30);
  ctx.lineTo(104, 52);
  ctx.stroke();

  // Thân máy
  const body = ctx.createLinearGradient(-70, -190, 70, 90);
  body.addColorStop(0, "#334155");
  body.addColorStop(0.5, "#1e293b");
  body.addColorStop(1, "#0b1220");
  ctx.fillStyle = body;
  roundRectPath(ctx, -66, -190, 132, 268, 30);
  ctx.fill();
  ctx.strokeStyle = "rgba(245,196,81,0.35)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Viền trong
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  roundRectPath(ctx, -56, -180, 112, 246, 24);
  ctx.stroke();

  // Khoang lái
  const glass = ctx.createLinearGradient(0, -158, 0, -108);
  glass.addColorStop(0, "rgba(125,211,252,0.9)");
  glass.addColorStop(1, "rgba(14,116,144,0.6)");
  ctx.fillStyle = glass;
  roundRectPath(ctx, -38, -160, 76, 52, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(226,232,240,0.5)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(-14, -142, 12, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Đèn tín hiệu
  const blink = Math.sin(time * 6) > 0;
  ctx.fillStyle = snap.status === "running" ? (blink ? "#fbbf24" : "#b45309") : "#64748b";
  ctx.shadowColor = "#fbbf24";
  ctx.shadowBlur = snap.status === "running" ? 16 : 0;
  ctx.beginPath();
  ctx.arc(40, -172, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Sọc vàng
  ctx.fillStyle = "rgba(245,196,81,0.5)";
  ctx.fillRect(-50, -86, 100, 3);
  ctx.fillRect(-50, -78, 100, 1.5);
  ctx.font = "700 13px 'Be Vietnam Pro', sans-serif";
  ctx.fillStyle = "rgba(245,196,81,0.6)";
  ctx.textAlign = "center";
  ctx.fillText("VLD-01", 0, -56);

  // Thanh nhiệt
  for (let i = 0; i < 4; i++) {
    const on = snap.machine.durability / snap.machine.maxDurability > i * 0.22;
    ctx.fillStyle = on ? (i > 2 ? "#f43f5e" : "#2dd4bf") : "rgba(255,255,255,0.08)";
    ctx.fillRect(-42 + i * 22, -40, 16, 5);
  }

  // Cần khoan
  ctx.fillStyle = "#475569";
  roundRectPath(ctx, -20, 78, 40, 46, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(148,163,184,0.5)";
  ctx.stroke();

  // Mũi khoan xoay
  const spin = time * (active ? 10 : 2);
  ctx.save();
  ctx.translate(0, 124);
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(30, 0);
  ctx.lineTo(0, 78);
  ctx.closePath();
  const bit = ctx.createLinearGradient(0, 0, 0, 78);
  bit.addColorStop(0, "#cbd5e1");
  bit.addColorStop(1, "#475569");
  ctx.fillStyle = bit;
  ctx.fill();
  ctx.strokeStyle = "rgba(15,23,42,0.5)";
  ctx.stroke();
  ctx.clip();
  for (let i = 0; i < 5; i++) {
    const yy = ((i * 22 + spin * 18) % 90) - 10;
    ctx.strokeStyle = "rgba(15,23,42,0.35)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-34, yy);
    ctx.lineTo(34, yy + 18);
    ctx.stroke();
  }
  ctx.restore();

  // Va chạm đá: tia lửa
  if (active) {
    ctx.fillStyle = `rgba(253,230,138,${0.5 + Math.sin(time * 30) * 0.3})`;
    ctx.beginPath();
    ctx.arc(0, 206, 5 + Math.sin(time * 24) * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bụi khoan ở đỉnh
  if (active) {
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.6 + i * 0.33) % 1;
      ctx.fillStyle = `rgba(148,163,184,${(1 - p) * 0.25})`;
      ctx.beginPath();
      ctx.arc(-20 + i * 20 + Math.sin(time + i) * 6, -200 - p * 80, 8 + p * 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  void layer;
};

const drawBoss = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  hpRatio: number,
): void => {
  ctx.save();
  ctx.translate(x, y);
  const wob = Math.sin(time * 2) * 14;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 190);
  glow.addColorStop(0, "rgba(168,85,247,0.35)");
  glow.addColorStop(1, "rgba(168,85,247,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#160b22";
  ctx.beginPath();
  ctx.ellipse(0, 0, 150 + wob, 80, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const bx = -120 + i * 40;
    ctx.strokeStyle = "rgba(88,28,135,0.9)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(bx, 10);
    ctx.quadraticCurveTo(bx + Math.sin(time * 2 + i) * 30, 90, bx + Math.sin(time + i) * 26, 170);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#f43f5e";
    ctx.shadowColor = "#f43f5e";
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.ellipse(side * 52, -10, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.ellipse(side * 52, -10, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(244,236,216,0.55)";
  ctx.font = "700 15px 'Be Vietnam Pro', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TRÙM LÒNG ĐẤT", 0, -110);
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  roundRectPath(ctx, -110, -96, 220, 8, 4);
  ctx.fill();
  const hpGrad = ctx.createLinearGradient(-110, 0, 110, 0);
  hpGrad.addColorStop(0, "#f43f5e");
  hpGrad.addColorStop(1, "#f59e0b");
  ctx.fillStyle = hpGrad;
  roundRectPath(ctx, -110, -96, 220 * Math.max(0, hpRatio), 8, 4);
  ctx.fill();
  ctx.restore();
};

const drawEffectOverlay = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  snap: DrillSnapshot,
  time: number,
): void => {
  const lava = snap.effects.find((e) => e.kind === "lava");
  if (lava) {
    const g = ctx.createRadialGradient(w / 2, h, h * 0.2, w / 2, h, h);
    const pulse = 0.5 + Math.sin(time * 8) * 0.1;
    g.addColorStop(0, `rgba(249,115,22,${0.3 * pulse})`);
    g.addColorStop(1, "rgba(249,115,22,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  const gas = snap.effects.find((e) => e.kind === "gas");
  if (gas) {
    ctx.fillStyle = "rgba(101,163,13,0.08)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(132,204,22,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }
  if (snap.status === "paused") {
    ctx.fillStyle = "rgba(3,5,9,0.35)";
    ctx.fillRect(0, 0, w, h);
  }
};

const updateParticles = (particles: Particle[], dt: number): void => {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]!;
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += (p.kind === "dust" ? -10 : 320) * dt;
    p.vx *= 0.99;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
};

const drawParticles = (ctx: CanvasRenderingContext2D, particles: Particle[]): void => {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = p.kind === "dust" ? alpha * 0.25 : alpha * 0.9;
    ctx.fillStyle = p.color;
    if (p.kind === "spark") {
      ctx.fillRect(p.x, p.y, p.size * 0.7, p.size * 2.4);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
};
