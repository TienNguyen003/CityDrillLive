import { SurvivorAppearance, ZombieType } from "@vlg/shared";

export const APPEARANCE_TO_SPRITE_KEY: Record<SurvivorAppearance, string> = {
  wizard: 'survivor_0',
  'royal-legion': 'survivor_1',
  elf: 'survivor_2',
  dwarf: 'survivor_3',
};

export const ZOMBIE_VISUAL_SCALE: Record<ZombieType, number> = {
  normal: 0.65,
  fast: 0.58,
  tank: 0.82,
  elite: 0.86,
  toxic: 0.68,
  giant: 0.92,
  boss: 1.15,
};

export function formatDisplayName(name: string, maxLen = 12): string {
  if (!name) return 'Viewer';
  return name.length > maxLen ? `${name.slice(0, maxLen - 1)}…` : name;
}
