export class BaseService {
  public hp: number;
  public maxHp: number;
  public defense = 2;
  public energy = 0;
  public survivalTimeMs = 0;

  constructor(maxHp = 2000) {
    this.maxHp = maxHp;
    this.hp = maxHp;
  }

  public reset(maxHp = this.maxHp): void {
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.energy = 0;
    this.survivalTimeMs = 0;
  }

  public addEnergy(amount: number): void {
    this.energy = Math.min(100, Math.max(0, this.energy + amount));
  }

  public heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  public takeDamage(rawDamage: number): boolean {
    const mitigated = Math.max(1, rawDamage - this.defense * 0.25);
    this.hp = Math.max(0, this.hp - mitigated);
    return this.hp <= 0;
  }

  public tick(dtMs: number): void {
    this.survivalTimeMs += dtMs;
  }
}
