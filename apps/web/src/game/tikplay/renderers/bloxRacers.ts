import { BLOX_TRACKS, bloxTrackPoint } from "@vlg/shared";
import type { BloxCarView, BloxRacersSnapshot, TikplaySnapshot } from "@vlg/shared";
import {
  WORLD_H,
  WORLD_W,
  clamp,
  drawFxLayer,
  easeOutCubic,
  hexToRgba,
  roundedRect,
  shade,
  smooth,
  text,
  type Ctx,
} from "./draw";
import type { Renderer } from "./tankClash";

const pointToWorld = (trackIndex: number, t: number): { x: number; y: number; angle: number } => {
  const point = bloxTrackPoint(trackIndex, t);
  return { x: point.x * WORLD_W, y: point.y * WORLD_H, angle: point.angle };
};

const paintTrackBackground = (trackIndex: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const track = BLOX_TRACKS[trackIndex] ?? BLOX_TRACKS[0]!;

  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, track.sky[0]);
  sky.addColorStop(1, track.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Mặt trời / hành tinh.
  const sun = ctx.createRadialGradient(WORLD_W * 0.78, WORLD_H * 0.18, 10, WORLD_W * 0.78, WORLD_H * 0.18, 190);
  sun.addColorStop(0, "rgba(255,255,255,0.9)");
  sun.addColorStop(0.35, hexToRgba(track.accent, 0.55));
  sun.addColorStop(1, hexToRgba(track.accent, 0));
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(WORLD_W * 0.78, WORLD_H * 0.18, 190, 0, Math.PI * 2);
  ctx.fill();

  // Núi khối hộp phía xa.
  let seed = 99 + trackIndex * 17;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let layer = 0; layer < 3; layer++) {
    const base = WORLD_H * (0.38 + layer * 0.08);
    const color = shade(track.ground, -20 + layer * 14);
    ctx.fillStyle = hexToRgba(color, 0.55 + layer * 0.12);
    for (let x = -40; x < WORLD_W + 80; x += 60 + random() * 80) {
      const w = 70 + random() * 110;
      const h = 60 + random() * (120 + layer * 40);
      ctx.fillRect(x, base - h, w, h + 300);
      ctx.fillStyle = hexToRgba("#000000", 0.12);
      ctx.fillRect(x + w - 12, base - h, 12, h + 300);
      ctx.fillStyle = hexToRgba(color, 0.55 + layer * 0.12);
    }
  }

  // Nền đất dưới đường đua.
  const ground = ctx.createLinearGradient(0, WORLD_H * 0.6, 0, WORLD_H);
  ground.addColorStop(0, hexToRgba(track.ground, 0.2));
  ground.addColorStop(1, hexToRgba(shade(track.ground, -45), 0.9));
  ctx.fillStyle = ground;
  ctx.fillRect(0, WORLD_H * 0.58, WORLD_W, WORLD_H * 0.42);

  // Khối trang trí bay lơ lửng.
  for (let i = 0; i < 26; i++) {
    const x = random() * WORLD_W;
    const y = 40 + random() * WORLD_H * 0.55;
    const size = 8 + random() * 26;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(random() * Math.PI);
    ctx.fillStyle = hexToRgba(track.accent, 0.18 + random() * 0.3);
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.fillStyle = hexToRgba("#ffffff", 0.18);
    ctx.fillRect(-size / 2, -size / 2, size, 2);
    ctx.restore();
  }

  // Đường đua.
  const sample: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 160; i++) sample.push(pointToWorld(trackIndex, i / 160));
  const stroke = (width: number, color: string) => {
    ctx.beginPath();
    sample.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  stroke(86, "rgba(0,0,0,0.35)");
  stroke(74, track.road);
  stroke(64, shade(track.road, 16));
  stroke(2, "rgba(255,255,255,0.16)");
  ctx.setLineDash([18, 20]);
  stroke(3, "rgba(255,255,255,0.4)");
  ctx.setLineDash([]);

  // Vạch xuất phát / đích.
  for (const t of [0, 1]) {
    const point = pointToWorld(trackIndex, clamp(t, 0.001, 0.999));
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(point.angle + Math.PI / 2);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? "#f8fafc" : "#111827";
        ctx.fillRect(row * 12 - 30, col * 12 - 12, 12, 12);
      }
    }
    ctx.restore();
  }

  // Bàn thắng / cổng đích.
  const finish = pointToWorld(trackIndex, 0.97);
  ctx.save();
  ctx.translate(finish.x, finish.y);
  ctx.rotate(finish.angle);
  ctx.fillStyle = "#111827";
  ctx.fillRect(-24, -58, 7, 90);
  ctx.fillRect(17, -58, 7, 90);
  ctx.fillStyle = track.accent;
  roundedRect(ctx, -30, -66, 60, 18, 5);
  ctx.fill();
  text(ctx, "FINISH", 0, -57, { size: 12, color: "#0b1220", shadow: false });
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#f8fafc" : "#111827";
    ctx.fillRect(-24 + i * 8, -48, 8, 8);
  }
  ctx.restore();

  return canvas;
};

const drawCar = (ctx: Ctx, car: BloxCarView, x: number, y: number, angle: number, now: number): void => {
  const giant = 1 + car.giant * 0.35;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(giant, giant);

  // Bóng.
  ctx.save();
  ctx.translate(2, 10);
  ctx.scale(1, 0.35);
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fill();
  ctx.restore();

  if (car.jetpack) {
    const flame = 12 + Math.sin(now / 45) * 5;
    const grad = ctx.createLinearGradient(-18, 0, -18 - flame, 0);
    grad.addColorStop(0, "#fef08a");
    grad.addColorStop(0.5, "#fb923c");
    grad.addColorStop(1, "rgba(239,68,68,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.lineTo(-16 - flame, 0);
    ctx.lineTo(-16, 6);
    ctx.closePath();
    ctx.fill();
  }
  if (car.phoenix) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    for (const side of [-1, 1]) {
      const wing = ctx.createLinearGradient(0, 0, -30, side * 26);
      wing.addColorStop(0, "#fde047");
      wing.addColorStop(0.55, "#f97316");
      wing.addColorStop(1, "rgba(239,68,68,0)");
      ctx.fillStyle = wing;
      ctx.beginPath();
      ctx.moveTo(-2, side * 4);
      ctx.quadraticCurveTo(-24, side * 20, -36, side * 30);
      ctx.quadraticCurveTo(-12, side * 24, 6, side * 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Bánh xe.
  ctx.fillStyle = "#111827";
  for (const wx of [-9, 8]) {
    for (const wy of [-9, 7]) {
      roundedRect(ctx, wx, wy, 10, 7, 2);
      ctx.fill();
    }
  }

  // Thân xe khối hộp.
  const body = ctx.createLinearGradient(0, -12, 0, 12);
  body.addColorStop(0, shade(car.color, 35));
  body.addColorStop(0.5, car.color);
  body.addColorStop(1, shade(car.color, -35));
  roundedRect(ctx, -16, -10, 32, 20, 5);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Buồng lái + kính.
  roundedRect(ctx, -6, -7, 13, 14, 3);
  ctx.fillStyle = shade(car.color, 55);
  ctx.fill();
  roundedRect(ctx, -3, -5, 8, 10, 2);
  ctx.fillStyle = "#0ea5e9";
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillRect(-2, -4, 3, 4);

  // Cánh gió.
  ctx.fillStyle = shade(car.color, -50);
  roundedRect(ctx, -20, -8, 5, 16, 2);
  ctx.fill();

  // Đèn.
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(14, -7, 3, 4);
  ctx.fillRect(14, 3, 3, 4);

  if (car.stunned) {
    const spin = now / 180;
    for (let i = 0; i < 3; i++) {
      const starAngle = spin + (i * Math.PI * 2) / 3;
      text(ctx, "✦", Math.cos(starAngle) * 14, -18 + Math.sin(starAngle) * 4, { size: 11, color: "#fde047", shadow: false });
    }
  }
  if (car.turbo) {
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = hexToRgba("#38bdf8", 0.5 - i * 0.1);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-24 - i * 8, -6 + i * 4);
      ctx.lineTo(-14 - i * 8, -6 + i * 4);
      ctx.stroke();
    }
  }
  ctx.restore();

  if (car.shield) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 26 * giant, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(56,189,248,0.12)";
    ctx.fill();
    ctx.strokeStyle = "rgba(125,211,252,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
};

export const createBloxRacersRenderer = (): Renderer => {
  const cache = new Map<string, number>();
  const backgrounds = new Map<number, HTMLCanvasElement>();

  return (ctx, snapshot, now) => {
    if (snapshot.game !== "blox-racers") return;
    const snap = snapshot as BloxRacersSnapshot;
    const trackIndex = snap.data.trackIndex;
    if (!backgrounds.has(trackIndex)) backgrounds.set(trackIndex, paintTrackBackground(trackIndex));
    const background = backgrounds.get(trackIndex);
    if (background) ctx.drawImage(background, 0, 0);

    // Mây trôi nhẹ.
    ctx.save();
    ctx.globalAlpha = 0.1;
    for (let i = 0; i < 5; i++) {
      const x = ((now / 40 + i * 300) % (WORLD_W + 300)) - 150;
      const y = 60 + i * 46;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(x, y, 90, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const ranked = [...snap.data.cars].sort((a, b) => a.rank - b.rank);
    const rankById = new Map(ranked.map((car) => [car.id, car.rank]));

    // Xe đua.
    for (const car of ranked) {
      const cached = cache.get(`${car.id}:p`);
      if (cached === undefined || Math.abs(cached - car.progress) > 0.12) cache.set(`${car.id}:p`, car.progress);
      const progress = smooth(cache, `${car.id}:p`, car.progress, 0.24);
      const rank = rankById.get(car.id) ?? 1;
      // Giãn đội hình để nhãn tên không chồng lên nhau khi cả đoàn còn sát vạch.
      const stagger = Math.min(0.07, (rank - 1) * 0.0045);
      const display = clamp(progress - stagger, 0, 0.999);
      const point = pointToWorld(trackIndex, display);
      const lane = ((rank % 9) - 4) * 6.2;
      const offsetAngle = point.angle + Math.PI / 2;
      const x = point.x + Math.cos(offsetAngle) * lane;
      const y = point.y + Math.sin(offsetAngle) * lane;
      drawCar(ctx, car, x, y, point.angle, now);

      if (car.rank <= 5 || car.shield || car.phoenix || car.jetpack) {
        const lift = (car.rank % 2) * 9;
        roundedRect(ctx, x - 36, y - 38 - lift, 72, 13, 6);
        ctx.fillStyle = hexToRgba(car.color, 0.85);
        ctx.fill();
        text(ctx, car.name, x, y - 31.5 - lift, { size: 9, maxWidth: 66, shadow: false });
      }
      if (car.rank <= 3) {
        text(ctx, ["👑", "②", "③"][car.rank - 1] ?? "", x + 26, y - 24, { size: 13, color: "#fde68a", shadow: false });
      }
      if (car.finished) text(ctx, "VỀ ĐÍCH!", x, y - 48, { size: 12, color: "#fde68a" });
    }

    // Đạn / hiệu ứng tấn công.
    for (const projectile of snap.data.projectiles) {
      const p = clamp((now - projectile.bornAt) / Math.max(1, projectile.until - projectile.bornAt), 0, 1);
      const from = pointToWorld(trackIndex, projectile.fromProgress);
      const to = pointToWorld(trackIndex, projectile.toProgress);
      if (projectile.kind === "rocket") {
        const x = from.x + (to.x - from.x) * easeOutCubic(p);
        const y = from.y + (to.y - from.y) * easeOutCubic(p) - Math.sin(p * Math.PI) * 90;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
        ctx.fillStyle = "#f8fafc";
        roundedRect(ctx, -9, -4, 18, 8, 4);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.moveTo(9, -4);
        ctx.lineTo(15, 0);
        ctx.lineTo(9, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.moveTo(-9, -3);
        ctx.lineTo(-18 - Math.random() * 6, 0);
        ctx.lineTo(-9, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (p > 0.85) text(ctx, "💥", to.x, to.y - 24, { size: 26 });
      } else if (projectile.kind === "laser") {
        const alpha = Math.sin(p * Math.PI);
        const beam = ctx.createLinearGradient(to.x, 0, to.x, to.y);
        beam.addColorStop(0, `rgba(244,63,94,${alpha * 0.15})`);
        beam.addColorStop(0.8, `rgba(244,63,94,${alpha * 0.75})`);
        beam.addColorStop(1, `rgba(255,255,255,${alpha})`);
        ctx.fillStyle = beam;
        ctx.fillRect(to.x - 8, 0, 16, to.y);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(to.x, to.y, 22 * alpha + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(to.x, 34);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(-12, -8, 24, 16);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(-20, -3, 8, 6);
        ctx.fillRect(12, -3, 8, 6);
        ctx.restore();
      } else if (projectile.kind === "ufo") {
        const alpha = Math.sin(p * Math.PI);
        ctx.save();
        ctx.globalAlpha = 0.8 * alpha;
        const beamGrad = ctx.createLinearGradient(to.x, to.y - 120, to.x, to.y);
        beamGrad.addColorStop(0, "rgba(163,230,53,0)");
        beamGrad.addColorStop(1, "rgba(163,230,53,0.5)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(to.x - 12, to.y - 120);
        ctx.lineTo(to.x + 12, to.y - 120);
        ctx.lineTo(to.x + 38, to.y);
        ctx.lineTo(to.x - 38, to.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#a3e635";
        ctx.beginPath();
        ctx.ellipse(to.x, to.y - 126, 34, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d9f99d";
        ctx.beginPath();
        ctx.ellipse(to.x, to.y - 132, 18, 10, 0, Math.PI, 0);
        ctx.fill();
        ctx.restore();
      } else {
        // EMP: vòng sét lan toả.
        const alpha = 1 - p;
        ctx.save();
        ctx.strokeStyle = `rgba(250,204,21,${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(to.x, to.y, 20 + p * 70, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const angle = i * 1.7 + p * 3;
          ctx.beginPath();
          ctx.moveTo(to.x + Math.cos(angle) * 14, to.y + Math.sin(angle) * 14);
          ctx.lineTo(to.x + Math.cos(angle + 0.4) * (34 + p * 50), to.y + Math.sin(angle + 0.4) * (34 + p * 50));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawFxLayer(ctx, snapshot.fx, now);
  };
};
