import { lerp } from './animation.js';
import { daynight } from './daynight.js';
import { hash2 } from './palette.js';

// Night-time "everyone goes home" factor for a character (1 = fully visible).
function nightVisibility(seedA, seedB, night, { sleepFrom = 0.16, span = 0.5, fade = 0.2, min = 0 } = {}) {
  const r = hash2(seedA || 1, seedB, 13);
  const sleepAt = sleepFrom + r * span;
  const u = (night - sleepAt) / fade;
  return Math.max(min, Math.min(1, 1 - u));
}

export class EntityManager {
  constructor() {
    this.npcs = new Map();
    this.citizens = new Map();
  }

  syncNpcs(list) {
    const seen = new Set();
    for (const n of list || []) {
      seen.add(n.id);
      const existing = this.npcs.get(n.id);
      if (!existing) {
        this.npcs.set(n.id, { ...n, renderX: n.x, renderY: n.y, dustT: Math.random() * 0.2, vis: 1 });
      } else {
        Object.assign(existing, n);
      }
    }
    for (const id of Array.from(this.npcs.keys())) {
      if (!seen.has(id)) this.npcs.delete(id);
    }
  }

  syncCitizens(list) {
    const seen = new Set();
    for (const c of list || []) {
      const key = c.username || c.player_id;
      seen.add(key);
      const existing = this.citizens.get(key);
      if (!existing) {
        this.citizens.set(key, { ...c, renderX: c.x, renderY: c.y, dustT: Math.random() * 0.2, vis: 1 });
      } else {
        Object.assign(existing, c);
      }
    }
    for (const key of Array.from(this.citizens.keys())) {
      if (!seen.has(key)) this.citizens.delete(key);
    }
  }

  // Find a citizen entry (mutable reference) by username or display name.
  findCitizen(name) {
    if (!name) return null;
    const target = String(name).trim().toLowerCase();
    for (const c of this.citizens.values()) {
      if (String(c.username || '').toLowerCase() === target) return c;
      if (String(c.display_name || '').toLowerCase() === target) return c;
    }
    return null;
  }

  reactCitizen(name, type = 'gift', duration = 2800) {
    const c = this.findCitizen(name);
    if (!c) return null;
    const now = performance.now();
    c.reaction = { type, start: now, until: now + duration };
    return { x: c.renderX ?? c.x, y: c.renderY ?? c.y, citizen: c };
  }

  update(dt, effects = null) {
    const t = Math.min(1, dt * 8);
    const now = performance.now();
    const night = daynight.night;
    const fade = Math.min(1, dt * 2.2);
    for (const npc of this.npcs.values()) {
      npc.renderX = lerp(npc.renderX, npc.x, t);
      npc.renderY = lerp(npc.renderY, npc.y, t);
      // Guards stay out at night, everyone else goes home.
      const isGuard = String(npc.role || '').toLowerCase() === 'guard';
      const target = isGuard ? 1 : nightVisibility(npc.id, 7, night);
      npc.vis = lerp(npc.vis ?? 1, target, fade);
      if (effects && npc.state === 'WALKING' && npc.vis > 0.25) {
        npc.dustT = (npc.dustT || 0) + dt;
        if (npc.dustT > 0.2) { npc.dustT = 0; effects.emitDust(npc.renderX, npc.renderY + 2); }
      }
    }
    for (const c of this.citizens.values()) {
      c.renderX = lerp(c.renderX, c.x, t);
      c.renderY = lerp(c.renderY, c.y, t);
      if (c.reaction && now >= c.reaction.until) c.reaction = null;
      // Player characters dim down at night too, but a gift / reaction wakes them fully.
      let target = nightVisibility(c.player_id, 11, night, { sleepFrom: 0.42, span: 0.25, fade: 0.25, min: 0.35 });
      if (c.reaction) target = 1;
      c.vis = lerp(c.vis ?? 1, target, fade);
      if (effects && c.state === 'WALKING' && c.vis > 0.25) {
        c.dustT = (c.dustT || 0) + dt;
        if (c.dustT > 0.2) { c.dustT = 0; effects.emitDust(c.renderX, c.renderY + 2); }
      }
    }
  }

  getRenderableNpcs() {
    const out = [];
    for (const n of this.npcs.values()) {
      if ((n.vis ?? 1) <= 0.04) continue;
      out.push({ ...n, x: n.renderX, y: n.renderY });
    }
    return out;
  }

  getRenderableCitizens() {
    const out = [];
    for (const c of this.citizens.values()) {
      if ((c.vis ?? 1) <= 0.04) continue;
      out.push({ ...c, x: c.renderX, y: c.renderY });
    }
    return out;
  }
}
