import { DEFAULT_CHARACTER_CLASSES } from "@vlg/shared";
import { BattleCharacterClass, CharacterClassConfig } from "@vlg/shared";

export class CharacterStatsRegistry {
  private configs = new Map<BattleCharacterClass, CharacterClassConfig>();

  constructor() {
    this.resetDefaults();
  }

  public resetDefaults(): void {
    this.configs.clear();
    for (const [key, cfg] of Object.entries(DEFAULT_CHARACTER_CLASSES) as Array<
      [BattleCharacterClass, CharacterClassConfig]
    >) {
      this.configs.set(key, { ...cfg, skills: [...cfg.skills] });
    }
  }

  public getAll(): CharacterClassConfig[] {
    return Array.from(this.configs.values()).map((c) => ({ ...c, skills: [...c.skills] }));
  }

  public getEnabledClasses(): CharacterClassConfig[] {
    return this.getAll().filter((c) => c.enabled);
  }

  public get(classId: BattleCharacterClass): CharacterClassConfig {
    return this.configs.get(classId) ?? DEFAULT_CHARACTER_CLASSES.royal;
  }

  public update(classId: BattleCharacterClass, patch: Partial<CharacterClassConfig>): CharacterClassConfig {
    const current = this.get(classId);
    const updated: CharacterClassConfig = {
      ...current,
      ...patch,
      id: classId,
      hp: Math.max(40, Math.min(1000, patch.hp ?? current.hp)),
      attack: Math.max(5, Math.min(200, patch.attack ?? current.attack)),
      defense: Math.max(0, Math.min(100, patch.defense ?? current.defense)),
      speed: Math.max(40, Math.min(260, patch.speed ?? current.speed)),
      attackRange: Math.max(30, Math.min(350, patch.attackRange ?? current.attackRange)),
      attackSpeed: Math.max(0.3, Math.min(4, patch.attackSpeed ?? current.attackSpeed)),
      critChance: Math.max(0, Math.min(0.8, patch.critChance ?? current.critChance)),
      critDamage: Math.max(1.1, Math.min(3.5, patch.critDamage ?? current.critDamage)),
      skills: patch.skills ? [...patch.skills] : [...current.skills],
    };
    this.configs.set(classId, updated);
    return updated;
  }

  /**
   * Computes a normalized power index to verify class balance.
   */
  public getBalanceReport(): Array<{ id: BattleCharacterClass; name: string; powerIndex: number }> {
    return this.getAll().map((c) => {
      const effectiveHp = c.hp * (1 + c.defense / 50);
      const dps = c.attack * c.attackSpeed * (1 + c.critChance * (c.critDamage - 1));
      const rangeFactor = 1 + (c.attackRange - 45) / 500;
      const speedFactor = c.speed / 100;
      const powerIndex = Math.round((effectiveHp * 0.4 + dps * 4.5 * rangeFactor) * (0.85 + speedFactor * 0.15));
      return { id: c.id, name: c.name, powerIndex };
    });
  }
}
