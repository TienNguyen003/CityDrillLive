import type { TopInstance } from "./tops.js";

// Lực va chạm (Newton) -> đơn vị sát thương. Cả hai con quay đều có thể gây
// sát thương cho nhau; kết quả phụ thuộc tấn công, phòng thủ, khối lượng và buff.
export const DAMAGE_SCALE = 0.022;
export const CRIT_MULTIPLIER = 1.8;

export interface SpinHit {
  attacker: string;
  defender: string;
  damage: number;
  crit: boolean;
  blocked: boolean;
}

export const resolveContact = (
  a: TopInstance,
  b: TopInstance,
  force: number,
  rng: () => number,
): SpinHit[] => {
  const events: SpinHit[] = [];
  for (const [attacker, defender] of [
    [a, b],
    [b, a],
  ] as const) {
    const modsA = attacker.buffs.modifiers();
    const modsB = defender.buffs.modifiers();
    const base = Math.max(0, force) * DAMAGE_SCALE;
    if (base < 0.4) continue;
    const attack = attacker.attack * modsA.attack_mult;
    const defense = Math.max(1, defender.defense * modsB.defense_mult);
    let damage = base * (attack / 10) * (10 / (10 + defense * 0.8));
    const crit = rng() < Math.min(0.9, attacker.critRate + modsA.crit_bonus);
    if (crit) damage *= CRIT_MULTIPLIER;
    let blocked = false;
    if (modsB.invincible) {
      damage = 0;
      blocked = true;
    }
    if (damage > 0 && defender.shield > 0) {
      const absorbed = Math.min(defender.shield, damage);
      defender.shield -= absorbed;
      damage -= absorbed;
    }
    defender.hp = Math.max(0, defender.hp - damage);
    attacker.damage += damage;
    if (damage > 0 && modsA.life_steal > 0) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + damage * modsA.life_steal);
    }
    defender.lastHitBy = attacker.id;
    events.push({
      attacker: attacker.id,
      defender: defender.id,
      damage: Math.round(damage * 100) / 100,
      crit,
      blocked,
    });
  }
  return events;
};
