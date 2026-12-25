import { setupCanvas, clearCanvas } from './canvas.js';
import { Camera } from './camera.js';
import { TileMap } from './tilemap.js';
import { EntityManager } from './entities.js';
import { EffectsManager } from './effects.js';
import { drawBuilding, drawBuildingNight, drawNpc, drawCitizen } from './sprites.js';
import { loadAllKits, cityKit, homeKit, animKit } from './asset_kits.js';
import { daynight } from './daynight.js';
import { Vehicles } from './vehicles.js';
import { GIFT_CATALOG, GIFT_TIER_LABEL, getGiftDef } from './gifts.js';
import { hashString } from './palette.js';

const canvas = document.getElementById('gameCanvas');
let ctx = setupCanvas(canvas, 1280, 720);

const KNOWN_KINDS = { BUILDING: 0, DECOR: 1, VEHICLE: 2, NPC: 3, CITIZEN: 4 };

const ZONE_ICONS = {
  plaza: '🏛️',
  residential: '🏡',
  commercial: '🛍️',
  farm: '🌾',
  park: '🌳',
  lake: '🌊',
  playground: '🎡',
  future: '🚧',
};

const AVATAR_COLORS = ['#ffd86b', '#5df2b5', '#4de4ff', '#ff9ecf', '#ffb36b', '#b89eff'];

const DEMO_MAP = {
  tile_size: 32,
  width_tiles: 60,
  height_tiles: 34,
  zones: [
    { key: 'central_plaza', name: 'Quảng trường trung tâm', zone_type: 'plaza', x: 24, y: 13, width: 12, height: 8 },
    { key: 'residential', name: 'Khu dân cư', zone_type: 'residential', x: 2, y: 3, width: 20, height: 12 },
    { key: 'commercial', name: 'Khu thương mại', zone_type: 'commercial', x: 38, y: 3, width: 20, height: 10 },
    { key: 'farm', name: 'Khu nông trại', zone_type: 'farm', x: 2, y: 20, width: 18, height: 11 },
    { key: 'park', name: 'Công viên', zone_type: 'park', x: 24, y: 3, width: 12, height: 8 },
    { key: 'lake', name: 'Hồ nước', zone_type: 'lake', x: 40, y: 16, width: 16, height: 10 },
    { key: 'playground', name: 'Khu vui chơi', zone_type: 'playground', x: 24, y: 23, width: 12, height: 8 },
    { key: 'future_expansion', name: 'Khu mở rộng', zone_type: 'future', x: 40, y: 28, width: 18, height: 4 },
  ],
  buildings: [
    { key: 'shop_01', name: 'Cửa hàng tiện lợi', building_type: 'shop', tile_x: 40, tile_y: 5, width: 3, height: 3, skin_key: 'shop_blue' },
    { key: 'shop_02', name: 'Tiệm bánh', building_type: 'shop', tile_x: 45, tile_y: 5, width: 3, height: 3, skin_key: 'shop_pink' },
    { key: 'market_01', name: 'Chợ mini', building_type: 'market', tile_x: 50, tile_y: 6, width: 4, height: 3, skin_key: 'market' },
    { key: 'farm_barn', name: 'Nhà kho nông trại', building_type: 'farm', tile_x: 4, tile_y: 23, width: 3, height: 3, skin_key: 'barn' },
    { key: 'farm_field_a', name: 'Ruộng A', building_type: 'field', tile_x: 9, tile_y: 24, width: 4, height: 3, skin_key: 'field' },
    { key: 'farm_field_b', name: 'Ruộng B', building_type: 'field', tile_x: 14, tile_y: 24, width: 4, height: 3, skin_key: 'field' },
    { key: 'park_fountain', name: 'Đài phun nước', building_type: 'decor', tile_x: 29, tile_y: 6, width: 2, height: 2, skin_key: 'fountain' },
    { key: 'plaza_statue', name: 'Tượng quảng trường', building_type: 'decor', tile_x: 29, tile_y: 16, width: 2, height: 2, skin_key: 'statue' },
    { key: 'playground_slide', name: 'Cầu trượt', building_type: 'decor', tile_x: 27, tile_y: 25, width: 2, height: 2, skin_key: 'slide' },
    { key: 'playground_swing', name: 'Xích đu', building_type: 'decor', tile_x: 31, tile_y: 25, width: 2, height: 2, skin_key: 'swing' },
    { key: 'house_slot_01', name: 'Lô nhà 01', building_type: 'house_slot', tile_x: 4, tile_y: 5, width: 2, height: 2, skin_key: 'house_lv1_a' },
    { key: 'house_slot_02', name: 'Lô nhà 02', building_type: 'house_slot', tile_x: 8, tile_y: 5, width: 2, height: 2, skin_key: 'house_lv1_b' },
    { key: 'house_slot_03', name: 'Lô nhà 03', building_type: 'house_slot', tile_x: 12, tile_y: 5, width: 2, height: 2, skin_key: 'house_lv1_c' },
    { key: 'house_slot_04', name: 'Lô nhà 04', building_type: 'house_slot', tile_x: 16, tile_y: 5, width: 2, height: 2, skin_key: 'house_lv1_a' },
    { key: 'house_slot_05', name: 'Lô nhà 05', building_type: 'house_slot', tile_x: 4, tile_y: 9, width: 2, height: 2, skin_key: 'house_lv1_b' },
    { key: 'house_slot_06', name: 'Lô nhà 06', building_type: 'house_slot', tile_x: 8, tile_y: 9, width: 2, height: 2, skin_key: 'house_lv1_c' },
    { key: 'house_slot_07', name: 'Lô nhà 07', building_type: 'house_slot', tile_x: 12, tile_y: 9, width: 2, height: 2, skin_key: 'house_lv1_a' },
    { key: 'house_slot_08', name: 'Lô nhà 08', building_type: 'house_slot', tile_x: 16, tile_y: 9, width: 2, height: 2, skin_key: 'house_lv1_b' },
  ],
};

const ui = {
  shell: document.getElementById('liveShell'),
  statCitizens: document.getElementById('statCitizens'),
  statZone: document.getElementById('statZone'),
  statCamera: document.getElementById('statCamera'),
  statusText: document.getElementById('statusText'),
  wsDot: document.getElementById('wsDot'),
  cameraHudLabel: document.getElementById('cameraHudLabel'),
  announcementText: document.getElementById('announcementText'),
  zoneButtons: document.getElementById('zoneButtons'),
  eventLog: document.getElementById('eventLog'),
  clockText: document.getElementById('clockText'),
  btnAutoCam: document.getElementById('btnAutoCam'),
  btnZoomIn: document.getElementById('btnZoomIn'),
  btnZoomOut: document.getElementById('btnZoomOut'),
  minimapCanvas: document.getElementById('minimapCanvas'),
  giftGrid: document.getElementById('giftGrid'),
  giftBanner: document.getElementById('giftBanner'),
  giftBannerIcon: document.getElementById('giftBannerIcon'),
  giftBannerTitle: document.getElementById('giftBannerTitle'),
  giftBannerSub: document.getElementById('giftBannerSub'),
  phaseBadge: document.getElementById('phaseBadge'),
  lbCountPill: document.getElementById('lbCountPill'),
};

const state = {
  map: null,
  city: null,
  cameraServer: null,
  zones: [],
  ws: null,
  wsConnected: false,
  demoMode: false,
  manualCameraUntil: 0,
  lastAnnouncement: '',
  citizens: [],
  leaderboard: [],
  vehicles: null,
  giftFocus: null,
  festival: null,
  giftKing: null,
  houseLevels: {},
  selectedGiftKey: GIFT_CATALOG[0]?.key || 'rose',
  bannerTimer: null,
  demoAgents: [],
  demoTourIndex: 0,
  demoTourTimer: 0,
};

let tileMap = null;
let camera = null;
const entities = new EntityManager();
const effects = new EffectsManager();

const renderQueue = [];
let renderQueueLen = 0;
function queueEntry(y, kind, ref) {
  let e = renderQueue[renderQueueLen];
  if (!e) { e = { y: 0, kind: 0, ref: null }; renderQueue[renderQueueLen] = e; }
  e.y = y; e.kind = kind; e.ref = ref;
  renderQueueLen++;
}

let vignetteCanvas = null;
function rebuildVignette() {
  vignetteCanvas = document.createElement('canvas');
  vignetteCanvas.width = canvas.width;
  vignetteCanvas.height = canvas.height;
  const g = vignetteCanvas.getContext('2d');
  const grad = g.createRadialGradient(
    canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.36,
    canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * 0.72,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.74, 'rgba(6,14,16,0.09)');
  grad.addColorStop(1, 'rgba(4,9,14,0.34)');
  g.fillStyle = grad;
  g.fillRect(0, 0, canvas.width, canvas.height);
}

function drawVignette(c) {
  if (!vignetteCanvas || vignetteCanvas.width !== canvas.width || vignetteCanvas.height !== canvas.height) {
    rebuildVignette();
  }
  c.drawImage(vignetteCanvas, 0, 0);
}

function logEvent(text, kind = 'sys') {
  const div = document.createElement('div');
  div.className = `event-item${kind === 'gift' ? ' is-gift' : kind === 'cam' ? ' is-cam' : ''}`;
  const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  div.textContent = `[${time}] ${text}`;
  ui.eventLog.prepend(div);
  while (ui.eventLog.children.length > 24) ui.eventLog.removeChild(ui.eventLog.lastChild);
}

function showGiftBanner(icon, title, sub) {
  if (!ui.giftBanner) return;
  ui.giftBannerIcon.textContent = icon || '🎁';
  ui.giftBannerTitle.textContent = title || 'Sự kiện mới';
  ui.giftBannerSub.textContent = sub || '';
  ui.giftBanner.classList.add('show');
  if (state.bannerTimer) clearTimeout(state.bannerTimer);
  state.bannerTimer = setTimeout(() => {
    ui.giftBanner.classList.remove('show');
  }, 3600);
}

function setAnnouncement(text, kind = 'sys') {
  if (!text) return;
  ui.announcementText.textContent = text;
  if (text !== state.lastAnnouncement) {
    state.lastAnnouncement = text;
    logEvent(text, kind);
    effects.pushToast(text);
  }
}

function updateHud() {
  const zoneName = getZoneName(state.pinnedZone || state.city?.active_zone) || 'Đang tải...';
  ui.statZone.textContent = zoneName;
  ui.statCamera.textContent = (camera?.mode || 'auto').toUpperCase();
  if (ui.cameraHudLabel) {
    ui.cameraHudLabel.textContent = camera?.focusLabel || zoneName;
  }
  const pop = state.city?.total_players ?? state.citizens.length ?? 0;
  ui.statCitizens.textContent = String(pop);

  if (ui.wsDot) {
    ui.wsDot.classList.toggle('online', state.wsConnected);
    ui.wsDot.classList.toggle('demo', state.demoMode && !state.wsConnected);
  }
  if (state.wsConnected) {
    ui.statusText.textContent = `Live • NPC ${entities.npcs.size} • Cư dân ${entities.citizens.size}`;
  } else if (state.demoMode) {
    ui.statusText.textContent = `Demo Preview • NPC ${entities.npcs.size} • Cư dân ${entities.citizens.size}`;
  } else {
    ui.statusText.textContent = 'Đang kết nối máy chủ...';
  }

  const clock = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  const phaseEmoji = daynight.night > 0.55 ? '🌙' : daynight.night > 0.15 ? '🌅' : '☀️';
  ui.clockText.textContent = `${phaseEmoji} ${daynight.label} • ${clock}`;

  for (const btn of ui.zoneButtons.querySelectorAll('button[data-zone]')) {
    btn.classList.toggle('active', btn.dataset.zone === state.city?.active_zone);
  }
}

function renderLeaderboardItems(items) {
  state.leaderboard = items;
  const lb = document.getElementById('leaderboard');
  if (!lb) return;
  if (ui.lbCountPill) ui.lbCountPill.textContent = items.length ? `${items.length} cư dân` : 'Top Cư Dân';
  if (!items.length) {
    lb.innerHTML = '<div class="lb-empty">Chưa có cư dân. Gõ !join để tham gia.</div>';
    return;
  }
  const medals = { 1: '🥇', 2: '🥈', 3: '🥉' };
  lb.innerHTML = items.map((p) => {
    const name = p.display_name || p.username || 'Player';
    const initial = name.trim().charAt(0).toUpperCase() || '?';
    const bg = AVATAR_COLORS[hashString(String(p.username || name)) % AVATAR_COLORS.length];
    const rankLabel = medals[p.rank] || `#${p.rank}`;
    const topCls = p.rank <= 3 ? ` top-${p.rank}` : '';
    return `
      <div class="lb-row${topCls}">
        <div class="lb-rank">${rankLabel}</div>
        <div class="lb-avatar" style="background:${bg}">${escapeHtml(initial)}</div>
        <div class="lb-name">${escapeHtml(name)}</div>
        <div class="lb-lvl">Lv.${p.level ?? 1}</div>
      </div>
    `;
  }).join('');
}

async function refreshLeaderboard() {
  if (state.demoMode) {
    const sorted = [...state.citizens]
      .sort((a, b) => (b.level || 1) - (a.level || 1))
      .map((c, idx) => ({ rank: idx + 1, username: c.username, display_name: c.display_name, level: c.level || 1 }));
    renderLeaderboardItems(sorted);
    return;
  }
  try {
    const res = await fetch('/api/miniworld/leaderboard');
    if (!res.ok) return;
    const data = await res.json();
    renderLeaderboardItems(data.items || []);
  } catch {}
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function getZoneName(key) {
  const z = state.zones.find((it) => it.key === key);
  return z ? z.name : key;
}

function buildZoneButtons() {
  ui.zoneButtons.innerHTML = '';
  for (const z of state.zones) {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.dataset.zone = z.key;
    const icon = ZONE_ICONS[z.zone_type] || '📍';
    const shortName = z.name.replace('Khu ', '').replace('Quảng trường trung tâm', 'Quảng trường');
    btn.textContent = `${icon} ${shortName}`;
    btn.addEventListener('click', () => {
      focusZone(z.key, true);
    });
    ui.zoneButtons.appendChild(btn);
  }
}

function focusZone(zoneKey, manual = false) {
  const z = state.zones.find((it) => it.key === zoneKey);
  if (!z || !camera || !tileMap) return;
  const x = (z.x + z.width / 2) * tileMap.tileSize;
  const y = (z.y + z.height / 2) * tileMap.tileSize;
  camera.focusOn(x, y, { zoom: 1.08, mode: manual ? 'manual' : 'focus', label: z.name });
  state.city = { ...(state.city || {}), active_zone: zoneKey };
  if (manual) {
    state.manualCameraUntil = performance.now() + 12000;
    sendWs({ type: 'focus_zone', zone: zoneKey });
    logEvent(`Camera chuyển đến: ${z.name}`, 'cam');
  }
  updateHud();
}

function setAutoCamera() {
  state.manualCameraUntil = 0;
  if (camera) {
    camera.mode = 'auto';
    camera.focusLabel = 'Tự động';
  }
  if (!state.demoMode) {
    sendWs({ type: 'focus_zone', zone: state.city?.active_zone || 'central_plaza' });
    fetch('/api/miniworld/camera/auto', { method: 'POST', headers: { 'x-vlg-csrf': '1' } }).catch(() => {});
  }
  logEvent('Camera chuyển về chế độ tự động.', 'cam');
  updateHud();
}

function sendWs(payload) {
  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
    state.ws.send(JSON.stringify(payload));
  }
}

function rebuildWorld(mapData) {
  state.map = mapData;
  state.zones = mapData.zones || [];
  tileMap = new TileMap(mapData);
  state.vehicles = new Vehicles(tileMap);
  effects.setWorldContext(tileMap);
  buildZoneButtons();
}

// ------------------------------------------------------------ Demo Simulation
function initDemoSimulation() {
  state.demoMode = true;
  state.city = { status: 'demo', active_zone: 'central_plaza', total_players: 6, announcement: 'Chào mừng đến THẾ GIỚI MINI LIVE! Gõ !join để nhận nhà!' };
  rebuildWorld(DEMO_MAP);
  camera = new Camera(tileMap.widthPx, tileMap.heightPx, canvas.width, canvas.height);
  camera.smoothness = 0.06;
  focusZone('central_plaza', false);
  camera.mode = 'auto';
  camera.focusLabel = 'Quảng trường trung tâm';

  const demoNpcs = [
    { id: 1, name: 'Bác Nông Dân', role: 'farmer', x: 320, y: 800, state: 'WORKING', direction: 'down' },
    { id: 2, name: 'Cô Bán Bánh', role: 'shopkeeper', x: 1470, y: 270, state: 'IDLE', direction: 'down' },
    { id: 3, name: 'Chú Bảo Vệ', role: 'guard', x: 960, y: 560, state: 'WALKING', direction: 'right' },
    { id: 4, name: 'Tiểu Thương', role: 'vendor', x: 1640, y: 310, state: 'WORKING', direction: 'left' },
    { id: 5, name: 'Nghệ Sĩ Phố', role: 'citizen', x: 910, y: 520, state: 'CELEBRATING', direction: 'down' },
    { id: 6, name: 'Khách Công Viên', role: 'citizen', x: 940, y: 220, state: 'WALKING', direction: 'left' },
  ];
  const demoCitizens = [
    { player_id: 101, username: 'minh_anh', display_name: 'Minh Anh', level: 8, house_tile_x: 4, house_tile_y: 5, x: 930, y: 540, state: 'WALKING', direction: 'right' },
    { player_id: 102, username: 'hoang_nam', display_name: 'Hoàng Nam', level: 6, house_tile_x: 8, house_tile_y: 5, x: 280, y: 230, state: 'IDLE', direction: 'down' },
    { player_id: 103, username: 'linh_chi', display_name: 'Linh Chi', level: 5, house_tile_x: 12, house_tile_y: 5, x: 1440, y: 280, state: 'WALKING', direction: 'left' },
    { player_id: 104, username: 'tuan_kiet', display_name: 'Tuấn Kiệt', level: 4, house_tile_x: 16, house_tile_y: 5, x: 960, y: 820, state: 'CELEBRATING', direction: 'down' },
    { player_id: 105, username: 'bao_ngoc', display_name: 'Bảo Ngọc', level: 3, house_tile_x: 4, house_tile_y: 9, x: 960, y: 250, state: 'WALKING', direction: 'down' },
    { player_id: 106, username: 'gia_huy', display_name: 'Gia Huy', level: 2, house_tile_x: 8, house_tile_y: 9, x: 1260, y: 620, state: 'IDLE', direction: 'right' },
  ];

  state.demoAgents = [
    ...demoNpcs.map((n) => ({ kind: 'npc', id: n.id, homeX: n.x, homeY: n.y, tx: n.x, ty: n.y, wait: 0 })),
    ...demoCitizens.map((c) => ({ kind: 'citizen', username: c.username, homeX: c.x, homeY: c.y, tx: c.x, ty: c.y, wait: 0 })),
  ];

  entities.syncNpcs(demoNpcs);
  state.citizens = demoCitizens;
  entities.syncCitizens(demoCitizens);
  refreshLeaderboard();
  setAnnouncement(state.city.announcement);
  updateHud();
}

function tickDemoSimulation(dt) {
  if (!state.demoMode || !tileMap) return;
  for (const ag of state.demoAgents) {
    const ent = ag.kind === 'npc' ? entities.npcs.get(ag.id) : entities.citizens.get(ag.username);
    if (!ent) continue;
    if (ag.wait > 0) {
      ag.wait -= dt;
      continue;
    }
    const dx = ag.tx - ent.x;
    const dy = ag.ty - ent.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      ent.state = Math.random() < 0.25 ? 'CELEBRATING' : 'IDLE';
      ag.wait = 1.2 + Math.random() * 2.5;
      ag.tx = Math.max(64, Math.min(tileMap.widthPx - 64, ag.homeX + (Math.random() - 0.5) * 180));
      ag.ty = Math.max(64, Math.min(tileMap.heightPx - 64, ag.homeY + (Math.random() - 0.5) * 120));
    } else {
      const spd = 34 * dt;
      ent.x += (dx / dist) * spd;
      ent.y += (dy / dist) * spd;
      ent.state = 'WALKING';
      ent.direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }
  }

  // Gentle auto-tour between zones in demo mode
  if (camera && camera.mode === 'auto' && performance.now() >= state.manualCameraUntil && state.zones.length) {
    state.demoTourTimer += dt;
    if (state.demoTourTimer >= 8) {
      state.demoTourTimer = 0;
      const tourKeys = ['central_plaza', 'residential', 'commercial', 'park', 'lake', 'playground', 'farm'];
      state.demoTourIndex = (state.demoTourIndex + 1) % tourKeys.length;
      const z = state.zones.find((it) => it.key === tourKeys[state.demoTourIndex]);
      if (z) {
        camera.focusOn((z.x + z.width / 2) * tileMap.tileSize, (z.y + z.height / 2) * tileMap.tileSize, {
          zoom: 1.08, mode: 'auto', label: z.name,
        });
        state.city.active_zone = z.key;
      }
    }
  }
}

// ----------------------------------------------------------------- API & WS
async function loadInitial() {
  const [mapRes, stateRes] = await Promise.all([
    fetch('/api/miniworld/map'),
    fetch('/api/miniworld/state'),
  ]);
  if (!mapRes.ok) throw new Error('Không tải được map');
  if (!stateRes.ok) throw new Error('Không tải được state');
  const mapData = await mapRes.json();
  const stateData = await stateRes.json();

  state.demoMode = false;
  state.city = { ...stateData.city, db_ok: stateData?.db?.ok };
  state.cameraServer = stateData.camera;

  rebuildWorld(mapData);
  camera = new Camera(tileMap.widthPx, tileMap.heightPx, canvas.width, canvas.height);
  camera.smoothness = 0.06;

  if (state.cameraServer) {
    camera.focusOn(state.cameraServer.x, state.cameraServer.y, {
      zoom: state.cameraServer.zoom || 1,
      mode: state.cameraServer.mode || 'auto',
      label: state.cameraServer.focus_label || 'Tự động',
      immediate: true,
    });
  } else {
    focusZone('central_plaza', false);
  }

  if (Array.isArray(stateData.npcs)) entities.syncNpcs(stateData.npcs);
  if (Array.isArray(stateData.citizens)) {
    state.citizens = stateData.citizens;
    entities.syncCitizens(stateData.citizens);
  }

  setAnnouncement(state.city?.announcement || 'Chào mừng đến THẾ GIỚI MINI LIVE!');
  updateHud();
}

function connectWs() {
  if (state.demoMode) return;
  const net = window.__miniworldNet;
  if (!net) return;
  state.ws = {
    readyState: 1,
    send: (data) => net.send(data),
    close: () => {},
  };
  state.wsConnected = true;
  net.onMessage((msg) => handleWsMessage(msg));
  logEvent('Kết nối realtime thành công.');
  updateHud();
}

function worldPositionOfCitizen(name, player = null) {
  const c = entities.findCitizen(name);
  if (c) return { x: c.renderX ?? c.x, y: (c.renderY ?? c.y) - 12 };
  const ts = tileMap?.tileSize || 32;
  if (player && player.house_tile_x != null && player.house_tile_y != null) {
    return { x: player.house_tile_x * ts + ts / 2, y: player.house_tile_y * ts + ts + 8 - 12 };
  }
  return { x: camera ? camera.x : 0, y: camera ? camera.y : 0 };
}

function focusGiftTarget(pos, name, username, citizen = null) {
  if (!camera) return;
  const hold = 6500;
  state.giftFocus = { username: citizen?.username || username || null, name, until: performance.now() + hold };
  state.manualCameraUntil = performance.now() + hold;
  camera.focusOn(pos.x, pos.y - 10, {
    zoom: Math.max(camera.targetZoom, 1.45),
    mode: 'focus',
    label: `🎁 ${name}`,
  });
  effects.focusSpotlight(citizen, pos.x, pos.y + 12, hold);
}

function markGiftCrowns(list) {
  const king = String(state.giftKing || '').toLowerCase();
  for (const c of list || []) {
    c.crown = !!king && String(c.username || '').toLowerCase() === king;
  }
  return list;
}

function applyHouseLevels(levels) {
  if (!levels) return;
  state.houseLevels = levels;
  if (!tileMap) return;
  for (const b of tileMap.buildings) {
    if (b.building_type !== 'house_slot') continue;
    const lv = levels[`${b.tile_x},${b.tile_y}`];
    b.house_level = lv ? Math.max(1, Math.min(3, lv)) : 1;
  }
}

function startFestival(by, seconds) {
  const sec = Math.max(5, Number(seconds) || 45);
  const wasActive = !!state.festival;
  state.festival = { by, until: performance.now() + sec * 1000, nextBurst: 0 };
  if (!wasActive) {
    showGiftBanner('🎆', 'ĐẠI TIỆC THÀNH PHỐ!', `${by || 'Một viewer'} mở tiệc pháo hoa ${sec}s`);
    setAnnouncement(`🎆 Đại tiệc do ${by} mở! Tặng quà lớn để kéo dài.`, 'gift');
  }
  logEvent(`🎆 Đại tiệc: ${by} (${sec}s)`, 'gift');
}

function updateFestival(now) {
  const f = state.festival;
  if (!f) return;
  if (now >= f.until) {
    state.festival = null;
    setAnnouncement(`Đại tiệc kết thúc. Cảm ơn ${f.by || 'cả nhà'}!`, 'gift');
    return;
  }
  if (now < f.nextBurst) return;
  f.nextBurst = now + 700 + Math.random() * 600;
  const b = camera?.getVisibleBounds();
  if (!b) return;
  const x = b.left + b.width * (0.12 + Math.random() * 0.76);
  const y = b.top + b.height * (0.1 + Math.random() * 0.55);
  effects.spawnGiftEffect('Fireworks', 'medium', { x, y, username: f.by, quantity: 1, bounds: b, toast: false });
  if (Math.random() < 0.6) {
    const npcs = entities.getRenderableNpcs();
    if (npcs.length) {
      const n = npcs[(Math.random() * npcs.length) | 0];
      effects.spawnReaction(n.x, n.y, 'celebrate');
    }
  }
}

function handleWsMessage(msg) {
  if (msg.type === 'hello') {
    if (msg.map) rebuildWorld(msg.map);
    if (msg.city) state.city = { ...msg.city, db_ok: msg?.db?.ok };
    if (msg.camera && camera) applyServerCamera(msg.camera);
    if (Array.isArray(msg.npcs)) entities.syncNpcs(msg.npcs);
    if (msg.gift_king !== undefined) state.giftKing = msg.gift_king;
    if (Array.isArray(msg.citizens)) { state.citizens = markGiftCrowns(msg.citizens); entities.syncCitizens(msg.citizens); }
    if (msg.houses) applyHouseLevels(msg.houses);
    if (msg.festival) startFestival(msg.festival.by, msg.festival.seconds);
    setAnnouncement(msg.city?.announcement || state.lastAnnouncement);
    refreshLeaderboard();
    updateHud();
    return;
  }

  if (msg.type === 'tick') {
    if (msg.city) state.city = { ...(state.city || {}), ...msg.city, db_ok: state.city?.db_ok };
    if (msg.camera) applyServerCamera(msg.camera);
    if (Array.isArray(msg.npcs)) entities.syncNpcs(msg.npcs);
    if (msg.gift_king !== undefined) state.giftKing = msg.gift_king;
    if (Array.isArray(msg.citizens)) { state.citizens = markGiftCrowns(msg.citizens); entities.syncCitizens(msg.citizens); }
    if (msg.festival) {
      if (state.festival) {
        state.festival.until = performance.now() + msg.festival.seconds * 1000;
        state.festival.by = msg.festival.by;
      } else {
        startFestival(msg.festival.by, msg.festival.seconds);
      }
    }
    if (msg.city?.announcement) setAnnouncement(msg.city.announcement);
    updateHud();
    return;
  }

  if (msg.type === 'camera_focus') {
    if (msg.camera) applyServerCamera(msg.camera, true);
    if (msg.zone) state.city = { ...(state.city || {}), active_zone: msg.zone };
    logEvent(`Camera: ${getZoneName(msg.zone)}`, 'cam');
    updateHud();
    return;
  }

  if (msg.type === 'announcement') {
    setAnnouncement(msg.message || 'Thông báo mới');
    const text = msg.message || '';
    if (text.includes('gia nhập') || text.includes('quay lại')) {
      const uname = msg.player?.username || text.split(' đã')[0];
      const name = msg.player?.display_name || msg.player?.username || text.split(' đã')[0] || 'Player';
      const pos = worldPositionOfCitizen(uname, msg.player);
      effects.spawnJoinEffect(name, pos);
      showGiftBanner('🏡', `${name} gia nhập thành phố!`, 'Chào mừng cư dân mới đến với Mini World Live');
      if (msg.player?.username) {
        const r = entities.reactCitizen(msg.player.username, 'join', 2400);
        if (r) effects.spawnReaction(r.x, r.y, 'celebrate');
      }
    }
    return;
  }

  if (msg.type === 'gift') {
    setAnnouncement(msg.message || 'Quà tặng mới!', 'gift');
    const level = msg.effect || 'small';
    const name = msg.player?.display_name || msg.username || 'Player';
    const def = getGiftDef(msg.gift_name);
    const pos = worldPositionOfCitizen(msg.username, msg.player);
    const target = entities.reactCitizen(msg.username, 'gift', 3200);
    if (target) effects.spawnReaction(target.x, target.y, 'heart');
    focusGiftTarget(pos, name, msg.username, target?.citizen || null);
    const rw = msg.reward || {};
    const subBits = [`${GIFT_TIER_LABEL[level] || level}`, `x${msg.quantity || 1}`];
    if (rw.coins) subBits.push(`+${rw.coins} xu`);
    if (rw.exp) subBits.push(`+${rw.exp} EXP`);
    if (rw.extension_seconds) subBits.push(rw.extension_seconds < 120 ? `+${rw.extension_seconds}s ở lại` : `+${Math.round(rw.extension_seconds / 60)} phút ở lại`);
    if (rw.combo > 1) subBits.push(`🔥 COMBO x${rw.combo}`);
    if (rw.festival_seconds) subBits.push('🎆 Đại tiệc');
    showGiftBanner(def?.icon || '🎁', `${name} gửi ${def?.label || msg.gift_name}!`, subBits.join(' • '));
    effects.spawnGiftEffect(msg.gift_name || 'Gift', level, {
      x: pos.x, y: pos.y,
      username: msg.username,
      quantity: msg.quantity || 1,
      bounds: camera?.getVisibleBounds(),
      toast: false,
    });
    refreshLeaderboard();
    return;
  }

  if (msg.type === 'citizens') {
    if (Array.isArray(msg.citizens)) { state.citizens = markGiftCrowns(msg.citizens); entities.syncCitizens(msg.citizens); }
    refreshLeaderboard();
    return;
  }

  if (msg.type === 'festival') {
    startFestival(msg.by, msg.seconds);
    return;
  }

  if (msg.type === 'houses') {
    applyHouseLevels(msg.levels);
    return;
  }

  if (msg.type === 'level_up') {
    setAnnouncement(msg.message || 'Lên cấp!', 'gift');
    const target = entities.reactCitizen(msg.username, 'gift', 3200);
    if (target) effects.spawnReaction(target.x, target.y, 'celebrate');
    showGiftBanner('⬆️', msg.message || 'Lên cấp!', `Nhân vật đạt cấp ${msg.level}`);
    return;
  }
}

function applyServerCamera(cam, force = false) {
  if (!camera) return;
  if (state.pinnedZone) return;
  const manualHold = performance.now() < state.manualCameraUntil;
  if (manualHold && !force) return;
  const mode = cam.mode || 'auto';
  camera.focusOn(cam.target_x ?? cam.x, cam.target_y ?? cam.y, {
    zoom: cam.target_zoom ?? cam.zoom ?? 1,
    mode,
    label: cam.focus_label || getZoneName(state.city?.active_zone) || 'Tự động',
  });
  if (force) state.manualCameraUntil = 0;
}

// ------------------------------------------------------------------- Minimap
function renderMinimap() {
  const mc = ui.minimapCanvas;
  if (!mc || !tileMap || !camera) return;
  const mctx = mc.getContext('2d');
  const mw = mc.width, mh = mc.height;
  const sx = mw / tileMap.widthPx;
  const sy = mh / tileMap.heightPx;

  mctx.fillStyle = '#2d7c64';
  mctx.fillRect(0, 0, mw, mh);

  // Zone patches
  const zoneCols = {
    plaza: '#8a8f9f',
    residential: '#459e7d',
    commercial: '#63768f',
    farm: '#548e48',
    park: '#36926a',
    lake: '#3d90c8',
    playground: '#b89f69',
    future: '#5a635e',
  };
  for (const z of tileMap.zones) {
    mctx.fillStyle = zoneCols[z.zone_type] || '#459e7d';
    mctx.fillRect(z.x * tileMap.tileSize * sx, z.y * tileMap.tileSize * sy, z.width * tileMap.tileSize * sx, z.height * tileMap.tileSize * sy);
  }

  // Roads
  mctx.fillStyle = '#383e4e';
  for (const r of tileMap.roadTiles) {
    mctx.fillRect(r.tx * tileMap.tileSize * sx, r.ty * tileMap.tileSize * sy, Math.ceil(tileMap.tileSize * sx), Math.ceil(tileMap.tileSize * sy));
  }

  // Buildings
  mctx.fillStyle = '#e7c17a';
  for (const b of tileMap.buildings) {
    mctx.fillRect(b.tile_x * tileMap.tileSize * sx, b.tile_y * tileMap.tileSize * sy, Math.max(2, b.width * tileMap.tileSize * sx), Math.max(2, b.height * tileMap.tileSize * sy));
  }

  // NPCs & Citizens
  mctx.fillStyle = '#4de4ff';
  for (const n of entities.npcs.values()) {
    mctx.fillRect((n.renderX ?? n.x) * sx - 1, (n.renderY ?? n.y) * sy - 1, 2.5, 2.5);
  }
  mctx.fillStyle = '#ffd86b';
  for (const c of entities.citizens.values()) {
    mctx.fillRect((c.renderX ?? c.x) * sx - 1.5, (c.renderY ?? c.y) * sy - 1.5, 3.5, 3.5);
  }

  // Active camera viewport box
  const b = camera.getVisibleBounds();
  const vx = Math.max(0, b.left * sx);
  const vy = Math.max(0, b.top * sy);
  const vw = Math.min(mw - vx, b.width * sx);
  const vh = Math.min(mh - vy, b.height * sy);
  mctx.strokeStyle = '#ffffff';
  mctx.lineWidth = 1.5;
  mctx.strokeRect(vx + 0.5, vy + 0.5, Math.max(4, vw - 1), Math.max(4, vh - 1));
}

// ----------------------------------------------------------------- Main Loop
let lastFrame = performance.now();
function render(now) {
  requestAnimationFrame(render);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  ctx.imageSmoothingEnabled = false;
  clearCanvas(ctx, canvas.width, canvas.height, '#419e82');
  if (!tileMap || !camera) return;

  if (state.demoMode) tickDemoSimulation(dt);

  if (camera.mode === 'manual' && performance.now() >= state.manualCameraUntil) {
    camera.mode = 'auto';
  }

  if (state.giftFocus) {
    if (performance.now() >= state.giftFocus.until) {
      state.giftFocus = null;
    } else if (state.giftFocus.username && camera.mode === 'focus') {
      const c = entities.findCitizen(state.giftFocus.username);
      if (c) {
        camera.focusOn(c.renderX ?? c.x, (c.renderY ?? c.y) - 24, {
          zoom: camera.targetZoom, mode: 'focus', label: `🎁 ${state.giftFocus.name}`,
        });
      }
    }
  }

  camera.update();
  daynight.update(dt);
  entities.update(dt, effects);
  if (state.vehicles) state.vehicles.update(dt);
  effects.update(dt);
  updateFestival(now);

  const ts = tileMap.tileSize;
  const bounds = camera.getVisibleBounds();

  camera.applyTransform(ctx);
  if (effects.shakeX || effects.shakeY) ctx.translate(effects.shakeX, effects.shakeY);
  tileMap.drawGround(ctx, camera, now);
  effects.drawWorldGroundImpacts(ctx);

  renderQueueLen = 0;
  for (const b of tileMap.buildings) {
    const bx = b.tile_x * ts, bw = b.width * ts, by = b.tile_y * ts, bh = b.height * ts;
    if (bx + bw < bounds.left - 50 || bx > bounds.right + 50 || by + bh < bounds.top - 110 || by > bounds.bottom + 50) continue;
    queueEntry(by + bh - (b.building_type === 'field' ? 8 : 0), KNOWN_KINDS.BUILDING, b);
  }
  for (const d of tileMap.tallDecor) {
    const x = d.tx * ts, y = d.ty * ts;
    if (x + ts < bounds.left - 70 || x > bounds.right + 70 || y + ts < bounds.top - 100 || y > bounds.bottom + 70) continue;
    queueEntry(y + ts + (d.type === 'citytree' ? 8 : 2), KNOWN_KINDS.DECOR, d);
  }
  if (state.vehicles) {
    for (const c of state.vehicles.cars) {
      if (c.asleep) continue;
      if (c.x < bounds.left - 80 || c.x > bounds.right + 80 || c.y < bounds.top - 80 || c.y > bounds.bottom + 80) continue;
      queueEntry(state.vehicles.sortY(c), KNOWN_KINDS.VEHICLE, c);
    }
  }
  for (const npc of entities.getRenderableNpcs()) {
    if (npc.x < bounds.left - 60 || npc.x > bounds.right + 60 || npc.y < bounds.top - 70 || npc.y > bounds.bottom + 60) continue;
    queueEntry(npc.y + 9, KNOWN_KINDS.NPC, npc);
  }
  const citizenList = entities.getRenderableCitizens();
  const crowd = citizenList.length;
  for (const c of citizenList) {
    if (c.x < bounds.left - 60 || c.x > bounds.right + 60 || c.y < bounds.top - 70 || c.y > bounds.bottom + 60) continue;
    const focused = state.giftFocus?.username && String(c.username) === String(state.giftFocus.username);
    c.showTag = crowd <= 24 || !!c.reaction || focused;
    queueEntry(c.y + 9, KNOWN_KINDS.CITIZEN, c);
  }

  const active = renderQueue.slice(0, renderQueueLen);
  active.sort((a, b) => a.y - b.y);
  for (const it of active) {
    switch (it.kind) {
      case KNOWN_KINDS.BUILDING: drawBuilding(ctx, it.ref, ts, now, effects); break;
      case KNOWN_KINDS.DECOR: tileMap.drawDecorItem(ctx, it.ref, ts, now); break;
      case KNOWN_KINDS.VEHICLE: state.vehicles.drawCar(ctx, it.ref, now, effects); break;
      case KNOWN_KINDS.NPC: drawNpc(ctx, it.ref, ts, now, effects); break;
      case KNOWN_KINDS.CITIZEN: drawCitizen(ctx, it.ref, ts, now, effects); break;
    }
  }

  tileMap.drawZoneLabels(ctx, camera);
  camera.restoreTransform(ctx);

  daynight.drawTint(ctx, canvas.width, canvas.height);

  camera.applyTransform(ctx);
  if (effects.shakeX || effects.shakeY) ctx.translate(effects.shakeX, effects.shakeY);
  if (daynight.night > 0.05) {
    for (const b of tileMap.buildings) drawBuildingNight(ctx, b, ts, daynight.night, now);
    if (state.vehicles) state.vehicles.drawNight(ctx, daynight.night, now);
    const lampLights = [];
    tileMap.collectLampLights(bounds, daynight.night, now, lampLights);
    for (const L of lampLights) {
      daynight.drawGlow(ctx, L.x, L.y, L.r, L.color, L.alpha);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lampLights) {
      ctx.fillStyle = `rgba(255, 244, 196, ${(0.9 * daynight.night).toFixed(3)})`;
      ctx.fillRect(Math.round(L.x) - 2, Math.round(L.y) - 2, 4, 4);
    }
    ctx.restore();
  }
  effects.drawWorld(ctx);
  camera.restoreTransform(ctx);

  daynight.drawAmbient(ctx, canvas.width, canvas.height, now, dt);
  drawVignette(ctx);
  effects.drawScreen(ctx, canvas.width, canvas.height);

  renderMinimap();
}

// ------------------------------------------------------------- Local / API Actions
function triggerDemoCommand(username, command) {
  const uname = username.toLowerCase();
  let c = entities.findCitizen(uname);
  if (command === '!join') {
    if (!c) {
      const slot = (state.citizens.length % 8);
      const hx = 4 + (slot % 4) * 4;
      const hy = slot < 4 ? 5 : 9;
      const nc = {
        player_id: 200 + state.citizens.length + 1,
        username: uname,
        display_name: username,
        level: 1,
        house_tile_x: hx,
        house_tile_y: hy,
        x: hx * 32 + 32,
        y: (hy + 2) * 32 + 12,
        state: 'CELEBRATING',
        direction: 'down',
      };
      state.citizens.push(nc);
      state.demoAgents.push({ kind: 'citizen', username: uname, homeX: nc.x, homeY: nc.y, tx: nc.x, ty: nc.y, wait: 1.5 });
      entities.syncCitizens(state.citizens);
      state.city.total_players = state.citizens.length;
      c = entities.findCitizen(uname);
    }
    const pos = worldPositionOfCitizen(uname);
    effects.spawnJoinEffect(username, pos);
    const r = entities.reactCitizen(uname, 'join', 2500);
    if (r) effects.spawnReaction(r.x, r.y, 'celebrate');
    camera?.focusOn(pos.x, pos.y, { zoom: 1.35, mode: 'focus', label: `🏡 ${username}` });
    state.manualCameraUntil = performance.now() + 5000;
    setAnnouncement(`${username} đã gia nhập thành phố!`);
    showGiftBanner('🏡', `${username} gia nhập thành phố!`, 'Nhận nhà tại Khu dân cư');
    refreshLeaderboard();
    updateHud();
    return;
  }
  if (command === '!home') {
    if (!c) return triggerDemoCommand(username, '!join');
    const hx = (c.house_tile_x ?? 4) * 32 + 32;
    const hy = (c.house_tile_y ?? 5) * 32 + 32;
    camera?.focusOn(hx, hy, { zoom: 1.4, mode: 'focus', label: `🏠 Nhà ${c.display_name}` });
    state.manualCameraUntil = performance.now() + 5000;
    logEvent(`Camera về nhà của ${c.display_name}`, 'cam');
    return;
  }
  if (command === '!top') {
    refreshLeaderboard();
    const top1 = state.leaderboard[0];
    setAnnouncement(top1 ? `Top 1 hiện tại: ${top1.display_name} (Lv.${top1.level})!` : 'Bảng xếp hạng đã cập nhật!');
  }
}

async function sendCommand(command) {
  const username = (document.getElementById('testUsername')?.value || 'viewer01').trim() || 'viewer01';
  if (state.demoMode) {
    triggerDemoCommand(username, command);
    return;
  }
  try {
    const res = await fetch('/api/miniworld/command', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-vlg-csrf': '1' },
      body: JSON.stringify({ username, command, source: 'mock-ui' }),
    });
    const data = await res.json();
    logEvent(data.message || JSON.stringify(data));
    if (data.player) refreshLeaderboard();
  } catch {
    triggerDemoCommand(username, command);
  }
}

async function triggerGift(def) {
  const username = (document.getElementById('testUsername')?.value || 'viewer01').trim() || 'viewer01';
  if (state.demoMode) {
    if (!entities.findCitizen(username)) triggerDemoCommand(username, '!join');
    const c = entities.findCitizen(username);
    if (c) c.level = (c.level || 1) + (def.tier === 'large' ? 2 : 1);
    const orig = state.citizens.find((it) => it.username.toLowerCase() === username.toLowerCase());
    if (orig && c) orig.level = c.level;
    const pos = worldPositionOfCitizen(username);
    const target = entities.reactCitizen(username, 'gift', 3200);
    if (target) effects.spawnReaction(target.x, target.y, 'heart');
    focusGiftTarget(pos, username, username, target?.citizen || null);
    showGiftBanner(def.icon, `${username} gửi ${def.label}!`, `${def.price} xu • ${GIFT_TIER_LABEL[def.tier] || def.tier}`);
    effects.spawnGiftEffect(def.apiName, def.tier, {
      x: pos.x, y: pos.y, username, quantity: 1, bounds: camera?.getVisibleBounds(), toast: false,
    });
    setAnnouncement(`🎁 ${username} đã tặng ${def.label} (${def.price} xu)!`, 'gift');
    refreshLeaderboard();
    updateHud();
    return;
  }
  try {
    const res = await fetch('/api/miniworld/gift', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-vlg-csrf': '1' },
      body: JSON.stringify({ username, gift_name: def.apiName, quantity: 1, gift_value: def.price }),
    });
    const data = await res.json();
    logEvent(data.message || 'Đã gửi quà', 'gift');
    refreshLeaderboard();
  } catch {
    logEvent('Lỗi gửi quà.');
  }
}

function populateGiftSelectAndGrid() {
  const sel = document.getElementById('giftSelect');
  if (sel && !sel.options.length) {
    for (const def of GIFT_CATALOG) {
      const opt = document.createElement('option');
      opt.value = def.key;
      opt.textContent = `${def.icon} ${def.label} — ${def.price} xu`;
      sel.appendChild(opt);
    }
  }
  if (!ui.giftGrid || ui.giftGrid.children.length) return;
  for (const def of GIFT_CATALOG) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `gift-card${def.key === state.selectedGiftKey ? ' selected' : ''}`;
    card.dataset.gift = def.key;
    card.title = `${def.label} (${def.price} xu) — ${def.desc}`;
    card.innerHTML = `
      <span class="g-ico">${def.icon}</span>
      <span class="g-info">
        <div class="g-name">${escapeHtml(def.label)}</div>
        <div class="g-price">${def.price} xu</div>
      </span>
    `;
    card.addEventListener('click', () => {
      state.selectedGiftKey = def.key;
      if (sel) sel.value = def.key;
      for (const el of ui.giftGrid.querySelectorAll('.gift-card')) {
        el.classList.toggle('selected', el.dataset.gift === def.key);
      }
      triggerGift(def);
    });
    ui.giftGrid.appendChild(card);
  }
}

function setLayoutMode(mode) {
  const portrait = mode === 'portrait';
  ui.shell?.classList.toggle('layout-portrait', portrait);
  for (const btn of document.querySelectorAll('.seg-btn[data-layout]')) {
    btn.classList.toggle('active', btn.dataset.layout === mode);
  }
  const w = portrait ? 540 : 1280;
  const h = portrait ? 960 : 720;
  ctx = setupCanvas(canvas, w, h);
  if (camera) camera.resize(w, h);
  rebuildVignette();
}

function bindFullscreen() {
  const shell = ui.shell;
  const btn = document.getElementById('btnFullscreen');
  const cleanBtn = document.getElementById('btnCleanStream');
  if (!shell || !btn) return;
  const sync = () => {
    const on = shell.classList.contains('game-fullscreen');
    document.body.classList.toggle('no-scroll', on);
    btn.textContent = on ? '✕' : '⛶';
    btn.title = on ? 'Thoát toàn màn hình' : 'Toàn màn hình (Phím F)';
    cleanBtn?.classList.toggle('active', on);
  };
  const toggle = () => {
    const on = shell.classList.toggle('game-fullscreen');
    sync();
    if (on) {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };
  btn.addEventListener('click', toggle);
  cleanBtn?.addEventListener('click', toggle);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && shell.classList.contains('game-fullscreen')) {
      shell.classList.remove('game-fullscreen');
      sync();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'f' && e.key !== 'F') return;
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    toggle();
  });
}

function bindMinimap() {
  const mc = ui.minimapCanvas;
  if (!mc) return;
  let dragging = false;
  const jump = (ev) => {
    if (!tileMap || !camera) return;
    const rect = mc.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    camera.focusOn(u * tileMap.widthPx, v * tileMap.heightPx, { mode: 'manual', label: 'Bản đồ' });
    state.manualCameraUntil = performance.now() + 12000;
    updateHud();
  };
  mc.addEventListener('mousedown', (e) => { dragging = true; jump(e); });
  window.addEventListener('mouseup', () => { dragging = false; });
  mc.addEventListener('mousemove', (e) => { if (dragging) jump(e); });
}

function bindUi() {
  populateGiftSelectAndGrid();
  bindFullscreen();
  bindMinimap();

  for (const btn of document.querySelectorAll('.seg-btn[data-layout]')) {
    btn.addEventListener('click', () => setLayoutMode(btn.dataset.layout));
  }

  for (const btn of document.querySelectorAll('#phaseButtons .phase-btn')) {
    btn.addEventListener('click', () => {
      const p = btn.dataset.phase || 'auto';
      daynight.setPreset(p);
      for (const b of document.querySelectorAll('#phaseButtons .phase-btn')) {
        b.classList.toggle('active', b.dataset.phase === p);
      }
      const names = { auto: 'Tự động', day: 'Ban ngày', sunset: 'Hoàng hôn', night: 'Ban đêm' };
      if (ui.phaseBadge) ui.phaseBadge.textContent = names[p] || p;
      updateHud();
    });
  }

  ui.btnAutoCam.addEventListener('click', setAutoCamera);
  ui.btnZoomIn.addEventListener('click', () => { camera?.zoomBy(1.12); state.manualCameraUntil = performance.now() + 8000; updateHud(); });
  ui.btnZoomOut.addEventListener('click', () => { camera?.zoomBy(0.9); state.manualCameraUntil = performance.now() + 8000; updateHud(); });

  document.getElementById('btnTestGift')?.addEventListener('click', () => {
    const def = getGiftDef(state.selectedGiftKey) || GIFT_CATALOG[0];
    triggerGift(def);
  });
  document.getElementById('btnTestJoin')?.addEventListener('click', () => sendCommand('!join'));
  document.getElementById('btnTestHome')?.addEventListener('click', () => sendCommand('!home'));
  document.getElementById('btnTestTop')?.addEventListener('click', async () => {
    await sendCommand('!top');
    refreshLeaderboard();
  });

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener('mousedown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('mouseup', () => { dragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (!dragging || !camera) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    camera.panBy(-dx * 1.5, -dy * 1.5);
    state.manualCameraUntil = performance.now() + 12000;
    updateHud();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!camera) return;
    const factor = e.deltaY < 0 ? 1.1 : 0.92;
    camera.zoomBy(factor);
    state.manualCameraUntil = performance.now() + 8000;
    updateHud();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (!camera) return;
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    const step = 40;
    if (e.key === 'ArrowLeft') { camera.panBy(-step, 0); state.manualCameraUntil = performance.now() + 8000; }
    if (e.key === 'ArrowRight') { camera.panBy(step, 0); state.manualCameraUntil = performance.now() + 8000; }
    if (e.key === 'ArrowUp') { camera.panBy(0, -step); state.manualCameraUntil = performance.now() + 8000; }
    if (e.key === 'ArrowDown') { camera.panBy(0, step); state.manualCameraUntil = performance.now() + 8000; }
    if (e.key === '+') camera.zoomBy(1.1);
    if (e.key === '-') camera.zoomBy(0.9);
  });
}

async function boot() {
  bindUi();
  try {
    const kits = await loadAllKits();
    if (kits.city) logEvent('Đã tải gói art cityandcharactor.');
    if (kits.home) logEvent('Đã tải gói art home.');
    if (kits.anim) logEvent('Đã tải gói art animation.');
  } catch {}

  try {
    await loadInitial();
    logEvent('Tải bản đồ từ máy chủ thành công.');
    refreshLeaderboard();
  } catch (err) {
    console.warn('Backend unavailable, starting Demo Preview:', err);
    initDemoSimulation();
    logEvent('Chế độ Demo Preview đang hoạt động (không cần backend).');
  }

  const params = new URLSearchParams(window.location.search);
  const ql = params.get('layout');
  if (ql === 'portrait') setLayoutMode('portrait');
  const qz = params.get('zone');
  const qzObj = qz ? state.zones.find((z) => z.key === qz) : null;
  if (qzObj && camera && tileMap) {
    state.pinnedZone = qz;
    state.manualCameraUntil = performance.now() + 600000;
    state.city = { ...(state.city || {}), active_zone: qz };
    camera.focusOn((qzObj.x + qzObj.width / 2) * tileMap.tileSize, (qzObj.y + qzObj.height / 2) * tileMap.tileSize, {
      zoom: 1.08, mode: 'manual', label: qzObj.name, immediate: true,
    });
    updateHud();
  }
  const qp = params.get('phase');
  if (qp !== null && qp !== '' && Number.isFinite(Number(qp))) {
    daynight.t = Math.max(0, Math.min(0.999, Number(qp)));
    daynight.update(0);
  }

  connectWs();
  requestAnimationFrame(render);
  setInterval(updateHud, 1000);
  setInterval(refreshLeaderboard, 10000);
}

window.__minilive = {
  state, entities, effects, daynight,
  get tileMap() { return tileMap; },
  get camera() { return camera; },
  get kits() { return { city: cityKit.ready, home: homeKit.ready, anim: animKit.ready }; },
};

boot();
