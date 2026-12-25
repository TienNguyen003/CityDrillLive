import type { SpinActiveBuffPublic, SpinBuffDef, SpinBuffModifiers } from "@vlg/shared";

export class ActiveBuff {
  public key: string;
  public name: string;
  public color: string;
  public expiresAt: number;
  public stacks: number;
  public params: Record<string, unknown>;
  public stackRule: string;
  public source: string;

  constructor(params: {
    key: string;
    name: string;
    color: string;
    expiresAt: number;
    stacks?: number;
    params?: Record<string, unknown>;
    stackRule?: string;
    source?: string;
  }) {
    this.key = params.key;
    this.name = params.name;
    this.color = params.color;
    this.expiresAt = params.expiresAt;
    this.stacks = params.stacks ?? 1;
    this.params = params.params ?? {};
    this.stackRule = params.stackRule ?? "refresh";
    this.source = params.source ?? "";
  }

  public timeLeft(now: number): number {
    return Math.max(0, this.expiresAt - now);
  }

  public toPublic(now: number): SpinActiveBuffPublic {
    return {
      key: this.key,
      name: this.name,
      color: this.color,
      stacks: this.stacks,
      time_left: Math.round(this.timeLeft(now) * 100) / 100,
    };
  }
}

export const baseModifiers = (): SpinBuffModifiers => ({
  attack_mult: 1.0,
  speed_mult: 1.0,
  defense_mult: 1.0,
  spin_mult: 1.0,
  shield_hp: 0.0,
  life_steal: 0.0,
  crit_bonus: 0.0,
  knockback_mult: 1.0,
  regen_per_sec: 0.0,
  invincible: false,
});

export class BuffManager {
  public definitions: Record<string, SpinBuffDef>;
  public active = new Map<string, ActiveBuff>();

  constructor(definitions: Record<string, SpinBuffDef>) {
    this.definitions = definitions;
  }

  public setDefinitions(definitions: Record<string, SpinBuffDef>): void {
    this.definitions = definitions;
  }

  public apply(key: string, now: number, source = "gift"): ActiveBuff | null {
    const definition = this.definitions[key];
    if (!definition) return null;
    const duration = Number(definition.duration ?? 10);
    const rule = String(definition.stack_rule ?? "refresh");
    const maxStack = Number(definition.max_stack ?? 1);
    const existing = this.active.get(key);
    if (existing) {
      if (rule === "stack") existing.stacks = Math.min(maxStack, existing.stacks + 1);
      else if (rule === "replace") existing.stacks = 1;
      existing.expiresAt = Math.max(existing.expiresAt, now + duration);
      existing.source = source;
      return existing;
    }
    const buff = new ActiveBuff({
      key,
      name: String(definition.name ?? key),
      color: String(definition.color ?? "#ffcc00"),
      expiresAt: now + duration,
      stacks: 1,
      params: { ...(definition.params ?? {}) },
      stackRule: rule,
      source,
    });
    this.active.set(key, buff);
    return buff;
  }

  public tick(now: number): string[] {
    const expired = [...this.active.entries()].filter(([, buff]) => buff.expiresAt <= now).map(([key]) => key);
    for (const key of expired) this.active.delete(key);
    return expired;
  }

  public modifiers(): SpinBuffModifiers {
    const mods = baseModifiers();
    for (const buff of this.active.values()) {
      const params = buff.params;
      const stacks = Math.max(1, buff.stacks);
      const num = (key: string) => Number(params[key]);
      if ("attack_mult" in params) mods.attack_mult *= num("attack_mult") ** stacks;
      if ("speed_mult" in params) mods.speed_mult *= num("speed_mult") ** stacks;
      if ("defense_mult" in params) mods.defense_mult *= num("defense_mult") ** stacks;
      if ("spin_mult" in params) mods.spin_mult *= num("spin_mult") ** stacks;
      if ("shield_hp" in params) mods.shield_hp = Math.max(mods.shield_hp, num("shield_hp") * stacks);
      if ("life_steal" in params) mods.life_steal = Math.max(mods.life_steal, num("life_steal"));
      if ("crit_bonus" in params) mods.crit_bonus += num("crit_bonus") * stacks;
      if ("knockback_mult" in params) mods.knockback_mult = Math.max(mods.knockback_mult, num("knockback_mult"));
      if ("regen_per_sec" in params) mods.regen_per_sec += num("regen_per_sec") * stacks;
      if (params.invincible) mods.invincible = true;
    }
    return mods;
  }

  public public(now: number): SpinActiveBuffPublic[] {
    return [...this.active.values()].map((buff) => buff.toPublic(now));
  }
}
