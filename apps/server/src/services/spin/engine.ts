import {
  DEFAULT_SPIN_ARENA,
  DEFAULT_SPIN_ROUNDS,
  DEFAULT_SPIN_TIKTOK,
} from "@vlg/shared";
import type { SpinBuffDef, SpinGiftMapping, SpinStateSnapshot } from "@vlg/shared";
import { nowSec } from "./clock.js";
import { resolveContact } from "./combat.js";
import { buildLeaderboard } from "./leaderboard.js";
import { Phase, RoundManager } from "./rounds.js";
import { TopInstance } from "./tops.js";
import type { PhysicsWorld } from "./physics/index.js";
import { normalizeKey } from "./config.js";
import { GameConfig } from "./config.js";
import type { SpinConfigStore } from "./store.js";

export const TICK_HZ = 30;
export const TICK_DT = 1 / TICK_HZ;
export const BROADCAST_HZ = 15;
export const BATTLE_SPIN_BASE = 55.0;

type BroadcastFn = (message: Record<string, unknown>) => void;

interface ComboState {
  count: number;
  at: number;
}

/** Engine có thẩm quyền cho Spin Clash: vòng đấu, vật lý, combat, buff, BXH. */
export class SpinEngine {
  public readonly store: SpinConfigStore;
  public cfg: GameConfig;
  public readonly physics: PhysicsWorld;
  public readonly round: RoundManager;
  public readonly rng: () => number = Math.random;

  public tops = new Map<string, TopInstance>();
  private nextId = 1;
  private likes = new Map<string, number>();
  private combos = new Map<string, ComboState>();
  private sessionWins = new Map<string, number>();

  private running = false;
  private paused = false;
  private pausedAt: number | null = null;
  private lastTick: number;
  private lastBroadcast = 0;
  private roundEnd: number | null = null;
  private lastPairHit = new Map<string, number>();
  private readonly broadcast: BroadcastFn;

  public static async create(store: SpinConfigStore, physics: PhysicsWorld, broadcast: BroadcastFn): Promise<SpinEngine> {
    const engine = new SpinEngine(store, physics, broadcast);
    return engine;
  }

  constructor(store: SpinConfigStore, physics: PhysicsWorld, broadcast: BroadcastFn) {
    this.store = store;
    this.broadcast = broadcast;
    this.cfg = new GameConfig(store.load());
    this.physics = physics;
    this.round = new RoundManager(this.cfg.rounds as unknown as Record<string, unknown>, nowSec());
    this.lastTick = nowSec();
  }

  public get isRunning(): boolean {
    return this.running;
  }

  public markRunning(running: boolean): void {
    this.running = running;
    this.lastTick = nowSec();
  }

  // ------------------------------------------------------------ config
  public reloadConfig(): void {
    const oldArena = this.cfg.arena;
    this.cfg = new GameConfig(this.store.load());
    this.round.applyConfig(this.cfg.rounds as unknown as Record<string, unknown>);
    for (const top of this.tops.values()) top.buffs.setDefinitions(this.cfg.buffs);
    const newArena = this.cfg.arena;
    if (
      oldArena.radius !== newArena.radius ||
      oldArena.bowl_depth !== newArena.bowl_depth ||
      oldArena.segments !== newArena.segments ||
      oldArena.gravity !== newArena.gravity
    ) {
      this.rebuildArena();
    }
  }

  private rebuildArena(): void {
    for (const top of this.tops.values()) {
      if (top.spawned) {
        this.physics.removeTop(top.id);
        top.spawned = false;
      }
    }
    this.physics.initArena(this.cfg.arena as unknown as Record<string, unknown>);
    if (this.round.inBattle()) {
      for (const top of this.tops.values()) if (top.alive) this.spawnTop(top);
    }
  }

  // ------------------------------------------------------------ main step
  public step(rawDt: number, now = nowSec()): void {
    const dt = Math.min(0.1, Math.max(0, rawDt));
    if (this.paused) {
      if (now - this.lastBroadcast >= 1 / BROADCAST_HZ) {
        this.lastBroadcast = now;
        this.broadcastState(now);
      }
      return;
    }

    this.updatePhase(now);

    if (this.round.phase === Phase.WAITING || this.round.phase === Phase.COUNTDOWN) {
      this.stepPhysicsOnly(dt, now);
    } else if (this.round.inBattle()) {
      this.stepBattle(dt, now);
    } else {
      this.tickIdleBuffs(now);
    }

    if (now - this.lastBroadcast >= 1 / BROADCAST_HZ) {
      this.lastBroadcast = now;
      this.broadcastState(now);
    }
  }

  private stepPhysicsOnly(dt: number, now: number): void {
    if (![...this.tops.values()].some((t) => t.spawned)) return;
    let snapshot;
    try {
      snapshot = this.physics.tick(dt);
    } catch (error) {
      console.error("[spin] Physics step failed (idle)", error);
      return;
    }
    const byId = new Map(snapshot.tops.map((s) => [s.id, s]));
    for (const top of this.tops.values()) {
      if (!top.spawned) continue;
      const state = byId.get(top.id);
      if (!state) continue;
      top.p = state.p;
      top.q = state.q;
      top.tilt = Number(state.tilt ?? 0);
      const expected = Math.max(1, BATTLE_SPIN_BASE * top.spinPower);
      top.spinRatio = Math.max(0, Math.min(1, Number(state.spin ?? 0) / expected));
      top.buffs.tick(now);
    }
  }

  private updatePhase(now: number): void {
    const r = this.round;
    const cfg = this.cfg.rounds as unknown as Record<string, unknown>;
    const survivors = [...this.tops.values()].filter((t) => t.alive);

    if (r.phase === Phase.WAITING) {
      const ready = survivors.length >= Number(cfg.min_tops_to_start ?? 2);
      if (ready && r.elapsed(now) >= Number(cfg.wait_seconds ?? 0)) {
        if (Number(cfg.countdown_seconds ?? 0) <= 0) this.startBattle(now);
        else this.startCountdown(now);
      }
    } else if (r.phase === Phase.COUNTDOWN) {
      if ((r.timeLeft(now) ?? 0) <= 0) this.startBattle(now);
    } else if (r.phase === Phase.BATTLE || r.phase === Phase.FINAL_BATTLE) {
      if (survivors.length <= 1) {
        this.endRound(now, survivors[0] ?? null);
      } else if (
        r.phase === Phase.BATTLE &&
        survivors.length <= Number(cfg.final_battle_at_alive ?? 2) &&
        this.tops.size > Number(cfg.final_battle_at_alive ?? 2)
      ) {
        this.enterFinal(now, survivors);
      } else if ((r.timeLeft(now) ?? 0) <= 0) {
        this.resolveTimeout(now, survivors);
      }
    } else if (r.phase === Phase.VICTORY || r.phase === Phase.RESULTS || r.phase === Phase.RESET) {
      if (this.roundEnd !== null && now - this.roundEnd >= 4 && this.readyForNextRound()) {
        this.resetRound(now);
      } else if ((r.timeLeft(now) ?? 0) <= 0) {
        if (r.phase === Phase.VICTORY) r.setPhase(Phase.RESULTS, now);
        else if (r.phase === Phase.RESULTS) r.setPhase(Phase.RESET, now);
        else this.resetRound(now);
      }
    }
  }

  // ------------------------------------------------------------ battle
  private stepBattle(dt: number, now: number): void {
    let snapshot;
    try {
      snapshot = this.physics.tick(dt);
    } catch (error) {
      console.error("[spin] Physics step failed", error);
      return;
    }

    const byId = new Map(snapshot.tops.map((s) => [s.id, s]));
    for (const top of [...this.tops.values()]) {
      if (!top.spawned || !top.alive) continue;
      const state = byId.get(top.id);
      if (!state) continue;
      top.p = state.p;
      top.q = state.q;
      top.tilt = Number(state.tilt ?? 0);
      const expected = Math.max(1, BATTLE_SPIN_BASE * top.spinPower);
      top.spinRatio = Math.max(0, Math.min(1, Number(state.spin ?? 0) / expected));
      if (state.out) {
        this.eliminate(top, now, "out_of_arena");
        continue;
      }
      if (top.tilt > 1.15) top.highTiltTime += dt;
      else top.highTiltTime = Math.max(0, top.highTiltTime - dt * 0.5);
      if (top.highTiltTime > 1.4) {
        this.eliminate(top, now, "toppled");
        continue;
      }
      if (top.spinRatio < 0.06) top.lowSpinTime += dt;
      else top.lowSpinTime = Math.max(0, top.lowSpinTime - dt);
      if (top.lowSpinTime > 2.5) {
        this.eliminate(top, now, "spin_out");
        continue;
      }
      this.tickTopBuffs(top, now, dt);
    }

    for (const contact of snapshot.contacts) {
      const a = this.tops.get(String(contact.a));
      const b = this.tops.get(String(contact.b));
      if (!a || !b || !a.alive || !b.alive) continue;
      const pair = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
      if (now - (this.lastPairHit.get(pair) ?? 0) < 0.35) continue;
      this.lastPairHit.set(pair, now);
      const force = Number(contact.force ?? 0);
      const events = resolveContact(a, b, force, this.rng);
      for (const hit of events) {
        this.emitHit(hit, a, b);
        this.applyKnockback(hit.attacker, hit.defender);
      }
      if (a.hp <= 0) this.eliminate(a, now, "hp_zero");
      if (b.hp <= 0) this.eliminate(b, now, "hp_zero");
    }
  }

  private tickTopBuffs(top: TopInstance, now: number, dt: number): void {
    const expired = top.buffs.tick(now);
    for (const key of expired) {
      this.emit({
        event: "buff_expired",
        username: top.username,
        buff: key,
        message: `Buff ${key} đã hết hạn`,
      });
    }
    const mods = top.buffs.modifiers();
    if (mods.regen_per_sec > 0 && top.alive) {
      top.hp = Math.min(top.maxHp, top.hp + mods.regen_per_sec * dt);
    }
    if (mods.shield_hp > 0) top.shield = Math.max(top.shield, mods.shield_hp);
    else if (top.shield > 0) top.shield = Math.max(0, top.shield - dt * 4);
  }

  private tickIdleBuffs(now: number): void {
    for (const top of this.tops.values()) top.buffs.tick(now);
  }

  private applyKnockback(attackerId: string, defenderId: string): void {
    const attacker = this.tops.get(attackerId);
    const defender = this.tops.get(defenderId);
    if (!attacker || !defender || !defender.spawned) return;
    const mods = attacker.buffs.modifiers();
    const dx = defender.p[0] - attacker.p[0];
    const dz = defender.p[2] - attacker.p[2];
    const dist = Math.hypot(dx, dz) || 1;
    const scale = Number(this.cfg.arena.knockback_scale ?? 2.4);
    const impulse = attacker.attack * mods.knockback_mult * scale * 0.12;
    try {
      this.physics.applyImpulse(defender.id, [(dx / dist) * impulse, 0, (dz / dist) * impulse]);
    } catch {
      /* impulse thất bại không làm dừng trận */
    }
  }

  private emitHit(hit: { attacker: string; defender: string; damage: number; crit: boolean; blocked: boolean }, _a: TopInstance, _b: TopInstance): void {
    const attacker = this.tops.get(hit.attacker);
    const defender = this.tops.get(hit.defender);
    if (!attacker || !defender) return;
    this.emit({
      event: "hit",
      attacker: attacker.id,
      defender: defender.id,
      attacker_name: attacker.displayName,
      defender_name: defender.displayName,
      damage: hit.damage,
      crit: hit.crit,
      blocked: hit.blocked,
      at: defender.p,
      color: String(attacker.design.glow ?? "#ffffff"),
      hp: Math.round(defender.hp * 10) / 10,
    });
  }

  private eliminate(top: TopInstance, now: number, reason: string): void {
    if (top.eliminatedAt !== null) return;
    top.eliminate(now, reason);
    top.champion = false;
    const killer = top.lastHitBy ? this.tops.get(top.lastHitBy) : undefined;
    if (killer && killer.id !== top.id && killer.eliminatedAt === null) killer.knockouts += 1;
    if (top.spawned) {
      try {
        this.physics.removeTop(top.id);
      } catch {
        /* ignore */
      }
      top.spawned = false;
    }
    const labels: Record<string, string> = {
      out_of_arena: "bị hất văng khỏi đấu trường",
      toppled: "bị mất cân bằng",
      spin_out: "hết năng lượng quay",
      hp_zero: "bị hạ gục",
      timeout: "hết thời gian",
    };
    this.emit({
      event: "knockout",
      id: top.id,
      username: top.username,
      name: top.displayName,
      killer: killer ? killer.displayName : null,
      killer_username: killer ? killer.username : null,
      reason,
      message: `${top.displayName} ${labels[reason] ?? reason}`,
      at: top.p,
      color: String(top.design.glow ?? "#ffffff"),
    });
  }

  // ------------------------------------------------------------ phases
  private startCountdown(now: number): void {
    this.round.setPhase(Phase.COUNTDOWN, now);
    this.emit({
      event: "phase",
      phase: "countdown",
      message: "Chuẩn bị chiến đấu!",
      seconds: Math.trunc(Number(this.cfg.rounds.countdown_seconds ?? 5)),
    });
  }

  private startBattle(now: number): void {
    for (const top of this.tops.values()) {
      if (top.alive && !top.spawned) this.spawnTop(top);
      top.highTiltTime = 0;
      top.lowSpinTime = 0;
      if (top.spawned) {
        try {
          this.physics.boostSpin(top.id, BATTLE_SPIN_BASE * top.spinPower);
        } catch {
          /* ignore */
        }
      }
    }
    this.round.setPhase(Phase.BATTLE, now);
    this.emit({ event: "phase", phase: "battle", message: "LET IT RIP!" });
  }

  private enterFinal(now: number, survivors: TopInstance[]): void {
    this.round.setPhase(Phase.FINAL_BATTLE, now);
    const names = survivors.map((t) => t.displayName).join(", ");
    this.emit({ event: "phase", phase: "final_battle", message: `TRẬN CHIẾN CUỐI: ${names}` });
  }

  private resolveTimeout(now: number, survivors: TopInstance[]): void {
    if (survivors.length === 0) {
      this.endRound(now, null);
      return;
    }
    const ranked = [...survivors].sort((a, b) => b.score() - a.score());
    if (this.round.phase === Phase.FINAL_BATTLE || ranked.length <= 2) {
      this.endRound(now, ranked[0]!);
      return;
    }
    const keep = ranked.slice(0, 2);
    for (const top of ranked.slice(2)) this.eliminate(top, now, "timeout");
    this.enterFinal(now, keep);
  }

  private endRound(now: number, winner: TopInstance | null): void {
    for (const top of this.tops.values()) top.champion = false;
    let message: string;
    if (winner !== null) {
      winner.champion = true;
      this.round.winner = winner.toPublic(now);
      this.sessionWins.set(winner.username, (this.sessionWins.get(winner.username) ?? 0) + 1);
      message = `🏆 ${winner.displayName} vô địch với ${winner.typeName}!`;
    } else {
      this.round.winner = null;
      message = "Không có nhà vô địch.";
    }
    this.round.setPhase(Phase.VICTORY, now);
    this.roundEnd = now;
    this.emit({
      event: "victory",
      message,
      winner: this.round.winner,
      leaderboard: buildLeaderboard(this.tops.values(), now),
    });
    try {
      this.store.logEvent({
        event_type: "match_result",
        username: winner ? winner.username : "",
        round: this.round.roundNo,
        payload: { winner: this.round.winner },
      });
    } catch {
      /* log lỗi không ảnh hưởng trận */
    }
  }

  private nextRoundTops(): TopInstance[] {
    if (this.roundEnd === null) return [];
    const keep = [...this.tops.values()].filter((t) => t.alive && t.joinedAt > this.roundEnd!);
    const winnerId = this.round.winner?.id;
    const winnerTop = winnerId ? this.tops.get(winnerId) : undefined;
    if (winnerTop && winnerTop.alive && !keep.includes(winnerTop)) keep.push(winnerTop);
    return keep;
  }

  private readyForNextRound(): boolean {
    return this.nextRoundTops().length >= Number(this.cfg.rounds.min_tops_to_start ?? 2);
  }

  private resetRound(now: number): void {
    const keep = this.nextRoundTops();
    try {
      this.physics.reset();
    } catch (error) {
      console.error("[spin] Physics reset failed", error);
    }
    this.tops = new Map(keep.map((t) => [t.id, t]));
    for (const top of keep) {
      const wasChampion = top.champion;
      top.spawned = false;
      top.joinedAt = now;
      top.damage = 0;
      top.knockouts = 0;
      top.highTiltTime = 0;
      top.lowSpinTime = 0;
      top.lastHitBy = null;
      top.champion = wasChampion;
      if (wasChampion) {
        top.hp = top.maxHp;
        top.shield = 0;
        top.buffs.active.clear();
      }
      this.spawnTop(top);
    }
    this.likes.clear();
    this.combos.clear();
    this.lastPairHit.clear();
    this.round.roundNo += 1;
    this.round.winner = null;
    this.roundEnd = null;
    this.round.setPhase(Phase.WAITING, now);
    this.emit({
      event: "phase",
      phase: "waiting",
      message: `Round ${this.round.roundNo} -- mời tham gia!`,
    });
  }

  // ------------------------------------------------------------ spawning
  private spawnTop(top: TopInstance): void {
    const radius = Number(this.cfg.arena.radius ?? 6);
    const depth = Number(this.cfg.arena.bowl_depth ?? 0.85);
    const spawnR = radius * (0.18 + this.rng() * 0.32);
    const angle = this.rng() * Math.PI * 2;
    const x = Math.cos(angle) * spawnR;
    const z = Math.sin(angle) * spawnR;
    const y = -depth * (spawnR / radius) ** 2 + top.height() / 2 + 0.12;
    top.p = [x, y, z];
    top.q = [0, 0, 0, 1];
    const spin = BATTLE_SPIN_BASE * top.spinPower * (0.9 + this.rng() * 0.2);
    try {
      this.physics.addTop({
        id: top.id,
        position: [x, y, z],
        radius: top.radius(),
        height: top.height(),
        mass: top.weight,
        spin,
        seek_force: 12 + top.speed * 8,
        friction: Number(this.cfg.arena.top_friction ?? 0.55),
        restitution: Number(this.cfg.arena.top_restitution ?? 0.45),
      });
      top.spawned = true;
    } catch (error) {
      console.error("[spin] Could not spawn top in physics world", error);
    }
  }

  // ------------------------------------------------------------ tops
  private createTop(username: string, displayName: string | null, typeKey: string | null, now: number, pool?: string | null): TopInstance | null {
    const uname = username.trim().toLowerCase();
    const maxTops = Number(this.cfg.rounds.max_tops ?? 0) || 0;
    if (maxTops > 0 && [...this.tops.values()].filter((t) => t.alive).length >= maxTops) return null;
    let available = Object.keys(this.cfg.tops);
    if (pool === "standard") {
      const filtered = available.filter((k) => !["legendary", "special"].includes(String(this.cfg.tops[k]?.family)));
      available = filtered.length ? filtered : available;
    } else if (pool === "premium") {
      const filtered = available.filter((k) => ["legendary", "special"].includes(String(this.cfg.tops[k]?.family)));
      available = filtered.length ? filtered : available;
    }
    if (!available.length) return null;
    let key = typeKey;
    if (!key || !this.cfg.tops[key]) key = available[Math.floor(this.rng() * available.length)]!;
    const tcfg = this.cfg.top(key) ?? ({} as never);
    const top = new TopInstance({
      id: `t${this.nextId}`,
      username: uname,
      displayName: (displayName || username).trim() || uname,
      typeKey: key,
      typeName: String((tcfg as { name?: string }).name ?? key),
      family: String((tcfg as { family?: string }).family ?? "balance"),
      design: { ...(((tcfg as { design?: Record<string, unknown> }).design) ?? {}) },
      statsCfg: { ...(tcfg.stats ?? {}) },
      buffsDefs: this.cfg.buffs,
      joinedAt: now,
    });
    this.nextId += 1;
    this.tops.set(top.id, top);
    this.placeLobbyTop(top);
    return top;
  }

  private placeLobbyTop(top: TopInstance): void {
    const radius = Number(this.cfg.arena.radius ?? 6);
    const depth = Number(this.cfg.arena.bowl_depth ?? 0.85);
    const ring = radius * (0.25 + this.rng() * 0.25);
    const angle = this.rng() * Math.PI * 2;
    top.p = [Math.cos(angle) * ring, -depth * (ring / radius) ** 2 + top.height() / 2 + 0.06, Math.sin(angle) * ring];
    top.q = [0, 0, 0, 1];
  }

  private findAlive(username: string): TopInstance | null {
    const uname = username.trim().toLowerCase();
    for (const top of this.tops.values()) if (top.username === uname && top.alive) return top;
    return null;
  }

  private ensureTop(username: string, displayName: string | null, typeKey: string | null, now: number, pool?: string | null): TopInstance | null {
    const existing = this.findAlive(username);
    if (existing) return existing;
    const top = this.createTop(username, displayName, typeKey, now, pool);
    if (top) {
      if (this.round.phase === Phase.WAITING || this.round.phase === Phase.COUNTDOWN) {
        this.spawnTop(top);
      } else if (this.round.inBattle() && this.cfg.rounds.allow_join_mid_battle !== false) {
        this.spawnTop(top);
      }
    }
    return top;
  }

  private upgradeTop(top: TopInstance, levels = 1): number {
    const gained = top.upgrade(levels);
    this.emit({
      event: "upgrade",
      username: top.username,
      name: top.displayName,
      level: top.level,
      hp_gain: Math.round(gained * 10) / 10,
      message: `${top.displayName} nâng cấp ${top.typeName} lên Lv.${top.level}`,
    });
    return gained;
  }

  private applyBuff(top: TopInstance, key: string, now: number, source = "gift"): boolean {
    const buff = top.buffs.apply(key, now, source);
    if (!buff) return false;
    this.emit({
      event: "buff",
      username: top.username,
      name: top.displayName,
      buff: buff.key,
      buff_name: buff.name,
      color: buff.color,
      stacks: buff.stacks,
      time_left: Math.round(buff.timeLeft(now) * 10) / 10,
      message: `${top.displayName} nhận ${buff.name} x${buff.stacks}`,
    });
    return true;
  }

  private pickBuff(payload: Record<string, unknown>): string | null {
    if (payload.buff) return String(payload.buff);
    let pool = (payload.buff_pool as string[] | undefined) ?? Object.keys(this.cfg.buffs);
    pool = pool.filter((b) => b in this.cfg.buffs);
    return pool.length ? pool[Math.floor(this.rng() * pool.length)]! : null;
  }

  // ------------------------------------------------------------ gifts / commands
  public handleGift(username: string, giftName: string, quantity = 1, coins?: number | null, displayName?: string | null): Record<string, unknown> {
    const now = nowSec();
    const mapping = this.cfg.findGift(giftName);
    if (!mapping) {
      this.emit({
        event: "gift_unmapped",
        username,
        gift: giftName,
        message: `Quà ${giftName} chưa được cấu hình`,
      });
      return { ok: false, message: `Quà '${giftName}' chưa được cấu hình trong Gift Mapping.` };
    }

    const giftKey = String(mapping.gift_key || normalizeKey(giftName));
    const comboKey = `${username.trim().toLowerCase()}|${giftKey}`;
    const window = Number(this.cfg.tiktok.combo_window_seconds ?? 3.5);
    let combo = this.combos.get(comboKey);
    if (combo && now - combo.at <= window) combo.count += Math.max(1, quantity);
    else combo = { count: Math.max(1, quantity), at: now };
    combo.at = now;
    this.combos.set(comboKey, combo);
    const comboCount = combo.count;

    let action = String(mapping.action ?? "summon_top");
    const payload = { ...(mapping.payload ?? {}) };
    const threshold = Number(this.cfg.tiktok.combo_upgrade_threshold ?? 5);
    let comboUpgraded = false;
    if (action === "summon_top" && comboCount >= threshold && threshold > 1) {
      action = "upgrade_top";
      comboUpgraded = true;
    }

    let resultMessage = "";
    let appliedBuff: string | null = null;
    const top = this.ensureTop(username, displayName ?? null, (payload.type as string) ?? null, now, (payload.pool as string) ?? null);
    if (top === null) {
      resultMessage = "Đấu trường đã đầy -- không thể triệu hồi thêm.";
      this.emit({ event: "arena_full", username, message: resultMessage });
    } else if (action === "summon_top") {
      resultMessage = `${top.displayName} triệu hồi ${top.typeName}!`;
    } else if (action === "activate_buff") {
      const buffKey = this.pickBuff(payload);
      if (buffKey && this.applyBuff(top, buffKey, now)) {
        appliedBuff = buffKey;
        resultMessage = `${top.displayName} nhận buff ${buffKey}!`;
      } else {
        resultMessage = `${top.displayName} không nhận được buff.`;
      }
    } else if (action === "upgrade_top") {
      this.upgradeTop(top, Number(payload.levels ?? 1));
      resultMessage = `${top.displayName} nâng cấp lên Lv.${top.level}!`;
    } else if (action === "join_slot") {
      resultMessage = `${top.displayName} tham gia đấu trường!`;
    } else if (action === "heal_top") {
      const heal = top.maxHp * 0.25;
      top.hp = Math.min(top.maxHp, top.hp + heal);
      resultMessage = `${top.displayName} hồi ${Math.round(heal)} HP!`;
    } else {
      resultMessage = `Hành động ${action} chưa hỗ trợ.`;
      this.emit({ event: "gift_error", message: resultMessage });
    }

    if (top !== null && appliedBuff === null && this.cfg.tiktok.gift_auto_buff !== false) {
      const tier = String(mapping.tier ?? "small");
      const pools = (this.cfg.tiktok.gift_auto_buff_by_tier ?? {}) as Record<string, string[]>;
      let pool = (pools[tier] ?? []).filter((key) => key in this.cfg.buffs);
      if (!pool.length) pool = Object.keys(this.cfg.buffs);
      if (pool.length) {
        const autoKey = pool[Math.floor(this.rng() * pool.length)]!;
        if (this.applyBuff(top, autoKey, now, "gift")) {
          appliedBuff = autoKey;
          const buffName = this.cfg.buff(autoKey)?.name ?? autoKey;
          resultMessage = `${resultMessage} + ${buffName}!`;
        }
      }
    }

    this.emit({
      event: "gift",
      username: top ? top.username : username,
      name: top ? top.displayName : username,
      gift: mapping.gift_name ?? giftName,
      gift_key: giftKey,
      quantity,
      coins: coins ?? mapping.coins ?? 0,
      tier: mapping.tier ?? "small",
      action,
      combo: comboCount,
      combo_upgraded: comboUpgraded,
      message: resultMessage,
      buff: appliedBuff,
      color: top ? String(top.design.glow ?? "#ffd166") : "#ffd166",
    });
    if (comboCount >= threshold) {
      this.emit({
        event: "combo",
        username,
        gift: giftName,
        count: comboCount,
        message: `COMBO x${comboCount} ${giftName}!`,
      });
    }
    return { ok: top !== null, message: resultMessage, action, combo: comboCount };
  }

  public handleJoin(username: string, displayName?: string | null): Record<string, unknown> {
    const now = nowSec();
    const existing = this.findAlive(username);
    const top = this.ensureTop(username, displayName ?? null, null, now);
    if (!top) return { ok: false, message: "Đấu trường đã đầy." };
    if (existing) return { ok: true, message: `${top.displayName} đã ở trong đấu trường.` };
    this.emit({
      event: "join",
      username: top.username,
      name: top.displayName,
      message: `${top.displayName} tham gia đấu trường!`,
    });
    return { ok: true, message: `${top.displayName} đã tham gia.` };
  }

  public handleCommand(username: string, command: string, displayName?: string | null): Record<string, unknown> {
    const now = nowSec();
    const cmd = (command ?? "").trim().toLowerCase();
    if (!cmd.startsWith("!")) return { ok: false, message: "Không phải lệnh." };
    const name = cmd.split(/\s+/)[0];
    if (name === "!join" || name === "!play" || name === "!spin") return this.handleJoin(username, displayName);
    if (name === "!top" || name === "!rank") {
      const board = buildLeaderboard(this.tops.values(), now).slice(0, 3);
      const text = board.map((e) => `#${e.rank} ${e.name} (${e.damage} dmg)`).join(" | ") || "Chưa có ai.";
      this.emit({ event: "announcement", message: `TOP: ${text}` });
      return { ok: true, message: text };
    }
    if (name === "!help") {
      const message = "Lệnh: !join (tham gia), !top (bxh), !help";
      this.emit({ event: "announcement", message });
      return { ok: true, message };
    }
    return { ok: false, message: `Lệnh chưa hỗ trợ: ${name}` };
  }

  public handleSocial(eventType: string, username: string, count = 1, displayName?: string | null): Record<string, unknown> {
    const now = nowSec();
    const cfg = this.cfg.tiktok;
    if (eventType === "like") {
      const threshold = Math.max(1, Number(cfg.like_gift_threshold ?? 150));
      this.likes.set(username, (this.likes.get(username) ?? 0) + Math.max(1, count));
      const likes = this.likes.get(username)!;
      if (likes >= threshold) {
        this.likes.set(username, likes - threshold);
        const top = this.ensureTop(username, displayName ?? null, null, now);
        if (top) {
          this.upgradeTop(top, 1);
          return { ok: true, message: `${top.displayName} đạt Like -- nâng cấp!` };
        }
      }
      return { ok: true, message: "like counted" };
    }
    if (eventType === "follow") {
      if (cfg.follow_grants_slot !== false) {
        const top = this.ensureTop(username, displayName ?? null, null, now);
        if (top) {
          this.emit({
            event: "follow",
            username: top.username,
            name: top.displayName,
            message: `${top.displayName} theo dõi -- nhận lượt chơi!`,
          });
          return { ok: true, message: "follow grant" };
        }
      }
      return { ok: true, message: "follow ignored" };
    }
    if (eventType === "share") {
      if (cfg.share_grants_buff) {
        const top = this.findAlive(username) ?? this.ensureTop(username, displayName ?? null, null, now);
        if (top) {
          const buffKey = this.pickBuff({});
          if (buffKey) {
            this.applyBuff(top, buffKey, now, "share");
            return { ok: true, message: "share buff" };
          }
        }
      }
      return { ok: true, message: "share ignored" };
    }
    return { ok: false, message: `social event ${eventType} not handled` };
  }

  // ------------------------------------------------------------ admin controls
  public pause(): void {
    if (!this.paused) {
      this.paused = true;
      this.pausedAt = nowSec();
    }
  }

  public resume(): void {
    if (this.paused && this.pausedAt !== null) {
      const now = nowSec();
      const delta = now - this.pausedAt;
      this.round.phaseStarted += delta;
      for (const top of this.tops.values()) {
        top.joinedAt += delta;
        for (const buff of top.buffs.active.values()) buff.expiresAt += delta;
      }
      this.paused = false;
      this.pausedAt = null;
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public forceStart(): Record<string, unknown> {
    const now = nowSec();
    if (this.round.phase === Phase.WAITING) {
      if (![...this.tops.values()].some((t) => t.alive)) return { ok: false, message: "Chưa có con quay nào." };
      if (Number(this.cfg.rounds.countdown_seconds ?? 0) <= 0) this.startBattle(now);
      else this.startCountdown(now);
      return { ok: true, message: "Bắt đầu trận đấu." };
    }
    return { ok: false, message: "Chỉ có thể bắt đầu khi đang chờ." };
  }

  public resetNow(): Record<string, unknown> {
    this.resetRound(nowSec());
    return { ok: true, message: "Đã làm mới đấu trường." };
  }

  public spawnTestTop(name: string, typeKey?: string | null): Record<string, unknown> {
    const now = nowSec();
    const base = (name || "tester").trim() || "tester";
    let username = base;
    let counter = 2;
    while (this.findAlive(username) !== null) {
      username = `${base}#${counter}`;
      counter += 1;
    }
    const top = this.ensureTop(username, username, typeKey ?? null, now);
    if (!top) return { ok: false, message: "Đấu trường đã đầy." };
    this.emit({
      event: "join",
      username: top.username,
      name: top.displayName,
      message: `[TEST] ${top.displayName} tham gia!`,
      test: true,
    });
    return { ok: true, message: `Đã thêm ${top.displayName} (${top.typeName}).`, id: top.id };
  }

  public testBuff(username: string, buffKey: string): Record<string, unknown> {
    let top = this.findAlive(username);
    if (!top) top = this.ensureTop(username, username, null, nowSec());
    if (!top) return { ok: false, message: "Không có con quay." };
    const ok = this.applyBuff(top, buffKey, nowSec(), "admin");
    return { ok, message: ok ? `Buff ${buffKey} -> ${top.displayName}` : "Buff không tồn tại." };
  }

  // ------------------------------------------------------------ snapshots
  public snapshot(now = nowSec()): SpinStateSnapshot {
    const displayNow = this.roundEnd ?? now;
    return {
      type: "state",
      server_time: Date.now() / 1000,
      phase: this.round.phase,
      round: this.round.toPublic(displayNow),
      tops: [...this.tops.values()].map((t) => t.toPublic(displayNow)),
      leaderboard: buildLeaderboard(this.tops.values(), displayNow),
      paused: this.paused,
    };
  }

  private broadcastState(now: number): void {
    this.broadcast(this.snapshot(now) as unknown as Record<string, unknown>);
  }

  private emit(event: Record<string, unknown>): void {
    this.broadcast({ type: "event", ...event });
  }
}

export { Phase };

// Giữ tham chiếu tới các hằng mặc định để engine và admin luôn cùng một nguồn.
export const SPIN_DEFAULTS = {
  arena: DEFAULT_SPIN_ARENA,
  rounds: DEFAULT_SPIN_ROUNDS,
  tiktok: DEFAULT_SPIN_TIKTOK,
};

export type { SpinGiftMapping, SpinBuffDef };
