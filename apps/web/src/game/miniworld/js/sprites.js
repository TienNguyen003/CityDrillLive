// Buildings & characters rendered from the three art kits.
//  - houses / shops / market / barn / fields / decor  -> home kit (+ animation kit details)
//  - NPCs & players                                   -> cityandcharactor character sprites
// Buildings stay inside their footprint; tall decoration goes through the y-sorted pass.
import { cityKit, homeKit, animKit } from './asset_kits.js';
import { PALETTE, hash2, hashString, clamp } from './palette.js';
import { daynight } from './daynight.js';

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function shadowEllipse(ctx, cx, cy, rx, ry, alpha = 0.18) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawLabel(ctx, cx, cy, text, opts = {}) {
  const size = opts.size || 9.5;
  const fontName = `700 ${size}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
  const fontBadge = '800 8px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const clean = String(text || '').replace('Lô nhà ', 'Nhà ');
  ctx.font = fontName;
  let nameW = ctx.measureText(clean).width;
  let badgeW = 0;
  if (opts.badge) {
    ctx.font = fontBadge;
    badgeW = Math.max(22, ctx.measureText(opts.badge).width + 10);
  }
  const maxName = 120;
  const gap = opts.badge ? 4 : 0;
  const w = Math.min(nameW, maxName) + badgeW + gap + 16, h = 16;
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  rr(ctx, cx - w / 2 + 1, cy - h / 2 + 1.5, w, h, 8); ctx.fill();
  ctx.fillStyle = opts.bg || 'rgba(10, 20, 26, 0.84)';
  rr(ctx, cx - w / 2, cy - h / 2, w, h, 8); ctx.fill();
  ctx.strokeStyle = opts.border || 'rgba(255, 216, 107, 0.55)';
  ctx.lineWidth = 1;
  rr(ctx, cx - w / 2 + 0.5, cy - h / 2 + 0.5, w - 1, h - 1, 7.5); ctx.stroke();
  const left = cx - w / 2 + 6;
  if (opts.badge) {
    ctx.fillStyle = opts.badgeBg || '#ffd86b';
    rr(ctx, left, cy - 5.5, badgeW, 11, 5); ctx.fill();
    ctx.fillStyle = '#251702';
    ctx.font = fontBadge;
    ctx.fillText(opts.badge, left + badgeW / 2, cy + 0.5);
  }
  let shown = clean;
  ctx.font = fontName;
  while (shown.length > 4 && ctx.measureText(shown).width > maxName) shown = shown.slice(0, -2);
  if (shown !== clean) shown = shown.trimEnd() + '…';
  ctx.fillStyle = opts.color || '#fff6cc';
  ctx.textAlign = 'left';
  ctx.fillText(shown, left + badgeW + gap, cy + 0.5);
  ctx.textAlign = 'center';
}

// ----------------------------------------------------------------- houses
const HOUSE_STYLES = [
  { roof: ['roof_red_1', 'roof_red_2'], wall: 'wall_plaster', door: 'door_wood', accent: 'window_shutters', pot: ['flower_pot_red', 'flower_pot_yellow'] },
  { roof: ['roof_blue_1', 'roof_blue_2'], wall: 'wall_plaster_blue', door: 'door_blue', accent: 'window', pot: ['flower_pot_pink', 'flower_pot_red'] },
  { roof: ['roof_green_1', 'roof_green_2'], wall: 'wall_wood', door: 'door_red', accent: 'window_shutters', pot: ['flower_pot_yellow', 'flower_pot_pink'] },
  { roof: ['roof_yellow_1', 'roof_yellow_2'], wall: 'wall_brick', door: 'door_wood', accent: 'window', pot: ['flower_pot_red', 'flower_pot_pink'] },
  { roof: ['roof_brown_1', 'roof_brown_2'], wall: 'wall_timber', door: 'door_arch', accent: 'window_arch', pot: ['flower_pot_yellow', 'flower_pot_red'] },
  { roof: ['roof_gray_1', 'roof_gray_2'], wall: 'wall_stone', door: 'door_blue', accent: 'window_shutters', pot: ['flower_pot_pink', 'flower_pot_yellow'] },
];
const SKIN_STYLE = { house_lv1_a: 0, house_lv1_b: 1, house_lv1_c: 2 };

function pickHouseStyle(b) {
  if (Number.isInteger(b.house_style)) return ((b.house_style % HOUSE_STYLES.length) + HOUSE_STYLES.length) % HOUSE_STYLES.length;
  const base = SKIN_STYLE[b.skin_key];
  if (base !== undefined) {
    return (base + Math.floor((b.tile_x || 0) / 2) + (b.tile_y || 0)) % HOUSE_STYLES.length;
  }
  return hashString(`${b.key || ''}|${b.skin_key || ''}|${b.tile_x},${b.tile_y}`) % HOUSE_STYLES.length;
}

function houseGeometry(b, ts) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  const roofTop = y - 13;
  const wallTop = y + 19;
  const wallH = Math.max(30, h - 34);
  const wallBottom = wallTop + wallH;
  return {
    x, y, w, h, cx, roofTop, wallTop, wallH, wallBottom,
    door: { x: cx - 12, y: wallBottom - 34, w: 24, h: 34 },
    win1: { x: x + 5, y: wallTop + 6, w: 20, h: 21 },
    win2: { x: x + w - 25, y: wallTop + 6, w: 20, h: 21 },
    chimney: { x: x + w - 30, y: roofTop - 11, w: 16, h: 22 },
  };
}

function drawHouse(ctx, b, ts, nowMs) {
  const g = houseGeometry(b, ts);
  const st = HOUSE_STYLES[pickHouseStyle(b)];
  const { x, y, w, h, cx } = g;

  // soft contact shadow
  shadowEllipse(ctx, cx, y + h - 4, w / 2 + 5, 9, 0.22);

  // cozy front yard stepping stones
  px(ctx, cx - 10, y + h - 4, 20, 8, '#c5cad6');
  px(ctx, cx - 8, y + h - 3, 16, 2, 'rgba(255,255,255,0.4)');
  px(ctx, cx - 9, y + h + 4, 7, 4, '#b8becd');
  px(ctx, cx + 2, y + h + 6, 8, 4, '#c5cad6');

  // foundation
  px(ctx, x, g.wallBottom - 2, w, y + h - g.wallBottom + 2, '#b0b8c8');
  px(ctx, x, y + h - 5, w, 5, 'rgba(30,40,60,0.3)');
  px(ctx, x, y + h - 7, w, 2, 'rgba(255,255,255,0.28)');

  // walls (2 columns)
  for (let i = 0; i < b.width; i++) homeKit.draw(ctx, st.wall, x + i * ts, g.wallTop, ts + 1, g.wallH);
  px(ctx, x, g.wallBottom - 8, w, 8, 'rgba(30,30,50,0.14)');
  px(ctx, x + w - 4, g.wallTop, 4, g.wallH, 'rgba(30,30,50,0.14)');

  // pitched roof overhang + ridge detail
  const rw = w + 10, rx = x - 5, rh = ts + 8;
  for (let i = 0; i < b.width + 1; i++) {
    const dw = (i === 0 || i === b.width) ? 17 : ts;
    const dx = i === 0 ? rx : rx + 17 + (i - 1) * ts;
    homeKit.draw(ctx, i % 2 === 0 ? st.roof[0] : st.roof[1], dx, g.roofTop, dw, rh);
  }
  px(ctx, rx + 3, g.roofTop + 2, rw - 6, 3, 'rgba(255,255,255,0.24)');
  px(ctx, rx, g.roofTop + rh - 4, rw, 4, 'rgba(18,22,36,0.28)');
  px(ctx, x, g.wallTop, w, 3, 'rgba(0,0,0,0.24)');

  // chimney
  homeKit.draw(ctx, 'chimney', g.chimney.x, g.chimney.y, g.chimney.w, g.chimney.h);
  px(ctx, g.chimney.x - 1, g.chimney.y, g.chimney.w + 2, 4, '#7c8598');

  // door
  homeKit.draw(ctx, st.door, g.door.x, g.door.y, g.door.w, g.door.h);
  px(ctx, g.door.x - 2, g.door.y + g.door.h - 3, g.door.w + 4, 3, '#8d94a6');
  // doorstep
  px(ctx, g.door.x - 4, g.door.y + g.door.h, g.door.w + 8, 3, '#cfd5e0');

  // windows
  homeKit.draw(ctx, st.accent, g.win1.x, g.win1.y, g.win1.w, g.win1.h);
  homeKit.draw(ctx, st.accent, g.win2.x, g.win2.y, g.win2.w, g.win2.h);

  // flower pots flanking the door
  const potY = g.wallBottom - 30;
  homeKit.draw(ctx, st.pot[0], g.door.x - 26, potY, 32, 32);
  homeKit.draw(ctx, st.pot[1], g.door.x + g.door.w - 6, potY, 32, 32);

  // chimney smoke puffs (animated)
  const seed = hash2(b.tile_x, b.tile_y, 77);
  for (let k = 0; k < 3; k++) {
    const ph = ((nowMs / 3000 + k / 3 + seed) % 1);
    const sx = g.chimney.x + g.chimney.w / 2 + Math.sin(ph * 6 + k) * 4 + ph * 12;
    const sy = g.chimney.y - 2 - ph * 30;
    const a = (1 - ph) * 0.5 * Math.min(1, ph * 6);
    if (a <= 0.02) continue;
    ctx.fillStyle = `rgba(236,240,248,${a.toFixed(3)})`;
    const s = 3 + ph * 4;
    ctx.fillRect(Math.round(sx - s / 2), Math.round(sy - s / 2), Math.round(s), Math.round(s));
    ctx.fillRect(Math.round(sx - s / 2) + 2, Math.round(sy - s / 2) - 2, Math.round(s * 0.6), Math.round(s * 0.6));
  }

  // Gift-funded house upgrades (house_level synced from the backend).
  const lv = Math.max(1, Math.min(3, b.house_level || 1));
  if (lv >= 2) {
    // warm window glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(cx, g.wallTop + 12, 3, cx, g.wallTop + 12, w * 0.7);
    gl.addColorStop(0, 'rgba(255, 214, 130, 0.20)');
    gl.addColorStop(1, 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = gl;
    ctx.fillRect(x - 24, g.roofTop, w + 48, h + 24);
    ctx.restore();
    // flag on the roof
    const flagX = g.chimney.x - 20;
    px(ctx, flagX, g.roofTop - 22, 2, 22, '#8d94a6');
    const wave = Math.sin(nowMs / 220) * 2;
    px(ctx, flagX + 2, g.roofTop - 22, 12, 7, '#ff6b6b');
    px(ctx, flagX + 2 + wave, g.roofTop - 21, 10, 5, '#ff8b8b');
  }
  if (lv >= 3) {
    // golden ridge, fountain-blue banner, twinkling sparkles
    px(ctx, rx + 3, g.roofTop + 1, rw - 6, 2, '#ffd86b');
    const banX = rx + 6;
    px(ctx, banX, g.roofTop - 30, 2, 30, '#8d94a6');
    px(ctx, banX + 2, g.roofTop - 30, 14, 8, '#6bd6ff');
    px(ctx, banX + 2, g.roofTop - 29, 11, 6, '#9be8ff');
    const tw = nowMs / 300;
    for (let i = 0; i < 3; i++) {
      const a = (Math.sin(tw + i * 2.1) + 1) / 2;
      if (a < 0.35) continue;
      ctx.fillStyle = `rgba(255, 238, 150, ${(a * 0.9).toFixed(3)})`;
      const sx = x + (i + 0.5) * (w / 3) + Math.sin(tw + i) * 4;
      const sy = g.roofTop - 8 - ((tw * 10 + i * 13) % 24);
      ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
    }
  }

  drawLabel(ctx, cx, y + h - 9, b.name || 'Nhà');
}

// ----------------------------------------------------------------- shops
const SHOP_STYLES = {
  shop_blue: { roof: ['roof_blue_1', 'roof_blue_2'], wall: 'wall_plaster', awning: 'awning_blue', door: 'door_arch', accent: 'window_arch', neon: [139, 233, 255], sign: 'sign_shop' },
  shop_pink: { roof: ['roof_red_1', 'roof_red_2'], wall: 'wall_plaster', awning: 'awning_red', door: 'door_wood', accent: 'window_arch', neon: [255, 154, 200], sign: 'sign_shop' },
  default: { roof: ['roof_green_1', 'roof_green_2'], wall: 'wall_plaster_blue', awning: 'awning_green', door: 'door_arch', accent: 'window', neon: [157, 255, 138], sign: 'sign_shop' },
};

function shopGeometry(b, ts) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  const roofTop = y - 12, roofH = ts + 8;
  const wallTop = roofTop + roofH - 2;
  const wallH = h - (wallTop - y) - 12;
  const wallBottom = wallTop + wallH;
  return {
    x, y, w, h, cx, roofTop, roofH, wallTop, wallH, wallBottom,
    door: { x: cx - 14, y: wallBottom - 38, w: 28, h: 38 },
    winL: { x: x + 10, y: wallTop + 24, w: 30, h: 24 },
    winR: { x: x + w - 40, y: wallTop + 24, w: 30, h: 24 },
    awningY: wallTop + 8,
  };
}

function drawShop(ctx, b, ts, nowMs) {
  const g = shopGeometry(b, ts);
  const st = SHOP_STYLES[b.skin_key] || SHOP_STYLES.default;
  const { x, y, w, h, cx } = g;

  shadowEllipse(ctx, cx, y + h - 3, w / 2 + 6, 10, 0.2);
  // foundation / sidewalk apron
  px(ctx, x - 2, g.wallBottom, w + 4, y + h - g.wallBottom, '#cfd5e0');
  px(ctx, x - 2, y + h - 4, w + 4, 4, 'rgba(40,50,70,0.28)');
  px(ctx, x - 2, g.wallBottom, w + 4, 2, 'rgba(255,255,255,0.4)');

  // wall columns
  for (let i = 0; i < b.width; i++) homeKit.draw(ctx, st.wall, x + i * ts, g.wallTop, ts + 1, g.wallH);
  px(ctx, x, g.wallBottom - 8, w, 8, 'rgba(30,30,50,0.14)');
  // corner pilasters
  px(ctx, x, g.wallTop, 3, g.wallH, 'rgba(120,90,60,0.35)');
  px(ctx, x + w - 3, g.wallTop, 3, g.wallH, 'rgba(120,90,60,0.35)');

  // roof (3 columns + overhang)
  const rw = w + 8, rx = x - 4;
  const cols = b.width + 1;
  for (let i = 0; i < cols; i++) {
    const dw = (i === 0 || i === cols - 1) ? 16 : ts;
    const dx = i === 0 ? rx : rx + 16 + (i - 1) * ts;
    homeKit.draw(ctx, i % 2 === 0 ? st.roof[0] : st.roof[1], dx, g.roofTop, dw, g.roofH);
  }
  px(ctx, rx + 3, g.roofTop + 3, rw - 6, 2, 'rgba(255,255,255,0.18)');
  px(ctx, rx, g.roofTop + g.roofH - 5, rw, 5, 'rgba(0,0,0,0.24)');
  px(ctx, x, g.wallTop, w, 3, 'rgba(0,0,0,0.2)');

  // rooftop sign board
  const signY = g.roofTop - 4;
  px(ctx, cx - 34, signY, 68, 16, '#5a3d22');
  px(ctx, cx - 32, signY + 2, 64, 12, '#8a5a30');
  px(ctx, cx - 31, signY + 3, 62, 2, 'rgba(255,255,255,0.25)');
  ctx.font = 'bold 9px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText((b.name || 'Cửa hàng').slice(0, 16), cx, signY + 9);
  // sign posts
  px(ctx, cx - 26, signY + 16, 3, 8, '#5a3d22');
  px(ctx, cx + 23, signY + 16, 3, 8, '#5a3d22');

  // windows
  homeKit.draw(ctx, st.accent, g.winL.x, g.winL.y, g.winL.w, g.winL.h);
  homeKit.draw(ctx, st.accent, g.winR.x, g.winR.y, g.winR.w, g.winR.h);
  // window boxes
  px(ctx, g.winL.x - 2, g.winL.y + g.winL.h, g.winL.w + 4, 4, '#7a4f2a');
  px(ctx, g.winR.x - 2, g.winR.y + g.winR.h, g.winR.w + 4, 4, '#7a4f2a');

  // door
  homeKit.draw(ctx, st.door, g.door.x, g.door.y, g.door.w, g.door.h);
  px(ctx, g.door.x - 4, g.door.y + g.door.h, g.door.w + 8, 4, '#cfd5e0');

  // awning across storefront
  const awnY = g.door.y - 8;
  for (let i = 0; i < b.width; i++) {
    homeKit.draw(ctx, st.awning, x + i * ts, awnY, ts + 1, 20);
  }
  px(ctx, x, awnY + 17, w, 3, 'rgba(0,0,0,0.22)');
  // scalloped edge
  for (let i = 0; i < b.width * 2; i++) {
    px(ctx, x + i * 16 + 2, awnY + 20, 10, 3, i % 2 === 0 ? '#ffffff' : '#ffd86b');
  }

  // shop sign icon + flower pots
  homeKit.draw(ctx, st.sign, x + w - 32, awnY + 24, 32, 32);
  homeKit.draw(ctx, 'flower_pot_red', x, g.wallBottom - 30, 32, 32);
  homeKit.draw(ctx, 'flower_pot_yellow', x + w - 32, g.wallBottom - 30, 32, 32);

  drawLabel(ctx, cx, y + h - 9, b.name || 'Cửa hàng');
}

// ----------------------------------------------------------------- market
function drawMarket(ctx, b, ts, nowMs) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  shadowEllipse(ctx, cx, y + h - 2, w / 2 + 6, 10, 0.2);
  // cobble base
  px(ctx, x - 2, y + h - 14, w + 4, 14, '#b9bfcc');
  px(ctx, x - 2, y + h - 4, w + 4, 4, 'rgba(40,50,70,0.25)');

  const awnings = ['awning_red', 'awning_green', 'awning_blue', 'awning_red', 'awning_green'];
  const stalls = ['market_stall_red', 'market_stall_green', 'market_stall_blue', 'market_stall_red'];
  const n = Math.min(b.width, 4);
  const cellW = w / n;
  for (let i = 0; i < n; i++) {
    const sx = x + i * cellW;
    // back wall / shadows
    px(ctx, sx + 2, y + 10, cellW - 4, 34, 'rgba(60,40,20,0.28)');
    // big striped canopy
    homeKit.draw(ctx, awnings[i % awnings.length], sx, y - 6, cellW + 1, 26);
    // scallops
    for (let k = 0; k < 3; k++) {
      px(ctx, sx + 4 + k * 16, y + 18, 10, 4, i % 2 === 0 ? '#fff7d6' : '#ffd86b');
    }
    px(ctx, sx + 2, y + 22, cellW - 4, 3, 'rgba(0,0,0,0.18)');
    // stall counter
    homeKit.draw(ctx, stalls[i % stalls.length], sx + 3, y + 25, cellW - 6, Math.round(cellW * 1.15));
    // posts
    px(ctx, sx + 2, y + 22, 3, 42, '#6e4526');
    px(ctx, sx + cellW - 5, y + 22, 3, 42, '#6e4526');
  }
  // goods at the front: crates, barrels, cart
  homeKit.draw(ctx, 'crate', x + 6, y + h - 42, 26, 28);
  homeKit.draw(ctx, 'barrel', x + 34, y + h - 38, 24, 26);
  homeKit.draw(ctx, 'crate', x + w - 34, y + h - 42, 26, 28);
  homeKit.draw(ctx, 'cart', x + w - 66, y + h - 44, 30, 32);
  homeKit.draw(ctx, 'flower_pot_pink', x + 60, y + h - 34, 18, 20);
  homeKit.draw(ctx, 'flower_pot_yellow', x + 82, y + h - 34, 18, 20);

  // hanging string lights (daytime bulbs, glow at night)
  ctx.strokeStyle = 'rgba(60,40,20,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 26);
  ctx.quadraticCurveTo(cx, y + 38, x + w, y + 26);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const tx = x + 10 + i * ((w - 20) / 6);
    const ty = y + 27 + Math.sin((i / 6) * Math.PI) * 8;
    px(ctx, tx - 1, ty, 3, 4, ['#ffd86b', '#ff7aa8', '#8be9ff', '#9dff8a'][i % 4]);
  }

  drawLabel(ctx, cx, y + h - 9, b.name || 'Chợ mini');
}

// ------------------------------------------------------------------ barn
function drawBarn(ctx, b, ts, nowMs) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  shadowEllipse(ctx, cx, y + h - 4, w / 2 + 5, 9, 0.2);
  const wallTop = y + 28, wallH = h - 28 - 14;
  px(ctx, x, wallTop + wallH, w, 14, '#b9bfcc');
  px(ctx, x, y + h - 5, w, 5, 'rgba(40,50,70,0.28)');
  // walls
  for (let i = 0; i < b.width; i++) homeKit.draw(ctx, 'wall_wood', x + i * ts, wallTop, ts + 1, wallH);
  // roof (red barn roof, 2 rows for a tall barn look)
  const rw = w + 8, rx = x - 4;
  for (let i = 0; i < b.width + 1; i++) {
    const dw = (i === 0 || i === b.width) ? 16 : ts;
    const dx = i === 0 ? rx : rx + 16 + (i - 1) * ts;
    homeKit.draw(ctx, i % 2 === 0 ? 'roof_red_1' : 'roof_red_2', dx, y - 14, dw, 26);
    homeKit.draw(ctx, i % 2 === 0 ? 'roof_red_2' : 'roof_red_1', dx, y + 10, dw, 22);
  }
  // white barn trim
  px(ctx, rx, y + 8, rw, 3, 'rgba(255,247,214,0.85)');
  px(ctx, rx, y + 30, rw, 3, 'rgba(0,0,0,0.25)');
  // gable window
  px(ctx, cx - 7, y + 13, 14, 11, '#fff7d6');
  px(ctx, cx - 4, y + 15, 8, 7, '#5a3d22');
  // big double doors
  const dw = 44, dh = 40;
  px(ctx, cx - dw / 2 - 3, wallTop + wallH - dh - 3, dw + 6, dh + 3, '#f4ead0');
  homeKit.draw(ctx, 'door_wood', cx - dw / 2, wallTop + wallH - dh, dw, dh);
  px(ctx, cx - 1, wallTop + wallH - dh, 2, dh, '#5a3d22');
  px(ctx, cx - 5, wallTop + wallH - dh + 17, 4, 4, '#ffd86b');
  px(ctx, cx + 1, wallTop + wallH - dh + 17, 4, 4, '#ffd86b');
  // hay & supplies
  homeKit.draw(ctx, 'crate', x + 3, wallTop + wallH - 26, 22, 26);
  homeKit.draw(ctx, 'barrel', x + w - 25, wallTop + wallH - 24, 22, 24);
  // side window
  homeKit.draw(ctx, 'window', x + w - 26, wallTop + 8, 18, 18);

  drawLabel(ctx, cx, y + h - 9, b.name || 'Kho nông trại');
}

// ------------------------------------------------------------------ field
function drawField(ctx, b, ts, nowMs) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  // soil base
  for (let ty = 0; ty < b.height; ty++) {
    for (let tx = 0; tx < b.width; tx++) homeKit.draw(ctx, 'dirt', x + tx * ts, y + ty * ts, ts, ts);
  }
  // border shade
  px(ctx, x, y, w, 4, 'rgba(90,50,20,0.45)');
  px(ctx, x, y, 4, h, 'rgba(90,50,20,0.35)');
  px(ctx, x + w - 4, y, 4, h, 'rgba(90,50,20,0.35)');
  px(ctx, x, y + h - 5, w, 5, 'rgba(60,30,10,0.4)');

  // tilled furrows + lush varied crops (wheat, sunflowers, carrots, greens)
  const seed = hashString(`${b.key || ''}${b.tile_x},${b.tile_y}`);
  const cropKinds = [
    { leaf: '#3fae5a', top: '#ffd86b', flower: true },
    { leaf: '#34964f', top: '#ff8b4a', flower: false },
    { leaf: '#2f8a48', top: '#9dff8a', flower: false },
    { leaf: '#53b868', top: '#ffe47a', flower: true },
  ];
  const kind = cropKinds[seed % cropKinds.length];
  const rows = 5, cols = Math.floor((w - 16) / 13);
  for (let r = 0; r < rows; r++) {
    const ry = y + 16 + r * ((h - 50) / (rows - 1 || 1));
    px(ctx, x + 6, ry + 6, w - 12, 2, 'rgba(70,40,18,0.45)');
    for (let c = 0; c < cols; c++) {
      const gx = x + 12 + c * 13;
      const sway = Math.sin(nowMs / 680 + c * 0.6 + r * 0.9 + seed) * 1.6;
      const sprout = 5 + ((seed + r * 3 + c) % 3);
      px(ctx, gx + sway, ry + 6 - sprout, 2, sprout + 1, kind.leaf);
      px(ctx, gx - 2 + sway, ry + 4 - sprout, 6, 3, kind.leaf);
      px(ctx, gx - 1 + sway, ry + 1 - sprout, 5, 3, kind.top);
      if (kind.flower && (r + c) % 2 === 0) {
        px(ctx, gx + sway, ry + 2 - sprout, 2, 2, '#9c5a25');
      }
    }
  }
  drawLabel(ctx, cx, y + h - 9, b.name || 'Ruộng');
}

// ------------------------------------------------------------------- decor
function drawFountain(ctx, b, ts, nowMs) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  shadowEllipse(ctx, cx, y + h - 13, w / 2 - 4, 11, 0.2);
  // paved ring under the fountain
  px(ctx, x + 2, y + h - 26, w - 4, 16, 'rgba(190,198,214,0.55)');
  px(ctx, x + 6, y + h - 12, w - 12, 4, 'rgba(40,50,70,0.22)');

  // Animated modern fountain (animation kit, 3 frames at 16px -> drawn 4x crisp)
  const f = Math.floor(nowMs / 220) % 3;
  const by = y + h - 12;
  if (animKit.ready && animKit.has(`fountain_${f}`)) {
    animKit.draw(ctx, `fountain_${f}`, cx - 32, by - 60, 64, 64);
  } else if (!homeKit.draw(ctx, 'fountain', cx - 30, by - 58, 60, 60)) {
    px(ctx, cx - 22, by - 22, 44, 18, '#9fb8d8');
  }

  // deterministic water jets arcing from the top basin
  const t = nowMs / 1000;
  for (let k = 0; k < 10; k++) {
    const ph = (t * 1.15 + k / 10) % 1;
    const side = k % 2 === 0 ? 1 : -1;
    const ang = (k / 10) * Math.PI * 2 + t * 0.6;
    const r = 5 + ph * 24;
    const jx = cx + Math.cos(ang) * r * 0.9;
    const jy = by - 40 - Math.sin(ph * Math.PI) * 20 - Math.sin(ang) * 4;
    ctx.fillStyle = `rgba(210,244,255,${((1 - ph) * 0.85).toFixed(3)})`;
    ctx.fillRect(Math.round(jx), Math.round(jy), 3, 3);
    ctx.fillStyle = `rgba(139,233,255,${((1 - ph) * 0.5).toFixed(3)})`;
    ctx.fillRect(Math.round(jx) - side, Math.round(jy) + 3, 2, 2);
  }
  // glinting highlight
  const sp = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(255,255,255,${(0.45 + sp * 0.45).toFixed(3)})`;
  const gx = cx + Math.round(Math.sin(t * 1.7) * 10);
  ctx.fillRect(gx, by - 44, 3, 3);
  ctx.fillRect(gx + 5, by - 49, 2, 2);

  drawLabel(ctx, cx, y + h - 9, b.name || 'Đài phun nước');
}

function drawStatue(ctx, b, ts, nowMs) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  const by = y + h - 8;
  shadowEllipse(ctx, cx, by, w / 2, 11, 0.22);

  // Ornamental octagonal stone plaza base + flower planters
  px(ctx, cx - 28, by - 10, 56, 12, '#7d8699');
  px(ctx, cx - 26, by - 12, 52, 10, '#aeb6c8');
  px(ctx, cx - 24, by - 12, 48, 2, 'rgba(255,255,255,0.45)');
  px(ctx, cx - 20, by - 20, 40, 10, '#8d96aa');
  px(ctx, cx - 18, by - 22, 36, 9, '#d0d7e6');
  px(ctx, cx - 18, by - 22, 36, 2, 'rgba(255,255,255,0.55)');
  // Gold plaque
  px(ctx, cx - 8, by - 17, 16, 5, '#e8a33d');
  px(ctx, cx - 7, by - 16, 14, 3, '#ffd86b');

  // Statue sprite + golden crown star glint
  if (!homeKit.draw(ctx, 'statue', cx - 26, y - 10, 52, 60)) {
    px(ctx, cx - 8, y + 8, 16, 40, '#c6ccd8');
  }
  const glint = 0.4 + 0.6 * Math.abs(Math.sin(nowMs / 800));
  ctx.fillStyle = `rgba(255, 240, 150, ${glint.toFixed(2)})`;
  px(ctx, cx - 1, y - 4, 2, 6, ctx.fillStyle);
  px(ctx, cx - 3, y - 2, 6, 2, ctx.fillStyle);

  // Flanking flower pots & fluttering banner flag
  homeKit.draw(ctx, 'flower_pot_red', x - 2, by - 24, 22, 24);
  homeKit.draw(ctx, 'flower_pot_yellow', x + w - 20, by - 24, 22, 24);
  const wave = Math.round(Math.sin(nowMs / 260) * 1.5);
  px(ctx, cx + 25, y + 6, 2, h - 22, '#cfd6e6');
  px(ctx, cx + 27, y + 6, 13, 8, '#ff5c8a');
  px(ctx, cx + 29, y + 8 + wave, 11, 5, '#ff85a8');
  drawLabel(ctx, cx, y + h - 9, b.name || 'Tượng');
}

function drawSlide(ctx, b, ts, nowMs) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  const by = y + h - 6;
  shadowEllipse(ctx, cx, by - 2, w / 2 - 4, 9, 0.2);

  // Cushioned rubber/sand landing pad
  px(ctx, x + 4, by - 10, w - 8, 10, '#e8c488');
  px(ctx, x + 6, by - 8, w - 12, 6, '#f5d79e');

  // Pixel-shaded ladder tower (left)
  const lx = x + 10;
  px(ctx, lx - 1, y + 8, 6, h - 20, '#2a4f8a');
  px(ctx, lx, y + 8, 4, h - 21, '#4b86e0');
  px(ctx, lx + 15, y + 8, 6, h - 20, '#2a4f8a');
  px(ctx, lx + 16, y + 8, 4, h - 21, '#4b86e0');
  for (let i = 0; i < 5; i++) {
    px(ctx, lx + 2, y + 15 + i * 8, 16, 3, '#9fe8ff');
    px(ctx, lx + 2, y + 18 + i * 8, 16, 1, '#3164a8');
  }
  // Cute red/gold roof canopy over the slide tower
  px(ctx, lx - 4, y + 1, 28, 7, '#d94f47');
  px(ctx, lx - 2, y - 2, 24, 4, '#ff736b');
  px(ctx, lx - 2, y - 2, 24, 1, '#ffb3ae');
  px(ctx, lx - 2, y + 8, 24, 4, '#ffd86b');

  // Curved coral-pink slide chute with glossy highlight & dark rails
  const steps = 11;
  for (let i = 0; i < steps; i++) {
    const u = i / (steps - 1);
    const sx = lx + 20 + u * 28;
    const sy = y + 9 + u * u * (h - 28);
    px(ctx, sx - 1, sy - 2, 14, 10, '#9e3326');
    px(ctx, sx, sy, 12, 7, i % 2 === 0 ? '#ff7d6b' : '#ff6859');
    px(ctx, sx + 1, sy, 10, 2, '#ffd0c7');
  }
  px(ctx, x + w - 15, y + 20, 5, h - 28, '#2a4f8a');
  px(ctx, x + w - 14, y + 20, 3, h - 29, '#4b86e0');
  drawLabel(ctx, cx, y + h - 9, b.name || 'Cầu trượt');
}

function drawSwing(ctx, b, ts, nowMs) {
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  shadowEllipse(ctx, cx, y + h - 8, w / 2 - 2, 9, 0.2);

  // Shaded A-frame posts + timber top beam
  px(ctx, x + 6, y + 9, 7, h - 19, '#7a3322');
  px(ctx, x + 7, y + 9, 5, h - 20, '#d96348');
  px(ctx, x + w - 13, y + 9, 7, h - 19, '#7a3322');
  px(ctx, x + w - 12, y + 9, 5, h - 20, '#d96348');
  // Crossbar with end caps & pastel flags
  px(ctx, x + 4, y + 4, w - 8, 8, '#8a3926');
  px(ctx, x + 5, y + 5, w - 10, 6, '#ff866b');
  px(ctx, x + 5, y + 5, w - 10, 2, '#ffc5b8');

  // Two swinging seats with shadows & bright seats
  for (let i = 0; i < 2; i++) {
    const ox = x + 20 + i * 24;
    const swing = Math.sin(nowMs / 560 + i * 1.55) * 7;
    const topY = y + 12;
    const seatY = y + h - 26;
    for (let k = 0; k < 8; k++) {
      const u = k / 7;
      px(ctx, ox + swing * u, topY + u * (seatY - topY), 2, 4, '#f0e2bd');
      px(ctx, ox + 13 + swing * u, topY + u * (seatY - topY), 2, 4, '#f0e2bd');
    }
    px(ctx, ox - 2 + swing, seatY - 1, 19, 7, '#2b3242');
    px(ctx, ox - 1 + swing, seatY, 17, 5, i === 0 ? '#ffd86b' : '#7ae3ff');
    px(ctx, ox - 1 + swing, seatY, 17, 2, '#ffffff');
  }
  drawLabel(ctx, cx, y + h - 9, b.name || 'Xích đu');
}

function drawDecorBuilding(ctx, b, ts, nowMs) {
  const key = (b.skin_key || '').toLowerCase();
  const name = (b.name || '').toLowerCase();
  if (key.includes('fountain') || name.includes('phun')) return drawFountain(ctx, b, ts, nowMs);
  if (key.includes('statue') || name.includes('tượng')) return drawStatue(ctx, b, ts, nowMs);
  if (key.includes('slide') || name.includes('trượt')) return drawSlide(ctx, b, ts, nowMs);
  if (key.includes('swing') || name.includes('xích')) return drawSwing(ctx, b, ts, nowMs);
  // generic decor: park planter
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  px(ctx, x + 4, y + h / 2, w - 8, h / 2 - 6, '#8a6a4a');
  homeKit.draw(ctx, 'flower_pot_yellow', x + w / 2 - 12, y + h / 2 - 14, 24, 26);
}

export function drawBuilding(ctx, b, tileSize, timeMs, effects = null) {
  const ts = tileSize;
  const hit = effects?.getBuildingEffect(b);
  ctx.save();
  if (hit) {
    const k = hit.intensity * hit.rem;
    if (hit.kind === 'meteor') {
      const sx = Math.round(Math.sin(timeMs * 0.08 + b.tile_x) * 4 * k);
      const sy = Math.round(Math.cos(timeMs * 0.11 + b.tile_y) * 3 * k);
      ctx.translate(sx, sy);
    } else if (hit.kind === 'ufo') {
      const lift = -Math.abs(Math.sin(timeMs * 0.006)) * 5 * k;
      ctx.translate(0, lift);
    }
  }
  if (b.building_type === 'house_slot') drawHouse(ctx, b, ts, timeMs);
  else if (b.building_type === 'shop') drawShop(ctx, b, ts, timeMs);
  else if (b.building_type === 'market') drawMarket(ctx, b, ts, timeMs);
  else if (b.building_type === 'farm') drawBarn(ctx, b, ts, timeMs);
  else if (b.building_type === 'field') drawField(ctx, b, ts, timeMs);
  else if (b.building_type === 'decor') drawDecorBuilding(ctx, b, ts, timeMs);
  else {
    const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
    px(ctx, x + 4, y + 10, w - 8, h - 16, '#8a6a4a');
    homeKit.draw(ctx, 'roof_red_1', x, y, w, 24);
    drawLabel(ctx, x + w / 2, y + h - 9, b.name || 'Công trình');
  }
  if (hit) {
    const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
    const cx = x + w / 2, cy = y + h / 2;
    const k = hit.intensity * hit.rem;
    const rgb = hit.kind === 'ufo' ? [120, 255, 210] : hit.kind === 'dragon' ? [255, 195, 75] : [255, 110, 50];
    daynight.drawGlow(ctx, cx, cy, Math.max(w, h) * 0.85, rgb, 0.45 * k);
  }
  ctx.restore();
}

// ----------------------------------------------------- night lights (world)
// Additive glows + lit windows + neon signs. Called in the lighting pass after the tint.
export function drawBuildingNight(ctx, b, ts, night, nowMs) {
  if (night <= 0.06) return;
  const x = b.tile_x * ts, y = b.tile_y * ts, w = b.width * ts, h = b.height * ts;
  const cx = x + w / 2;
  const flicker = (seed) => 0.86 + 0.14 * Math.sin(nowMs / 380 + seed);

  if (b.building_type === 'house_slot') {
    const g = houseGeometry(b, ts);
    const lit = hash2(b.tile_x, b.tile_y, 5) > 0.25;
    if (!lit) return;
    const a = 0.5 * night * flicker(b.tile_x);
    for (const win of [g.win1, g.win2]) {
      px(ctx, win.x + 4, win.y + 4, win.w - 8, win.h - 8, `rgba(255,224,140,${(0.42 * night).toFixed(3)})`);
      daynight.drawGlow(ctx, win.x + win.w / 2, win.y + win.h / 2, 30, [255, 208, 126], a);
    }
    daynight.drawGlow(ctx, g.door.x + g.door.w / 2, g.door.y + 10, 16, [255, 214, 138], 0.22 * night);
    return;
  }

  if (b.building_type === 'shop') {
    const g = shopGeometry(b, ts);
    const st = SHOP_STYLES[b.skin_key] || SHOP_STYLES.default;
    const a = 0.62 * night;
    for (const win of [g.winL, g.winR]) {
      px(ctx, win.x + 3, win.y + 3, win.w - 6, win.h - 6, `rgba(255,226,150,${(0.5 * night).toFixed(3)})`);
      daynight.drawGlow(ctx, win.x + win.w / 2, win.y + win.h / 2, 42, [255, 210, 130], a * flicker(win.x));
    }
    // glowing doorway
    daynight.drawGlow(ctx, g.door.x + g.door.w / 2, g.door.y + g.door.h / 2, 34, [255, 214, 138], 0.42 * night);
    // neon "open" sign (animation kit frames, flickering) on the facade
    const nf = (Math.floor(nowMs / 650) + (hash2(b.tile_x, b.tile_y, 6) > 0.5 ? 1 : 0)) % 2;
    const nx = x + w - 46, ny = g.wallTop + 3;
    if (animKit.ready && animKit.has(`neon_sign_open_${nf}`)) {
      animKit.draw(ctx, `neon_sign_open_${nf}`, nx, ny, 32, 32);
    }
    daynight.drawGlow(ctx, nx + 16, ny + 16, 52, st.neon, 0.5 * night * flicker(1));
    return;
  }

  if (b.building_type === 'market') {
    const t = nowMs / 700;
    for (let i = 0; i < 7; i++) {
      const tx = x + 10 + i * ((w - 20) / 6);
      const ty = y + 29 + Math.sin((i / 6) * Math.PI) * 8;
      const col = [[255, 216, 107], [255, 122, 168], [139, 233, 255], [157, 255, 138]][i % 4];
      const a = (0.45 + 0.35 * Math.sin(t * 2 + i * 1.3)) * night;
      daynight.drawGlow(ctx, tx, ty + 2, 26, col, Math.max(0, a));
    }
    daynight.drawGlow(ctx, cx, y + h / 2 + 6, 70, [255, 206, 138], 0.3 * night);
    return;
  }

  if (b.building_type === 'farm') {
    daynight.drawGlow(ctx, x + w - 17, y + 48, 26, [255, 208, 126], 0.46 * night * flicker(2));
    daynight.drawGlow(ctx, cx, y + 44, 22, [255, 208, 126], 0.36 * night);
    return;
  }

  if (b.building_type === 'decor') {
    const key = (b.skin_key || '').toLowerCase();
    const name = (b.name || '').toLowerCase();
    if (key.includes('fountain') || name.includes('phun')) {
      daynight.drawGlow(ctx, cx, y + h - 42, 60, [139, 233, 255], 0.46 * night);
    } else if (key.includes('statue') || name.includes('tượng')) {
      daynight.drawGlow(ctx, cx, y + h / 2 - 4, 46, [255, 220, 150], 0.42 * night);
    }
  }
}

// ================================================================ characters
const ROLE_CHAR = { farmer: 3, shopkeeper: 0, vendor: 1, guard: 5, citizen: 2 };
const DIR_NAMES = new Set(['left', 'right', 'up', 'down']);

function npcCharIndex(npc) {
  const role = (npc.role || '').toLowerCase();
  if (ROLE_CHAR[role] !== undefined) return ROLE_CHAR[role];
  return ((npc.id || 1) + 2) % 6;
}

function citizenCharIndex(c) {
  return hashString(String(c.username || c.player_id || c.display_name || 'p')) % 6;
}

function drawBubble(ctx, cx, cy, symbol, color = '#fff7d6', bg = 'rgba(255,255,255,0.94)', alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // bubble
  ctx.fillStyle = 'rgba(20,30,20,0.3)';
  rr(ctx, cx - 11, cy - 12 + 1, 22, 19, 8); ctx.fill();
  ctx.fillStyle = bg;
  rr(ctx, cx - 11, cy - 12, 22, 19, 8); ctx.fill();
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.moveTo(cx - 4, cy + 6); ctx.lineTo(cx, cy + 12); ctx.lineTo(cx + 4, cy + 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,45,0.5)';
  ctx.lineWidth = 1;
  rr(ctx, cx - 10.5, cy - 11.5, 21, 18, 7.5); ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 12px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(symbol, cx, cy - 2);
  ctx.restore();
}

// Mini dragon companion + gift-crown decorations for viewer characters.
const petDragonSprite = new Image();
petDragonSprite.src = '/assets/effects/dragon/fire_dragon.png';
const PET_FRAME_W = 96, PET_FRAME_H = 128;

function drawMiniDragon(ctx, cx, cy, nowMs, alpha = 1) {
  if (!petDragonSprite.complete || !petDragonSprite.naturalWidth) return;
  const t = nowMs / 1000;
  const frame = Math.floor(nowMs / 110) % 3;
  const ox = Math.cos(t * 1.6) * 20;
  const oy = -26 + Math.sin(t * 2.2) * 9;
  const size = 25;
  const w = size * (PET_FRAME_W / PET_FRAME_H);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(petDragonSprite, frame * PET_FRAME_W, 0, PET_FRAME_W, PET_FRAME_H, cx + ox - w / 2, cy + oy - size / 2, w, size);
  ctx.restore();
}

function drawCrown(ctx, cx, cy, nowMs) {
  const y = Math.round(cy + Math.sin(nowMs / 300) * 1.2);
  const x = Math.round(cx);
  ctx.save();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(x - 6, y, 12, 5);
  ctx.fillRect(x - 6, y - 4, 3, 5);
  ctx.fillRect(x - 1, y - 5, 3, 6);
  ctx.fillRect(x + 4, y - 4, 3, 5);
  ctx.fillStyle = '#fff3a8';
  ctx.fillRect(x - 5, y, 10, 1);
  ctx.fillStyle = '#ff4d6d';
  ctx.fillRect(x - 1, y + 1, 2, 2);
  ctx.restore();
}

function drawAura(ctx, cx, cy, nowMs) {
  const pulse = 0.65 + 0.25 * Math.sin(nowMs / 380);
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
  g.addColorStop(0, `rgba(255, 214, 90, ${(0.30 * pulse).toFixed(3)})`);
  g.addColorStop(1, 'rgba(255, 214, 90, 0)');
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPerson(ctx, info, ts, nowMs, opts) {
  const { x, y } = info;
  const alpha = opts.alpha ?? 1;
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const state = (info.state || 'IDLE').toUpperCase();
  const dir = DIR_NAMES.has(info.direction) ? info.direction : 'down';
  const moving = state === 'WALKING';
  const S = opts.isPlayer ? ts + 4 : ts; // players pop slightly larger (36px vs 32px)
  const phase = (opts.charIndex * 1.7) + (opts.seed || 0);
  const reaction = opts.reaction;
  const reactionActive = reaction && reaction.until > nowMs;

  let frame = 0, bob = 0, hop = 0, working = false;
  if (reactionActive) {
    const p = clamp((nowMs - reaction.start) / Math.max(1, reaction.until - reaction.start), 0, 1);
    hop = Math.abs(Math.sin(p * Math.PI * 3)) * 8;
    frame = [0, 1, 0, 2][Math.floor(nowMs / 105) % 4];
  } else if (moving) {
    frame = [0, 1, 0, 2][Math.floor(nowMs / 130 + phase) % 4];
    bob = -Math.abs(Math.sin(nowMs / 150 + phase)) * 1.2;
  } else if (state === 'WORKING') {
    working = true;
    frame = Math.floor(nowMs / 210 + phase) % 2 === 0 ? 1 : 2;
    bob = -Math.abs(Math.sin(nowMs / 170 + phase)) * 2;
  } else if (state === 'CELEBRATING') {
    hop = Math.abs(Math.sin(nowMs / 170 + phase)) * 7;
    frame = [0, 1, 0, 2][Math.floor(nowMs / 120 + phase) % 4];
  } else if (state === 'RESTING') {
    bob = Math.sin(nowMs / 950 + phase) * 0.9;
  } else {
    // idle: gentle breathing bob + rare look-around sway
    bob = Math.sin(nowMs / 620 + phase) * 1.0;
    frame = 0;
  }

  // shadow (shrinks slightly while hopping or levitating)
  const impact = opts.effects?.getEntityImpact(x, y);
  const liftY = impact?.liftY || 0;
  const panicHop = impact?.panic ? Math.abs(Math.sin(nowMs / 85 + phase)) * 7 * impact.panic : 0;
  const cheerHop = impact?.cheer ? Math.abs(Math.sin(nowMs / 130 + phase)) * 6 * impact.cheer : 0;
  const totalLift = liftY + panicHop + cheerHop;
  const drawX = x + (impact?.wobble || 0);
  const shadowScale = Math.max(0.45, 1 - (hop + totalLift) * 0.02);
  shadowEllipse(ctx, drawX, y + 8, 11 * shadowScale, 4.4 * shadowScale, 0.22);

  if (liftY > 2) {
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 255, 210, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(drawX, y + 7, 13, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // sprite
  const dx = drawX - S / 2;
  const dy = y + 9 - S - hop - totalLift + bob;
  if (!cityKit.drawChar(ctx, opts.charIndex, dir, frame, dx, dy, S, S)) {
    // canvas fallback (only if the city kit is missing)
    px(ctx, drawX - 6, y - 6 + bob - totalLift, 12, 11, opts.shirt || '#4ea8de');
    px(ctx, drawX - 5, y - 17 + bob - totalLift, 10, 10, '#ffd9b3');
    px(ctx, drawX - 6, y - 20 + bob - totalLift, 12, 5, '#6b4a2f');
  }

  // head top for tags
  const headTop = dy;

  // gift perks: crown + aura for the top gifter, mini dragon companion
  if (opts.crown) {
    drawAura(ctx, drawX, y + 3, nowMs);
    drawCrown(ctx, drawX, headTop - 7 - hop - totalLift, nowMs);
  }
  if (opts.pet) drawMiniDragon(ctx, drawX, y - 6, nowMs, alpha);

  // name tag sits just above the head; bubbles float above the tag
  const tagY = headTop - 8 - hop * 0.25 - (opts.crown ? 9 : 0);
  const bubbleY = tagY - 23 - hop * 0.25;

  // reaction sparkle above head
  if (liftY > 2) {
    drawBubble(ctx, drawX, bubbleY, '⚡', '#4de4ff', 'rgba(12, 34, 42, 0.92)', 0.95);
  } else if (impact?.panic > 0.15) {
    drawBubble(ctx, drawX, bubbleY, '!', '#ff5c5c', 'rgba(255, 240, 240, 0.96)', 0.95);
  } else if (impact?.cheer > 0.2) {
    drawBubble(ctx, drawX, bubbleY, '🔥', '#ff8b3d', 'rgba(255, 248, 232, 0.96)', 0.95);
  } else if (reactionActive) {
    const p = clamp((nowMs - reaction.start) / Math.max(1, reaction.until - reaction.start), 0, 1);
    drawBubble(ctx, drawX, bubbleY, '♥', '#ff5c8a', 'rgba(255,244,248,0.96)', Math.min(1, (1 - p) * 4 + 0.3));
    const tw = nowMs / 140;
    for (let i = 0; i < 3; i++) {
      const ang = tw + i * 2.1;
      const sx = drawX + Math.cos(ang) * 17;
      const sy = bubbleY + Math.sin(ang * 1.3) * 5;
      px(ctx, sx - 1, sy - 2, 3, 5, '#fff3a3');
      px(ctx, sx - 2, sy - 1, 5, 3, '#fff3a3');
    }
  } else if (working) {
    drawBubble(ctx, drawX, bubbleY, '✦', '#e8a33d', 'rgba(255,250,235,0.92)', 0.75 + 0.25 * Math.sin(nowMs / 300 + phase));
  } else if (state === 'RESTING') {
    const p = (nowMs / 1600 + phase) % 1;
    drawBubble(ctx, drawX, bubbleY - p * 4, 'z', '#5b8def', 'rgba(244,248,255,0.9)', Math.max(0, 1 - p));
  } else if (state === 'CELEBRATING') {
    drawBubble(ctx, drawX, bubbleY, '♪', '#ff7aa8', 'rgba(255,246,250,0.94)', 0.9);
  }

  // name tag
  const label = opts.name;
  if (label && opts.showTag !== false) {
    if (opts.isPlayer) {
      drawLabel(ctx, drawX, tagY, label, {
        badge: opts.level ? `Lv.${opts.level}` : null,
        size: 10,
        bg: 'rgba(10, 22, 30, 0.88)',
        border: 'rgba(99, 245, 178, 0.68)',
        badgeBg: '#ffd86b',
        color: '#ffffff',
      });
    } else {
      drawLabel(ctx, drawX, tagY, label, {
        size: 9,
        bg: 'rgba(12, 20, 26, 0.68)',
        border: 'rgba(255,255,255,0.2)',
        color: '#dce8ec',
      });
    }
  }
  ctx.restore();
}

export function drawNpc(ctx, npc, tileSize, timeMs, effects = null) {
  drawPerson(ctx, npc, tileSize, timeMs, {
    charIndex: npcCharIndex(npc),
    name: npc.name || 'NPC',
    isPlayer: false,
    seed: (npc.id || 0) * 0.37,
    alpha: npc.vis ?? 1,
    effects,
  });
}

export function drawCitizen(ctx, c, tileSize, timeMs, effects = null) {
  const reaction = c.reaction;
  drawPerson(ctx, c, tileSize, timeMs, {
    charIndex: citizenCharIndex(c),
    name: c.display_name || c.username || 'Player',
    isPlayer: true,
    level: c.level,
    seed: (c.player_id || 0) * 0.53,
    reaction,
    alpha: c.vis ?? 1,
    showTag: c.showTag,
    crown: !!c.crown,
    pet: (c.dragon_pet || 0) > 0,
    effects,
  });
}
