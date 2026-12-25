import type { ShoveTheSnowSnapshot, TikplaySnapshot } from "@vlg/shared";
import {
  WORLD_H,
  WORLD_W,
  clamp,
  drawFxLayer,
  hexToRgba,
  roundedRect,
  text,
  type Ctx,
} from "./draw";
import type { Renderer } from "./tankClash";

const SNOW_W = 96;
const SNOW_H = 54;

const drawHouse = (ctx: Ctx, x: number, y: number, w: number, h: number, wall: string, roof: string, lit: boolean): void => {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  roundedRect(ctx, x + 6, y + h - 4, w, 10, 5);
  ctx.fill();
  // Tường.
  roundedRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = wall;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Mái.
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 6);
  ctx.lineTo(x + w / 2, y - h * 0.55);
  ctx.lineTo(x + w + 10, y + 6);
  ctx.closePath();
  ctx.fillStyle = roof;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.stroke();
  ctx.strokeStyle = "rgba(248,250,252,0.95)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 6);
  ctx.lineTo(x + w / 2, y - h * 0.53);
  ctx.lineTo(x + w + 8, y + 6);
  ctx.stroke();
  // Cửa sổ.
  for (let i = 0; i < 3; i++) {
    const wx = x + 12 + i * ((w - 24) / 3);
    const wy = y + h * 0.3;
    roundedRect(ctx, wx, wy, (w - 24) / 3 - 6, h * 0.28, 3);
    ctx.fillStyle = lit ? "#fde68a" : "#334155";
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (lit) {
      ctx.fillStyle = "rgba(253,230,138,0.16)";
      ctx.beginPath();
      ctx.ellipse(wx + 9, wy + 9, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Cửa.
  roundedRect(ctx, x + w / 2 - 10, y + h - 22, 20, 22, 3);
  ctx.fillStyle = "#4a2c17";
  ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(x + w / 2 + 5, y + h - 11, 2, 0, Math.PI * 2);
  ctx.fill();
  // Chuỗi đèn.
  const colors = ["#f87171", "#fbbf24", "#4ade80", "#60a5fa", "#f472b6"];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = colors[i % colors.length]!;
    ctx.beginPath();
    ctx.arc(x + 6 + i * ((w - 12) / 7), y + 10 + Math.sin(i * 1.3) * 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
};

const paintGround = (): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  bg.addColorStop(0, "#0b1d2e");
  bg.addColorStop(0.5, "#12324a");
  bg.addColorStop(1, "#0a1a2a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Quảng trường đá lát.
  roundedRect(ctx, 60, 90, WORLD_W - 120, WORLD_H - 150, 30);
  const stone = ctx.createLinearGradient(0, 90, 0, WORLD_H);
  stone.addColorStop(0, "#3b4a5a");
  stone.addColorStop(1, "#26333f");
  ctx.fillStyle = stone;
  ctx.fill();
  ctx.save();
  roundedRect(ctx, 60, 90, WORLD_W - 120, WORLD_H - 150, 30);
  ctx.clip();
  ctx.strokeStyle = "rgba(148,163,184,0.22)";
  ctx.lineWidth = 2;
  for (let y = 100; y < WORLD_H; y += 34) {
    const offset = (Math.floor(y / 34) % 2) * 32;
    for (let x = 40 + offset; x < WORLD_W; x += 64) {
      roundedRect(ctx, x, y, 58, 28, 6);
      ctx.stroke();
    }
  }
  // Vũng nước / phản chiếu.
  ctx.fillStyle = "rgba(96,165,250,0.08)";
  ctx.beginPath();
  ctx.ellipse(420, 360, 160, 60, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(860, 480, 220, 70, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bồn cỏ hai bên.
  for (const [x, y, w, h] of [
    [70, 500, 180, 120],
    [WORLD_W - 250, 120, 160, 180],
    [WORLD_W - 230, 520, 150, 100],
  ] as Array<[number, number, number, number]>) {
    roundedRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = "rgba(20,83,45,0.55)";
    ctx.fill();
    ctx.strokeStyle = "rgba(74,222,128,0.15)";
    ctx.stroke();
  }
  return canvas;
};

const paintProps = (): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Hàng nhà trên cùng.
  const homes: Array<[number, number, number, number, string, string]> = [
    [40, 44, 150, 92, "#5f3b2a", "#7f1d1d"],
    [220, 30, 170, 100, "#3f4d63", "#1e3a8a"],
    [430, 40, 140, 84, "#5b4636", "#14532d"],
    [WORLD_W - 620, 34, 160, 92, "#4a3b52", "#581c87"],
    [WORLD_W - 430, 42, 150, 88, "#5f3b2a", "#7f1d1d"],
    [WORLD_W - 250, 32, 170, 100, "#3f4d63", "#1e3a8a"],
  ];
  for (const [x, y, w, h, wall, roof] of homes) drawHouse(ctx, x, y, w, h, wall, roof, true);
  drawHouse(ctx, -30, 300, 150, 96, "#5b4636", "#14532d", true);
  drawHouse(ctx, WORLD_W - 130, 300, 160, 100, "#4a3b52", "#581c87", true);
  drawHouse(ctx, 20, 520, 140, 88, "#5f3b2a", "#7f1d1d", true);
  drawHouse(ctx, WORLD_W - 160, 520, 150, 92, "#3f4d63", "#1e3a8a", true);

  // Cây thông Giáng sinh lớn.
  const treeX = WORLD_W / 2;
  const treeY = 88;
  ctx.save();
  ctx.translate(treeX, treeY);
  for (let tier = 0; tier < 4; tier++) {
    const width = 130 - tier * 22;
    const y = tier * 42;
    ctx.beginPath();
    ctx.moveTo(0, y - 40);
    ctx.lineTo(width / 2, y + 34);
    ctx.lineTo(-width / 2, y + 34);
    ctx.closePath();
    ctx.fillStyle = tier % 2 === 0 ? "#166534" : "#15803d";
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.stroke();
    ctx.strokeStyle = "rgba(248,250,252,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-width / 2, y + 34);
    ctx.lineTo(0, y - 40);
    ctx.lineTo(width / 2, y + 34);
    ctx.stroke();
  }
  ctx.fillStyle = "#78350f";
  ctx.fillRect(-12, 160, 24, 26);
  const baubles = ["#f87171", "#fbbf24", "#38bdf8", "#f472b6", "#4ade80"];
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = baubles[i % baubles.length]!;
    ctx.beginPath();
    ctx.arc(Math.sin(i * 2.4) * 46, 20 + (i % 12) * 14, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.moveTo(0, -66);
  ctx.lineTo(10, -48);
  ctx.lineTo(-10, -48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Quà dưới cây.
  for (const [x, y, color] of [
    [treeX - 70, 250, "#ef4444"],
    [treeX - 40, 262, "#22c55e"],
    [treeX + 34, 256, "#3b82f6"],
    [treeX + 62, 244, "#f59e0b"],
  ] as Array<[number, number, string]>) {
    roundedRect(ctx, x, y, 26, 22, 4);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillRect(x + 10, y, 5, 22);
    ctx.fillRect(x, y + 8, 26, 5);
  }

  // Nhà nguyện / vọng lâu trái.
  ctx.save();
  ctx.translate(180, 330);
  ctx.fillStyle = "#e2e8f0";
  roundedRect(ctx, -56, 20, 112, 42, 6);
  ctx.fill();
  ctx.fillStyle = "#7f1d1d";
  ctx.beginPath();
  ctx.moveTo(-74, 24);
  ctx.lineTo(0, -46);
  ctx.lineTo(74, 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(248,250,252,0.9)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-72, 24);
  ctx.lineTo(0, -44);
  ctx.lineTo(72, 24);
  ctx.stroke();
  for (const lx of [-40, -14, 14, 40]) {
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(lx, 42, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sạp chợ phải.
  ctx.save();
  ctx.translate(WORLD_W - 190, 330);
  ctx.fillStyle = "#4a2c17";
  ctx.fillRect(-70, 18, 140, 52);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#ef4444" : "#f8fafc";
    ctx.fillRect(-74 + i * 21, -8, 21, 26);
  }
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(-54, 32, 28, 18);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-16, 32, 28, 18);
  ctx.fillStyle = "#4ade80";
  ctx.fillRect(22, 32, 28, 18);
  ctx.restore();

  // Ghế dài.
  for (const [x, y] of [
    [330, 620],
    [900, 620],
    [330, 170],
  ] as Array<[number, number]>) {
    ctx.fillStyle = "#5b4636";
    roundedRect(ctx, x, y, 70, 10, 4);
    ctx.fill();
    ctx.fillRect(x + 6, y + 10, 6, 12);
    ctx.fillRect(x + 58, y + 10, 6, 12);
    ctx.fillStyle = "rgba(248,250,252,0.7)";
    roundedRect(ctx, x, y - 3, 70, 5, 3);
    ctx.fill();
  }

  return canvas;
};

const drawLamp = (ctx: Ctx, x: number, y: number, now: number): void => {
  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x - 3, y, 6, 52);
  ctx.fillStyle = "#1e293b";
  roundedRect(ctx, x - 11, y - 20, 22, 24, 6);
  ctx.fill();
  ctx.fillStyle = "#fde68a";
  roundedRect(ctx, x - 7, y - 16, 14, 16, 4);
  ctx.fill();
  const glow = ctx.createRadialGradient(x, y - 8, 0, x, y - 8, 70 + Math.sin(now / 600 + x) * 6);
  glow.addColorStop(0, "rgba(253,230,138,0.4)");
  glow.addColorStop(1, "rgba(253,230,138,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 8, 80, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const drawHelper = (ctx: Ctx, kind: string, x: number, y: number, now: number, progress: number): void => {
  ctx.save();
  ctx.translate(x, y);
  const bob = Math.sin(now / 150) * 2;
  if (kind === "penguin") {
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.ellipse(0, bob, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.ellipse(0, bob + 3, 9, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(-4, bob - 8);
    ctx.lineTo(6, bob - 5);
    ctx.lineTo(-4, bob - 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-8, bob + 15, 7, 4);
    ctx.fillRect(2, bob + 15, 7, 4);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-10, bob + 7, 20, 4);
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-4, bob - 6, 2, 0, Math.PI * 2);
    ctx.arc(4, bob - 6, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "reindeer") {
    ctx.fillStyle = "#7c4a2d";
    roundedRect(ctx, -16, bob - 2, 30, 14, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14, bob - 6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d6b16a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12, bob - 12);
    ctx.lineTo(8, bob - 24);
    ctx.lineTo(4, bob - 20);
    ctx.moveTo(12, bob - 12);
    ctx.lineTo(18, bob - 24);
    ctx.lineTo(22, bob - 20);
    ctx.stroke();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(21, bob - 6, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1f2937";
    for (const lx of [-12, -4, 6]) ctx.fillRect(lx, bob + 10, 4, 8);
  } else if (kind === "elf") {
    ctx.fillStyle = "#16a34a";
    roundedRect(ctx, -9, bob - 2, 18, 18, 6);
    ctx.fill();
    ctx.fillStyle = "#fcd34d";
    ctx.beginPath();
    ctx.arc(0, bob - 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-9, bob - 12);
    ctx.lineTo(10, bob - 14);
    ctx.lineTo(-2, bob - 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-3, bob - 9, 1.5, 0, Math.PI * 2);
    ctx.arc(3, bob - 9, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, bob + 4);
    ctx.lineTo(22, bob - 12);
    ctx.stroke();
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(18, bob - 18, 10, 8);
  } else if (kind === "plow") {
    ctx.fillStyle = "#b91c1c";
    roundedRect(ctx, -22, bob - 8, 34, 18, 6);
    ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-12, bob + 12, 6, 0, Math.PI * 2);
    ctx.arc(4, bob + 12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(14, bob - 14);
    ctx.lineTo(30, bob - 2);
    ctx.lineTo(14, bob + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#7c4a2d";
    roundedRect(ctx, 8, bob - 16, 12, 8, 3);
    ctx.fill();
  } else {
    // Ông già Noel trên xe trượt.
    ctx.fillStyle = "#dc2626";
    roundedRect(ctx, -26, bob - 4, 44, 14, 6);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    roundedRect(ctx, -30, bob + 8, 52, 6, 3);
    ctx.fill();
    ctx.fillStyle = "#fcd34d";
    ctx.beginPath();
    ctx.arc(-14, bob - 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-22, bob - 14);
    ctx.lineTo(-6, bob - 16);
    ctx.lineTo(-14, bob - 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#7c4a2d";
    for (const ox of [22, 34]) {
      roundedRect(ctx, ox, bob + 2, 14, 8, 4);
      ctx.fill();
    }
  }
  ctx.restore();

  // Tiến trình hành động.
  ctx.save();
  ctx.strokeStyle = hexToRgba("#ffffff", 0.65);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y - 30, 4, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
};

export const createShoveTheSnowRenderer = (): Renderer => {
  const ground = paintGround();
  const props = paintProps();
  const gridCanvas = document.createElement("canvas");
  gridCanvas.width = SNOW_W;
  gridCanvas.height = SNOW_H;
  const gridCtx = gridCanvas.getContext("2d");
  const imageData = gridCtx ? gridCtx.createImageData(SNOW_W, SNOW_H) : null;
  let lastStamp = -1;

  return (ctx, snapshot, now) => {
    if (snapshot.game !== "shove-the-snow") return;
    const snap = snapshot as ShoveTheSnowSnapshot;
    const data = snap.data;

    ctx.drawImage(ground, 0, 0);

    // Lớp tuyết: cập nhật offscreen khi snapshot mới.
    if (gridCtx && imageData && snap.serverTime !== lastStamp) {
      lastStamp = snap.serverTime;
      const pixels = imageData.data;
      for (let i = 0; i < data.grid.length && i < SNOW_W * SNOW_H; i++) {
        const depth = clamp(data.grid[i] ?? 0, 0, 1);
        const offset = i * 4;
        const gx = i % SNOW_W;
        const gy = Math.floor(i / SNOW_W);
        const tint = Math.sin(gx * 0.55) * 4 + Math.cos(gy * 0.7) * 4;
        pixels[offset] = 234 + tint;
        pixels[offset + 1] = 242 + tint;
        pixels[offset + 2] = 251;
        pixels[offset + 3] = Math.round(depth * 232);
      }
      gridCtx.putImageData(imageData, 0, 0);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(gridCanvas, 0, 0, WORLD_W, WORLD_H);
    ctx.restore();

    ctx.drawImage(props, 0, 0);
    for (const [x, y] of [
      [300, 420],
      [980, 420],
      [640, 640],
      [120, 200],
      [1160, 220],
    ] as Array<[number, number]>) {
      drawLamp(ctx, x, y, now);
    }

    // Trợ giúp từ chat.
    for (const helper of data.helpers) {
      drawHelper(ctx, helper.kind, helper.x * WORLD_W, helper.y * WORLD_H, now, helper.progress);
      roundedRect(ctx, helper.x * WORLD_W - 34, helper.y * WORLD_H - 48, 68, 13, 6);
      ctx.fillStyle = "rgba(15,23,42,0.8)";
      ctx.fill();
      text(ctx, helper.name, helper.x * WORLD_W, helper.y * WORLD_H - 41.5, { size: 9, maxWidth: 62, shadow: false });
    }

    // Yêu tinh tinh nghịch.
    if (data.elf.state !== "hidden") {
      const x = data.elf.x * WORLD_W;
      const y = data.elf.y * WORLD_H;
      ctx.save();
      ctx.translate(x, y);
      const wobble = Math.sin(now / 120) * 3;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.ellipse(0, 16, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = data.elf.state === "stunned" ? "#94a3b8" : "#166534";
      roundedRect(ctx, -10, -4, 20, 20, 7);
      ctx.fill();
      ctx.fillStyle = "#86efac";
      ctx.beginPath();
      ctx.arc(wobble, -12, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b91c1c";
      ctx.beginPath();
      ctx.moveTo(-8, -16);
      ctx.lineTo(12, -18);
      ctx.lineTo(2, -30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(-3 + wobble, -12, 2, 0, Math.PI * 2);
      ctx.arc(4 + wobble, -12, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(-4 + wobble, -9, 1.5, 0, Math.PI * 2);
      ctx.arc(5 + wobble, -9, 1.5, 0, Math.PI * 2);
      ctx.fill();
      if (data.elf.state === "stunned") {
        for (let i = 0; i < 3; i++) text(ctx, "✦", Math.cos(now / 200 + i * 2) * 14, -30, { size: 10, color: "#fde047", shadow: false });
      }
      ctx.restore();
    }

    // Xẻng.
    const sx = data.shovel.x * WORLD_W;
    const sy = data.shovel.y * WORLD_H;
    const frozen = data.frozenUntil > now;
    ctx.save();
    ctx.translate(sx, sy);
    if (data.shovel.active && !frozen) {
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = "rgba(147,197,253,0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, data.shovel.radius * WORLD_W, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.rotate(-0.35 + Math.sin(now / 300) * (data.shovel.active ? 0.08 : 0.02));
    ctx.fillStyle = "#1d4ed8";
    roundedRect(ctx, -20, -30, 40, 34, 8);
    ctx.fill();
    ctx.fillStyle = "#3b82f6";
    roundedRect(ctx, -16, -27, 32, 22, 5);
    ctx.fill();
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(6, -62);
    ctx.stroke();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(6, -62);
    ctx.lineTo(22, -74);
    ctx.stroke();
    ctx.restore();

    // Tên người điều khiển xẻng.
    roundedRect(ctx, sx - 44, sy + 18, 88, 14, 6);
    ctx.fillStyle = "rgba(15,23,42,0.8)";
    ctx.fill();
    text(ctx, `${frozen ? "🧊 " : ""}${data.shovel.ownerName}`, sx, sy + 25, { size: 9, maxWidth: 82, shadow: false });

    // Bão tuyết.
    if (data.blizzardUntil > now) {
      ctx.save();
      ctx.fillStyle = "rgba(226,232,240,0.10)";
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.strokeStyle = "rgba(248,250,252,0.55)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 140; i++) {
        const x = (i * 89 + now / 2) % WORLD_W;
        const y = (i * 53 + now / 3) % WORLD_H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 14, y + 5);
        ctx.stroke();
      }
      text(ctx, "BÃO TUYẾT", WORLD_W / 2, 90, { size: 26, color: "rgba(226,232,240,0.85)" });
      ctx.restore();
    }

    // Chữ nổi.
    for (const floater of data.floaters) {
      const p = clamp((now - floater.bornAt) / 2200, 0, 1);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      text(ctx, floater.text, floater.x * WORLD_W, floater.y * WORLD_H - p * 54, { size: 20, color: floater.color });
      ctx.restore();
    }

    drawFxLayer(ctx, snapshot.fx, now);
  };
};
