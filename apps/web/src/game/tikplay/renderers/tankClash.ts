import type { TankClashSnapshot, TikplaySnapshot, TankClashTankView } from "@vlg/shared";
import {
  WORLD_H,
  WORLD_W,
  bar,
  clamp,
  drawFxLayer,
  easeOutCubic,
  explosion,
  hexToRgba,
  hexagon,
  roundedRect,
  shadowEllipse,
  smooth,
  smoothAngle,
  text,
  type Ctx,
} from "./draw";

export type Renderer = (ctx: Ctx, snapshot: TikplaySnapshot, now: number) => void;

const paintStadium = (ctx: Ctx): void => {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, "#071525");
  sky.addColorStop(1, "#0b1f16");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  const stand = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  stand.addColorStop(0, "#1b2436");
  stand.addColorStop(0.5, "#111827");
  stand.addColorStop(1, "#0b1220");
  roundedRect(ctx, 8, 8, WORLD_W - 16, WORLD_H - 16, 30);
  ctx.fillStyle = stand;
  ctx.fill();
  ctx.strokeStyle = "rgba(245,196,81,0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Khán đài: hàng ghế + khán giả nhiều màu.
  const field = { x: 42, y: 46, w: WORLD_W - 84, h: WORLD_H - 92 };
  const palette = ["#f97316", "#38bdf8", "#facc15", "#f472b6", "#4ade80", "#a78bfa", "#fb7185", "#e2e8f0"];
  let seed = 1337;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let row = 0; row < 3; row++) {
    const inset = 12 + row * 9;
    const alpha = 0.22 + row * 0.08;
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.25})`;
    ctx.lineWidth = 1;
    roundedRect(ctx, inset, inset, WORLD_W - inset * 2, WORLD_H - inset * 2, 24);
    ctx.stroke();
  }
  for (let i = 0; i < 1500; i++) {
    const x = random() * WORLD_W;
    const y = random() * WORLD_H;
    const insideField = x > field.x - 8 && x < field.x + field.w + 8 && y > field.y - 8 && y < field.y + field.h + 8;
    if (insideField) continue;
    ctx.fillStyle = hexToRgba(palette[Math.floor(random() * palette.length)]!, 0.35 + random() * 0.45);
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + random() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sân cỏ.
  const turf = ctx.createLinearGradient(0, field.y, 0, field.y + field.h);
  turf.addColorStop(0, "#1f6b3a");
  turf.addColorStop(0.5, "#238b46");
  turf.addColorStop(1, "#1b5e33");
  ctx.fillStyle = turf;
  roundedRect(ctx, field.x, field.y, field.w, field.h, 18);
  ctx.fill();
  ctx.save();
  roundedRect(ctx, field.x, field.y, field.w, field.h, 18);
  ctx.clip();
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.045)";
    ctx.fillRect(field.x + (i * field.w) / 12, field.y, field.w / 12, field.h);
  }
  // Vạch kẻ sân bóng.
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(field.x + 22, field.y + 22, field.w - 44, field.h - 44);
  ctx.beginPath();
  ctx.moveTo(WORLD_W / 2, field.y + 22);
  ctx.lineTo(WORLD_W / 2, field.y + field.h - 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WORLD_W / 2, WORLD_H / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WORLD_W / 2, WORLD_H / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.fill();
  for (const side of [0, 1]) {
    const x = side === 0 ? field.x + 22 : field.x + field.w - 22;
    ctx.strokeRect(side === 0 ? x : x - 120, WORLD_H / 2 - 92, 120, 184);
    ctx.strokeRect(side === 0 ? x : x - 46, WORLD_H / 2 - 42, 46, 84);
  }
  ctx.restore();

  // Đèn sân: bốn góc.
  for (const [x, y] of [
    [24, 24],
    [WORLD_W - 24, 24],
    [24, WORLD_H - 24],
    [WORLD_W - 24, WORLD_H - 24],
  ] as Array<[number, number]>) {
    ctx.fillStyle = "#0f172a";
    roundedRect(ctx, x - 14, y - 8, 28, 16, 5);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x - 9 + i * 6, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

const drawTank = (
  ctx: Ctx,
  tank: TankClashTankView,
  position: { x: number; y: number },
  angle: number,
  turret: number,
  now: number,
): void => {
  if (!tank.alive) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(position.x, position.y, 18, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(tank.color, 0.4);
    ctx.fill();
    text(ctx, `${tank.respawnIn}s`, position.x, position.y, { size: 13, color: "#e2e8f0" });
    ctx.restore();
    return;
  }

  const power = tank.power;
  const crazy = tank.crazy;
  const scale = power ? 1.28 : 1;
  const rainbow = `hsl(${(now / 6) % 360} 92% 62%)`;
  const body = crazy ? rainbow : power ? "#fbbf24" : tank.color;
  const bodyDark = crazy ? `hsl(${((now / 6) + 40) % 360} 92% 45%)` : power ? "#d97706" : tank.color;

  shadowEllipse(ctx, position.x + 4, position.y + 6, 24 * scale, 12 * scale, 0.45);
  ctx.save();
  ctx.translate(position.x, position.y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Bánh xích.
  for (const side of [-1, 1]) {
    roundedRect(ctx, -15, side * 9 - 4.5, 30, 9, 3);
    ctx.fillStyle = "#111827";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    for (let i = -12; i <= 12; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, side * 9 - 3.5);
      ctx.lineTo(i, side * 9 + 3.5);
      ctx.stroke();
    }
  }

  // Thân xe.
  const grad = ctx.createLinearGradient(-12, -10, 12, 10);
  grad.addColorStop(0, body);
  grad.addColorStop(1, bodyDark);
  roundedRect(ctx, -13, -9, 26, 18, 5);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  roundedRect(ctx, -8, -5, 12, 10, 2);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fill();

  // Tháp pháo.
  ctx.rotate(turret - angle);
  ctx.beginPath();
  ctx.arc(0, 0, power ? 9 : 7.5, 0, Math.PI * 2);
  ctx.fillStyle = power ? "#fde68a" : crazy ? "#ffffff" : body;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.stroke();
  const barrels = power ? [-4, 4] : [0];
  for (const offset of barrels) {
    roundedRect(ctx, 4, offset - 2, power ? 25 : 21, 4, 2);
    ctx.fillStyle = "#334155";
    ctx.fill();
    roundedRect(ctx, (power ? 25 : 21) + 4, offset - 2.8, 5, 5.6, 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
  }
  ctx.restore();

  // Khiên lục giác.
  if (tank.shieldHp > 0 && tank.shieldUntil * 1000 > now) {
    const pulse = 0.55 + Math.sin(now / 120) * 0.15;
    ctx.save();
    hexagon(ctx, position.x, position.y, 27 + (power ? 5 : 0));
    ctx.strokeStyle = hexToRgba("#38bdf8", pulse);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    hexagon(ctx, position.x, position.y, 23 + (power ? 5 : 0));
    ctx.fillStyle = hexToRgba("#38bdf8", 0.09);
    ctx.fill();
    ctx.restore();
  }

  // Thanh máu + tên.
  bar(ctx, position.x - 19, position.y - 32, 38, 4.5, tank.hp / Math.max(1, tank.maxHp), tank.hp / tank.maxHp > 0.5 ? "#4ade80" : tank.hp / tank.maxHp > 0.25 ? "#facc15" : "#f87171");
  roundedRect(ctx, position.x - 40, position.y - 48, 80, 13, 6);
  ctx.fillStyle = hexToRgba(power ? "#b45309" : tank.color, 0.92);
  ctx.fill();
  text(ctx, tank.name, position.x, position.y - 41, { size: 10, maxWidth: 74, shadow: false });
  if (power) text(ctx, "★", position.x - 34, position.y - 41, { size: 11, color: "#fde68a", shadow: false });
  if (tank.kills > 0) {
    text(ctx, `${tank.kills}`, position.x + 34, position.y - 41, { size: 10, color: "#fde68a", shadow: false });
  }
};

export const createTankClashRenderer = (): Renderer => {
  const background = document.createElement("canvas");
  background.width = WORLD_W;
  background.height = WORLD_H;
  const bgCtx = background.getContext("2d");
  if (bgCtx) paintStadium(bgCtx);
  const cache = new Map<string, number>();

  return (ctx, snapshot, now) => {
    if (snapshot.game !== "tank-clash") return;
    const snap = snapshot as TankClashSnapshot;
    if (bgCtx) ctx.drawImage(background, 0, 0);

    // Đèn sân động.
    for (const [x, y, phase] of [
      [70, 70, 0],
      [WORLD_W - 70, 70, 1.7],
      [70, WORLD_H - 70, 3.1],
      [WORLD_W - 70, WORLD_H - 70, 4.4],
    ] as Array<[number, number, number]>) {
      const flicker = 0.1 + Math.abs(Math.sin(now / 1400 + phase)) * 0.08;
      const light = ctx.createRadialGradient(x, y, 0, x, y, 260);
      light.addColorStop(0, `rgba(255,244,200,${flicker})`);
      light.addColorStop(1, "rgba(255,244,200,0)");
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(x, y, 260, 0, Math.PI * 2);
      ctx.fill();
    }

    const data = snap.data;

    // Hố đen.
    for (const hole of data.blackHoles) {
      const remaining = hole.until - now;
      const progress = clamp(1 - remaining / 6000, 0, 1);
      const radius = 62 * easeOutCubic(Math.min(1, progress * 3));
      ctx.save();
      const halo = ctx.createRadialGradient(hole.x, hole.y, 0, hole.x, hole.y, radius * 3.4);
      halo.addColorStop(0, "rgba(0,0,0,0.95)");
      halo.addColorStop(0.25, "rgba(88,28,135,0.75)");
      halo.addColorStop(0.6, "rgba(168,85,247,0.22)");
      halo.addColorStop(1, "rgba(168,85,247,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, radius * 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#05010a";
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, radius * 0.7, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(192,132,252,${0.5 - i * 0.12})`;
        ctx.lineWidth = 3 - i;
        const start = now / 260 + (i * Math.PI * 2) / 3;
        ctx.arc(hole.x, hole.y, radius * (0.9 + i * 0.28), start, start + 1.7);
        ctx.stroke();
      }
      text(ctx, hole.ownerName, hole.x, hole.y - radius * 3, { size: 11, color: "#e9d5ff" });
      ctx.restore();
    }

    // Xe tăng.
    for (const tank of data.tanks) {
      const keyX = `${tank.id}:x`;
      const keyY = `${tank.id}:y`;
      const cachedX = cache.get(keyX);
      const cachedY = cache.get(keyY);
      if (cachedX === undefined || cachedY === undefined || Math.hypot(cachedX - tank.x, cachedY - tank.y) > 240) {
        cache.set(keyX, tank.x);
        cache.set(keyY, tank.y);
      }
      const x = smooth(cache, keyX, tank.x, 0.28);
      const y = smooth(cache, keyY, tank.y, 0.28);
      const angle = smoothAngle(cache, `${tank.id}:a`, tank.angle, 0.3);
      const turret = smoothAngle(cache, `${tank.id}:t`, tank.turret, 0.45);
      drawTank(ctx, tank, { x, y }, angle, turret, now);
    }

    // Đạn.
    for (const shell of data.shells) {
      ctx.save();
      const angle = shell.angle;
      if (shell.kind === "missile") {
        ctx.translate(shell.x, shell.y);
        ctx.rotate(angle);
        ctx.fillStyle = "#f8fafc";
        roundedRect(ctx, -6, -2.5, 12, 5, 2.5);
        ctx.fill();
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(-6, -2.5);
        ctx.lineTo(-13 - Math.random() * 4, 0);
        ctx.lineTo(-6, 2.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = hexToRgba(shell.color, 0.45);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(shell.x - Math.cos(angle) * 16, shell.y - Math.sin(angle) * 16);
        ctx.lineTo(shell.x, shell.y);
        ctx.stroke();
        ctx.fillStyle = shell.color;
        ctx.beginPath();
        ctx.arc(shell.x, shell.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff7ed";
        ctx.beginPath();
        ctx.arc(shell.x, shell.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Không kích: máy bay + bom.
    for (const strike of data.airstrikes) {
      const progress = clamp(1 - (strike.until - now) / 2600, 0, 1);
      const dir = strike.x > WORLD_W / 2 ? -1 : 1;
      const planeX = strike.x - dir * 520 + dir * progress * 1040;
      const planeY = strike.y - 230 + Math.sin(progress * Math.PI) * 26;
      ctx.save();
      ctx.translate(planeX, planeY);
      ctx.rotate(dir > 0 ? 0 : Math.PI);
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-18, 0);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#94a3b8";
      roundedRect(ctx, -6, -20, 10, 40, 3);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(8, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      text(ctx, `KHÔNG KÍCH · ${strike.ownerName}`, strike.x, strike.y - 270, { size: 12, color: "#fdba74" });
    }

    // Nổ.
    for (const boom of data.booms) {
      const age = now - boom.bornAt;
      if (age < 0 || age > 1400) continue;
      explosion(ctx, boom.x, boom.y, boom.radius, age / (boom.kind === "airstrike" ? 900 : 700), boom.color);
    }

    drawFxLayer(ctx, snapshot.fx, now);
  };
};
