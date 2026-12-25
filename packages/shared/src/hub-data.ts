import type {
  BattleCharacterClass,
  BattleMatchConfig,
  BattleSkillId,
  BattleTeamId,
  CharacterClassConfig,
  EffectsConfig,
  GiftConfigRule,
  SkillConfig,
  UIVisibilityConfig,
} from "./hub.js";

// ---------------------------------------------------------------------------
// Hằng số thế giới game
// ---------------------------------------------------------------------------

export const GAME_WORLD_WIDTH = 1080;
export const GAME_WORLD_HEIGHT = 1320; // Vùng chơi trung tâm trong khung 1080x1920 (9:16)
export const BATTLE_WORLD_WIDTH = 2400;
export const BATTLE_WORLD_HEIGHT = 2400;
export const MAX_PLAYERS = 100;
export const MAX_ZOMBIES = 120;
export const MAX_CONCURRENT_EFFECTS = 40;

export const DEFAULT_EFFECTS_CONFIG: EffectsConfig = {
  explosions: true,
  skills: true,
  sound: true,
  giftNotifications: true,
  bossEffects: true,
  victoryEffects: true,
  leaderboardEffects: true,
};

export const DEFAULT_UI_VISIBILITY: UIVisibilityConfig = {
  showHeader: true,
  showLeaderboard: true,
  showNotifications: true,
  showStatusBar: true,
};

export const DEFAULT_GIFT_RULES: GiftConfigRule[] = [
  { id: "rule-join", eventType: "join", matchKey: "*", action: "spawn_player", power: 1, label: "Join -> Spawn Character", enabled: true },
  { id: "rule-follow", eventType: "follow", matchKey: "*", action: "add_exp", power: 50, label: "Follow -> +50 EXP / Base Energy", enabled: true },
  { id: "rule-like", eventType: "like", matchKey: "*", action: "add_energy", power: 10, label: "Like -> +10 Energy", enabled: true },
  { id: "rule-comment-help", eventType: "comment", matchKey: "HELP", action: "supply_drop", power: 40, label: "Comment HELP -> Supply Drop", enabled: true },
  { id: "rule-comment-fire", eventType: "comment", matchKey: "FIRE", action: "small_explosion", power: 60, label: "Comment FIRE -> Fire Support", enabled: true },
  { id: "rule-comment-attack", eventType: "comment", matchKey: "ATTACK", action: "fireball", power: 50, label: "Comment ATTACK -> Fireball", enabled: true },
  { id: "rule-comment-heal", eventType: "comment", matchKey: "HEAL", action: "heal_player", power: 45, label: "Comment HEAL -> Heal Player", enabled: true },
  { id: "rule-gift-rose", eventType: "gift", matchKey: "Rose", action: "small_explosion", power: 120, label: "Rose -> Small Explosion / Attack Boost", enabled: true },
  { id: "rule-gift-big", eventType: "gift", matchKey: "Galaxy", action: "air_support", power: 300, label: "Galaxy -> Air Support / Meteor", enabled: true },
  { id: "rule-gift-boss", eventType: "gift", matchKey: "Lion", action: "spawn_boss", power: 500, label: "Lion -> Summon Boss / Thunder", enabled: true },
  { id: "rule-gift-revive", eventType: "gift", matchKey: "TikTok", action: "revive_player", power: 100, label: "TikTok -> Revive Player", enabled: true },
];

export const BATTLE_TEAM_COLORS: Record<BattleTeamId, string> = {
  red: "#ef4444",
  blue: "#3b82f6",
  green: "#10b981",
  gold: "#f59e0b",
};

export const DEFAULT_CHARACTER_CLASSES: Record<BattleCharacterClass, CharacterClassConfig> = {
  wizard: {
    id: "wizard",
    name: "Wizard",
    role: "Mage",
    attackStyle: "magic",
    enabled: true,
    hp: 100,
    attack: 18,
    defense: 5,
    attackSpeed: 1.0,
    speed: 100,
    attackRange: 180,
    critChance: 0.14,
    critDamage: 1.85,
    skills: ["fireball", "thunder", "meteor"],
  },
  royal: {
    id: "royal",
    name: "Royal Legion",
    role: "Knight",
    attackStyle: "melee",
    enabled: true,
    hp: 150,
    attack: 15,
    defense: 15,
    attackSpeed: 1.15,
    speed: 90,
    attackRange: 45,
    critChance: 0.1,
    critDamage: 1.65,
    skills: ["shield", "rage", "sword_strike"],
  },
  elf: {
    id: "elf",
    name: "Elf Grove",
    role: "Archer",
    attackStyle: "ranged",
    enabled: true,
    hp: 110,
    attack: 16,
    defense: 7,
    attackSpeed: 1.35,
    speed: 115,
    attackRange: 200,
    critChance: 0.18,
    critDamage: 1.8,
    skills: ["arrow_shot", "multi_shot", "dodge"],
  },
  dwarf: {
    id: "dwarf",
    name: "Dwarf Clan",
    role: "Warrior",
    attackStyle: "melee",
    enabled: true,
    hp: 170,
    attack: 20,
    defense: 18,
    attackSpeed: 0.9,
    speed: 75,
    attackRange: 45,
    critChance: 0.12,
    critDamage: 1.75,
    skills: ["heavy_strike", "shield", "ground_smash"],
  },
  orc: {
    id: "orc",
    name: "Orc Warband",
    role: "Orc Fighter",
    attackStyle: "melee",
    enabled: true,
    hp: 160,
    attack: 22,
    defense: 12,
    attackSpeed: 1.0,
    speed: 90,
    attackRange: 55,
    critChance: 0.15,
    critDamage: 1.85,
    skills: ["rage", "charge", "heavy_strike"],
  },
  undead: {
    id: "undead",
    name: "Undead Hollow",
    role: "Undead",
    attackStyle: "melee",
    enabled: true,
    hp: 130,
    attack: 17,
    defense: 12,
    attackSpeed: 1.1,
    speed: 95,
    attackRange: 55,
    critChance: 0.12,
    critDamage: 1.7,
    skills: ["life_drain", "poison", "dark_shield"],
  },
  goblin: {
    id: "goblin",
    name: "Goblin Gang",
    role: "Assassin",
    attackStyle: "melee",
    enabled: true,
    hp: 90,
    attack: 14,
    defense: 5,
    attackSpeed: 1.55,
    speed: 135,
    attackRange: 45,
    critChance: 0.25,
    critDamage: 2.0,
    skills: ["dash", "critical_strike", "poison_bomb"],
  },
};

export const DEFAULT_BATTLE_SKILLS: Record<BattleSkillId, SkillConfig> = {
  fireball: { id: "fireball", name: "Fireball", enabled: true, damage: 42, cooldownMs: 4200, range: 240, radius: 56, durationMs: 2500, energyCost: 20, effectType: "fireball", description: "Launches an explosive fireball projectile that burns on impact." },
  thunder: { id: "thunder", name: "Thunder", enabled: true, damage: 58, cooldownMs: 6500, range: 210, radius: 85, durationMs: 800, energyCost: 30, effectType: "thunder", description: "Summons a lightning strike dealing area damage." },
  shield: { id: "shield", name: "Shield", enabled: true, damage: 0, cooldownMs: 7000, range: 0, radius: 40, durationMs: 4500, energyCost: 25, effectType: "shield", description: "Grants an absorption shield that blocks incoming damage." },
  heal: { id: "heal", name: "Heal", enabled: true, damage: 45, cooldownMs: 6500, range: 0, radius: 40, durationMs: 600, energyCost: 25, effectType: "heal", description: "Restores HP up to Max HP." },
  meteor: { id: "meteor", name: "Meteor", enabled: true, damage: 95, cooldownMs: 11000, range: 260, radius: 120, durationMs: 1200, energyCost: 45, effectType: "meteor", description: "Calls down a massive meteor with warning telegraph and AoE blast." },
  rage: { id: "rage", name: "Rage", enabled: true, damage: 0, cooldownMs: 8000, range: 0, radius: 40, durationMs: 5000, energyCost: 30, effectType: "rage", description: "Boosts attack power and attack speed." },
  sword_strike: { id: "sword_strike", name: "Sword Strike", enabled: true, damage: 36, cooldownMs: 3200, range: 65, radius: 50, durationMs: 350, energyCost: 15, effectType: "explosion", description: "Heavy melee cleave hitting nearby foes." },
  arrow_shot: { id: "arrow_shot", name: "Arrow Shot", enabled: true, damage: 30, cooldownMs: 2600, range: 240, radius: 18, durationMs: 1200, energyCost: 12, effectType: "fireball", description: "Fires a high-velocity piercing arrow." },
  multi_shot: { id: "multi_shot", name: "Multi Shot", enabled: true, damage: 24, cooldownMs: 5000, range: 220, radius: 18, durationMs: 1200, energyCost: 25, effectType: "fireball", description: "Fires 3 arrows in a spread fan." },
  dodge: { id: "dodge", name: "Evasive Dodge", enabled: true, damage: 0, cooldownMs: 4500, range: 90, radius: 30, durationMs: 450, energyCost: 10, effectType: "shield", description: "Quickly sidesteps away from danger." },
  heavy_strike: { id: "heavy_strike", name: "Heavy Strike", enabled: true, damage: 44, cooldownMs: 3800, range: 65, radius: 48, durationMs: 400, energyCost: 18, effectType: "explosion", description: "Crushing blow with knockback." },
  ground_smash: { id: "ground_smash", name: "Ground Smash", enabled: true, damage: 52, cooldownMs: 6500, range: 90, radius: 95, durationMs: 600, energyCost: 30, effectType: "explosion", description: "Slams the ground, damaging and knocking back all nearby enemies." },
  charge: { id: "charge", name: "War Charge", enabled: true, damage: 38, cooldownMs: 5500, range: 140, radius: 45, durationMs: 500, energyCost: 22, effectType: "rage", description: "Lunges toward the target with a brutal slam." },
  life_drain: { id: "life_drain", name: "Life Drain", enabled: true, damage: 32, cooldownMs: 5200, range: 110, radius: 45, durationMs: 500, energyCost: 22, effectType: "heal", description: "Drains enemy HP and heals the caster for 60% of damage dealt." },
  poison: { id: "poison", name: "Grave Poison", enabled: true, damage: 24, cooldownMs: 5500, range: 100, radius: 70, durationMs: 3500, energyCost: 20, effectType: "thunder", description: "Inflicts damage over time to nearby enemies." },
  dark_shield: { id: "dark_shield", name: "Dark Shield", enabled: true, damage: 0, cooldownMs: 7500, range: 0, radius: 42, durationMs: 4500, energyCost: 25, effectType: "shield", description: "Bone barrier that absorbs incoming damage." },
  dash: { id: "dash", name: "Shadow Dash", enabled: true, damage: 20, cooldownMs: 3600, range: 120, radius: 35, durationMs: 300, energyCost: 15, effectType: "rage", description: "High-speed dash into melee range." },
  critical_strike: { id: "critical_strike", name: "Critical Strike", enabled: true, damage: 46, cooldownMs: 4000, range: 55, radius: 35, durationMs: 300, energyCost: 20, effectType: "explosion", description: "Guaranteed critical strike against the target." },
  poison_bomb: { id: "poison_bomb", name: "Poison Bomb", enabled: true, damage: 28, cooldownMs: 5800, range: 170, radius: 75, durationMs: 3500, energyCost: 25, effectType: "explosion", description: "Throws a toxic vial that explodes and applies poison DoT." },
};

export const DEFAULT_BATTLE_MATCH_CONFIG: BattleMatchConfig = {
  subMode: "solo",
  mapId: "fantasy-forest",
  maxPlayers: 100,
  matchDurationSeconds: 0,
  teamCount: 2,
  allowRevive: false,
  allowLateJoin: true,
  maxLevel: 15,
  safeZone: {
    enabled: false,
    stageCount: 5,
    initialDelayMs: 12000,
    shrinkDurationMs: 18000,
    minRadius: 180,
    baseDamagePerTick: 8,
  },
};
