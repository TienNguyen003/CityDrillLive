import { VisualEffectEvent } from "@vlg/shared";

export function mapEffectTypeToSheet(type: VisualEffectEvent['type']): string {
  switch (type) {
    case 'explosion':
    case 'air_support':
      return 'fx_explosion';
    case 'fireball':
      return 'fx_fireball';
    case 'thunder':
      return 'fx_thunder';
    case 'shield':
      return 'fx_shield';
    case 'heal':
    case 'supply_drop':
      return 'fx_heal';
    case 'meteor':
    case 'boss_spawn':
      return 'fx_meteor';
    case 'rage':
      return 'fx_rage';
    case 'level_up':
      return 'fx_levelup';
    default:
      return 'fx_explosion';
  }
}
