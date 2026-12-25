import { MARBLE_TRACKS, marbleTrackPoint } from "@vlg/shared";
import type { MarbleRushSnapshot, MarbleView } from "@vlg/shared";
import { MARBLE_FRAME_H, MARBLE_FRAME_W } from "../hud/theme";
import {
  clamp,
  easeOutCubic,
  hexToRgba,
  roundedRect,
  shade,
  smooth,
  sparkle,
  text,
  type Ctx,
} from "./draw";
import type { Renderer } from "./tankClash";

// Marble Rush chạy trong khung dọc 9:16 (607.5×1080): world vẽ trùng kích thước khung.
const WORLD_W = MARBLE_FRAME_W;
const WORLD_H = MARBLE_FRAME_H;
// Đường đua (và cổng đích) chỉ nằm trong dải giữa HUD trên (kết thúc ~336) và HUD dưới (bắt đầu ~778)
// để toàn bộ cuộc đua + cổng đích luôn nhìn thấy, không bị panel che.
const TRACK_TOP = 376;
const TRACK_BOTTOM = 762;

const trackPointWorld = (trackIndex: number, t: number): { x: number; y: number; angle: number } => {
  const mapY = (normY: number): number => TRACK_TOP + clamp((normY - 0.05) / 0.9, 0, 1) * (TRACK_BOTTOM - TRACK_TOP);
  const point = marbleTrackPoint(trackIndex, t);
  // Góc tiếp tuyến tính lại theo toạ độ world (world dọc lệch tỉ lệ so với toạ độ chuẩn hoá).
  const a = marbleTrackPoint(trackIndex, Math.max(0, t - 0.004));
  const b = marbleTrackPoint(trackIndex, Math.min(1, t + 0.004));
  const dx = (b.x - a.x) * WORLD_W;
  const dy = mapY(b.y) - mapY(a.y);
  const angle = Math.abs(dx) + Math.abs(dy) > 1e-6 ? Math.atan2(dy, dx) : point.angle;
  return { x: point.x * WORLD_W, y: mapY(point.y), angle };
};

const eventWorld = (trackIndex: number, x: number, y: number): { x: number; y: number } => {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return trackPointWorld(trackIndex, 0.5);
  const trackY = TRACK_TOP + clamp((y - 0.05) / 0.9, 0, 1) * (TRACK_BOTTOM - TRACK_TOP);
  return { x: clamp(x, 0, 1) * WORLD_W, y: trackY };
};

const paintMarbleBackground = (trackIndex: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(WORLD_W);
  canvas.height = Math.round(WORLD_H);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const track = MARBLE_TRACKS[trackIndex] ?? MARBLE_TRACKS[0]!;

  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, track.sky[0]);
  sky.addColorStop(1, track.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Sao nền.
  let seed = 31 + trackIndex * 13;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 110; i++) {
    const x = random() * WORLD_W;
    const y = random() * WORLD_H * 0.75;
    const r = random() * 1.8 + 0.4;
    ctx.fillStyle = `rgba(255,255,255,${0.2 + random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Đảo bay / núi xa.
  for (let i = 0; i < 8; i++) {
    const x = random() * WORLD_W;
    const y = 70 + random() * 430;
    const w = 70 + random() * 110;
    ctx.fillStyle = hexToRgba(shade(track.sky[1], 25), 0.55);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w / 3, y + 34);
    ctx.lineTo(x - w / 4, y + 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexToRgba("#ffffff", 0.16);
    ctx.fillRect(x - w / 3, y + 2, w * 0.5, 4);
  }

  // Mây.
  for (let i = 0; i < 9; i++) {
    const x = random() * WORLD_W;
    const y = 50 + random() * 520;
    ctx.fillStyle = hexToRgba("#ffffff", 0.08 + random() * 0.08);
    ctx.beginPath();
    ctx.ellipse(x, y, 64 + random() * 58, 14 + random() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Đường đua bi (chạy dọc khung).
  const samples: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 220; i++) samples.push(trackPointWorld(trackIndex, i / 220));
  const path = () => {
    ctx.beginPath();
    samples.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
  };

  // Cột đỡ.
  for (let i = 10; i < 220; i += 20) {
    const point = samples[i];
    if (!point) continue;
    ctx.strokeStyle = hexToRgba(track.rail, 0.18);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y + 8);
    ctx.lineTo(point.x + 8, WORLD_H);
    ctx.stroke();
  }

  path();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 34;
  ctx.lineCap = "round";
  ctx.stroke();
  path();
  ctx.strokeStyle = shade(track.rail, -30);
  ctx.lineWidth = 25;
  ctx.stroke();
  path();
  ctx.strokeStyle = track.rail;
  ctx.lineWidth = 15;
  ctx.stroke();
  path();
  ctx.strokeStyle = hexToRgba("#ffffff", 0.55);
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Điểm sáng trên ray.
  for (let i = 0; i < 220; i += 9) {
    const point = samples[i];
    if (!point) continue;
    ctx.fillStyle = hexToRgba(track.glow, 0.5);
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cổng đích (giữ ngang để dễ đọc).
  const finish = trackPointWorld(trackIndex, 0.97);
  ctx.save();
  ctx.translate(finish.x, finish.y);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(-48, -44, 8, 60);
  ctx.fillRect(40, -44, 8, 60);
  for (let i = 0; i < 13; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#f8fafc" : "#111827";
    ctx.fillRect(-48 + i * 6.78, -48, 6.78, 11);
  }
  text(ctx, "FINISH", 0, -60, { size: 12, color: "#fde68a", shadow: false });
  ctx.restore();

  return canvas;
};

const drawMarble = (ctx: Ctx, marble: MarbleView, x: number, y: number, now: number, scale = 1): void => {
  const radius = 11 * scale;
  const spin = marble.spin + now / 300;

  ctx.save();
  ctx.translate(x, y);
  // Bóng trên ray.
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.85, radius * 0.9, radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thuỷ tinh.
  const grad = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.1, 0, 0, radius);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.25, hexToRgba(marble.color, 0.95));
  grad.addColorStop(0.6, marble.color);
  grad.addColorStop(0.85, marble.color2);
  grad.addColorStop(1, shade(marble.color2, -40));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Xoáy bên trong.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(spin);
  ctx.strokeStyle = hexToRgba("#ffffff", 0.75);
  ctx.lineWidth = radius * 0.3;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 1.2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(marble.color2, 0.9);
  ctx.lineWidth = radius * 0.22;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.7, Math.PI, Math.PI * 1.8);
  ctx.stroke();
  ctx.restore();

  // Chấm sáng.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(-radius * 0.35, -radius * 0.42, radius * 0.22, radius * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

export const createMarbleRushRenderer = (): Renderer => {
  const cache = new Map<string, number>();
  const backgrounds = new Map<number, HTMLCanvasElement>();

  return (ctx, snapshot, now) => {
    if (snapshot.game !== "marble-rush") return;
    const snap = snapshot as MarbleRushSnapshot;
    const trackIndex = snap.data.trackIndex;
    if (!backgrounds.has(trackIndex)) backgrounds.set(trackIndex, paintMarbleBackground(trackIndex));
    const background = backgrounds.get(trackIndex);
    if (background) ctx.drawImage(background, 0, 0, WORLD_W, WORLD_H);

    const data = snap.data;

    // Bão: tối trời + mưa.
    if (data.storm) {
      ctx.fillStyle = "rgba(15,23,42,0.45)";
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.strokeStyle = "rgba(196,181,253,0.35)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97 + now / 4) % WORLD_W;
        const y = (i * 61 + now / 2) % WORLD_H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 6, y + 20);
        ctx.stroke();
      }
    }

    const ranked = [...data.marbles].sort((a, b) => a.rank - b.rank);
    const rankById = new Map(ranked.map((marble) => [marble.id, marble.rank]));

    for (const marble of ranked) {
      const cached = cache.get(`${marble.id}:p`);
      if (cached === undefined || Math.abs(cached - marble.progress) > 0.14) cache.set(`${marble.id}:p`, marble.progress);
      const progress = smooth(cache, `${marble.id}:p`, marble.progress, 0.24);
      const rank = rankById.get(marble.id) ?? 1;
      const stagger = Math.min(0.1, (rank - 1) * 0.01);
      const display = clamp(progress - stagger, 0, 0.999);
      const point = trackPointWorld(trackIndex, display);
      const lane = ((rank % 7) - 3) * 14;
      const x = point.x + Math.cos(point.angle + Math.PI / 2) * lane;
      const y = point.y + Math.sin(point.angle + Math.PI / 2) * lane;

      if (marble.boost) {
        for (let i = 0; i < 5; i++) {
          const back = trackPointWorld(trackIndex, clamp(progress - i * 0.008, 0, 0.999));
          ctx.fillStyle = hexToRgba(i % 2 === 0 ? "#fb923c" : "#fde047", 0.55 - i * 0.1);
          ctx.beginPath();
          ctx.arc(back.x, back.y, 11 - i * 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawMarble(ctx, marble, x, y, now, marble.finished ? 1.15 : 1);

      if (rank <= 5 || marble.boost) {
        roundedRect(ctx, x - 35, y - 35, 70, 15, 6);
        ctx.fillStyle = hexToRgba(marble.color, 0.85);
        ctx.fill();
        text(ctx, marble.name, x, y - 27.5, { size: 9.5, maxWidth: 64, shadow: false });
      }
      if (rank <= 3) text(ctx, ["👑", "②", "③"][rank - 1] ?? "", x + 21, y - 20, { size: 13, color: "#fde68a", shadow: false });
    }

    // Sự kiện (toạ độ normalized 0..1 của server → world dọc).
    for (const event of data.events) {
      const p = clamp((now - event.bornAt) / Math.max(1, event.until - event.bornAt), 0, 1);
      const target = eventWorld(trackIndex, event.x, event.y);
      if (event.kind === "bomb") {
        const from = { x: WORLD_W * 0.5, y: WORLD_H + 40 };
        const x = from.x + (target.x - from.x) * easeOutCubic(p);
        const y = from.y + (target.y - from.y) * easeOutCubic(p);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(now / 90);
        ctx.fillStyle = "#111827";
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#a78bfa";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = "#c4b5fd";
        ctx.beginPath();
        ctx.arc(-5, -5, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(6, -14);
        ctx.quadraticCurveTo(16, -24, 12, -32);
        ctx.stroke();
        text(ctx, "✦", 12, -34, { size: 18, color: "#fde047" });
        ctx.restore();
        if (p > 0.9) {
          const boom = ctx.createRadialGradient(target.x, target.y, 0, target.x, target.y, 96);
          boom.addColorStop(0, "rgba(255,255,255,0.9)");
          boom.addColorStop(0.4, "rgba(167,139,250,0.8)");
          boom.addColorStop(1, "rgba(167,139,250,0)");
          ctx.fillStyle = boom;
          ctx.beginPath();
          ctx.arc(target.x, target.y, 96, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (event.kind === "banana") {
        const drop = easeOutCubic(p);
        const y = -40 + (target.y + 40) * drop;
        ctx.save();
        ctx.translate(target.x, y);
        ctx.rotate(p * Math.PI * 2);
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.ellipse(0, 0, 25, 12, 0.4, 0, Math.PI * 1.5);
        ctx.ellipse(0, 0, 25, 12, 0.4, Math.PI * 0.8, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#854d0e";
        ctx.fillRect(-24, 6, 6, 6);
        ctx.restore();
        text(ctx, "🍌", target.x, target.y - 28, { size: 22 });
      } else if (event.kind === "lightning") {
        const alpha = 1 - p;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 4;
        ctx.shadowColor = "#fef08a";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(target.x + 30, 0);
        let cx = target.x + 30;
        let cy = 0;
        while (cy < target.y) {
          cy += 26;
          cx += Math.sin(cy * 0.3 + now / 40) * 14;
          ctx.lineTo(cx, cy);
        }
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
        ctx.restore();
      } else if (event.kind === "storm") {
        const alpha = Math.sin(p * Math.PI) * 0.8;
        text(ctx, "BÃO HỖN LOẠN", WORLD_W / 2, WORLD_H * 0.4, { size: 27, color: `rgba(240,232,255,${alpha})` });
      }
    }

    // FX của server: x là progress 0..1 trên đường đua → map ra toạ độ world dọc.
    for (const effect of snapshot.fx) {
      const p = (now - effect.bornAt) / Math.max(1, effect.ttl);
      if (p < 0 || p > 1) continue;
      const point = trackPointWorld(trackIndex, clamp(effect.x, 0, 1));
      const x = point.x;
      const y = point.y - p * 38;
      const alpha = 1 - p;
      if (effect.kind.includes("hit") || effect.kind === "punch") {
        sparkle(ctx, x, y, 15 * (1 - p) + 5, effect.color, now);
      }
      if (effect.label) {
        ctx.save();
        ctx.globalAlpha = alpha;
        text(ctx, effect.label, x, y - 16, { size: 16, color: effect.color, weight: 800 });
        ctx.restore();
      }
    }
  };
};
