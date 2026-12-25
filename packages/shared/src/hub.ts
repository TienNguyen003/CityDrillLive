// ---------------------------------------------------------------------------
// Game Hub - kiểu dữ liệu dùng chung cho Zombie Survival và Viewer Battle
// (hợp nhất từ dự án NewGameLive vào nền tảng VIETNAM LIVE GAMES)
// ---------------------------------------------------------------------------

export type GameMode = "zombie-survival" | "viewer-battle";

export type GameStatus = "idle" | "running" | "paused" | "ended";

export type BattleSubMode = "solo" | "team" | "last-man-standing" | "boss-battle" | "endless";

export type TikTokEventType = "join" | "follow" | "like" | "comment" | "gift" | "share" | "gift-combo";

export interface TikTokEvent {
  id: string;
  type: TikTokEventType;
  userId: string;
  username: string;
  nickname: string;
  avatarUrl?: string;
  timestamp: number;
  comment?: string;
  likeCount?: number;
  giftId?: string;
  giftName?: string;
  giftCount?: number;
  diamondValue?: number;
  repeatEnd?: boolean;
}

export type HubGiftActionType =
  | "spawn_player"
  | "add_exp"
  | "add_energy"
  | "heal_player"
  | "heal_base"
  | "attack_boost"
  | "small_explosion"
  | "air_support"
  | "spawn_boss"
  | "revive_player"
  | "fireball"
  | "thunder"
  | "shield"
  | "meteor"
  | "rage"
  | "supply_drop";

export interface GiftConfigRule {
  id: string;
  eventType: TikTokEventType;
  matchKey: string;
  action: HubGiftActionType;
  power: number;
  label: string;
  enabled: boolean;
}

export interface EffectsConfig {
  explosions: boolean;
  skills: boolean;
  sound: boolean;
  giftNotifications: boolean;
  bossEffects: boolean;
  victoryEffects: boolean;
  leaderboardEffects: boolean;
}

export interface UIVisibilityConfig {
  showHeader: boolean;
  showLeaderboard: boolean;
  showNotifications: boolean;
  showStatusBar: boolean;
}

export interface PlayerRecord {
  userId: string;
  username: string;
  nickname: string;
  avatarUrl?: string;
  score: number;
  kills: number;
  wins: number;
  gamesPlayed: number;
  isBlocked: boolean;
  lastSeen: number;
}

export type SurvivorAppearance = "wizard" | "royal-legion" | "elf" | "dwarf";

export type AttackStyle = "melee" | "ranged" | "magic";

export interface ZombieGameConfig {
  baseMaxHp: number;
  targetWaves: number;
  waveIntervalMs: number;
  zombieHpMult: number;
  zombieDamageMult: number;
  zombieSpeedMult: number;
  spawnRateMult: number;
  maxLevel: number;
}

export type BattleCharacterClass = "wizard" | "royal" | "elf" | "dwarf" | "orc" | "undead" | "goblin";

export type BattleMapId = "fantasy-forest" | "village-forest" | "dungeon" | "sketch-town";

export type BattleDirection = "down" | "left" | "right" | "up";

export type BattleAIState =
  | "IDLE"
  | "SEARCH_TARGET"
  | "CHASE_TARGET"
  | "ATTACK"
  | "DODGE"
  | "USE_SKILL"
  | "RETREAT"
  | "DEAD"
  | "SPECTATOR";

export type BattleTeamId = "red" | "blue" | "green" | "gold";

export type BattleSkillId =
  | "fireball"
  | "thunder"
  | "shield"
  | "heal"
  | "meteor"
  | "rage"
  | "sword_strike"
  | "arrow_shot"
  | "multi_shot"
  | "dodge"
  | "heavy_strike"
  | "ground_smash"
  | "charge"
  | "life_drain"
  | "poison"
  | "dark_shield"
  | "dash"
  | "critical_strike"
  | "poison_bomb";

export interface CharacterClassConfig {
  id: BattleCharacterClass;
  name: string;
  role: string;
  attackStyle: AttackStyle;
  enabled: boolean;
  hp: number;
  attack: number;
  defense: number;
  attackSpeed: number;
  speed: number;
  attackRange: number;
  critChance: number;
  critDamage: number;
  skills: BattleSkillId[];
}

export interface SkillConfig {
  id: BattleSkillId;
  name: string;
  enabled: boolean;
  damage: number;
  cooldownMs: number;
  range: number;
  radius: number;
  durationMs: number;
  energyCost: number;
  effectType: string;
  description: string;
}

export interface SafeZoneConfig {
  enabled: boolean;
  stageCount: number;
  initialDelayMs: number;
  shrinkDurationMs: number;
  minRadius: number;
  baseDamagePerTick: number;
}

export interface BattleMatchConfig {
  subMode: BattleSubMode;
  mapId: BattleMapId;
  maxPlayers: number;
  matchDurationSeconds: number;
  teamCount: 2 | 3 | 4;
  allowRevive: boolean;
  allowLateJoin: boolean;
  maxLevel: number;
  safeZone: SafeZoneConfig;
}

export interface BattleProjectileState {
  id: string;
  ownerId: string;
  team?: BattleTeamId;
  kind: "fireball" | "arrow" | "poison_bomb" | "magic_bolt" | "bone_shard";
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  expiresAt: number;
}

export interface BattleDamageNumberEvent {
  id: string;
  x: number;
  y: number;
  amount: number;
  kind: "normal" | "crit" | "heal" | "shield" | "zone" | "dot";
  timestamp: number;
}

export interface BattleBossState extends ZombieState {
  name: string;
  phase: 1 | 2 | 3;
  nextSkillAt: number;
  enraged: boolean;
}

export interface TeamRankingEntry {
  team: BattleTeamId;
  aliveCount: number;
  totalCount: number;
  kills: number;
  score: number;
  damageDealt: number;
}

export interface BattleAwardsSummary {
  top1: GamePlayerState | null;
  top2: GamePlayerState | null;
  top3: GamePlayerState | null;
  mvp: GamePlayerState | null;
  mostKills: GamePlayerState | null;
  mostDamage: GamePlayerState | null;
  bestSupport: GamePlayerState | null;
  winningTeam?: BattleTeamId | null;
}

export interface GamePlayerState {
  userId: string;
  username: string;
  nickname: string;
  avatarIndex: number;
  appearance?: SurvivorAppearance;
  characterClass?: BattleCharacterClass;
  attackStyle?: AttackStyle;
  direction?: BattleDirection;
  aiState?: BattleAIState;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  hp: number;
  maxHp: number;
  attack?: number;
  defense?: number;
  attackSpeed?: number;
  attackRange?: number;
  critChance?: number;
  critDamage?: number;
  shieldHp?: number;
  level: number;
  exp: number;
  energy: number;
  power: number;
  speed: number;
  score: number;
  kills: number;
  assists?: number;
  damageDealt?: number;
  healingDone?: number;
  contribution?: number;
  giftContribution?: number;
  survivalTimeSeconds?: number;
  mvpScore?: number;
  isTest?: boolean;
  alive: boolean;
  team?: BattleTeamId;
  shieldUntil?: number;
  rageUntil?: number;
  poisonUntil?: number;
  lastAttackAt?: number;
  eliminatedAt?: number;
}

export type ZombieType = "normal" | "fast" | "tank" | "elite" | "giant" | "toxic" | "boss";

export interface ZombieState {
  id: string;
  type: ZombieType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  lastAttackAt?: number;
}

export interface ToxicZoneState {
  id: string;
  x: number;
  y: number;
  radius: number;
  expiresAt: number;
}

export interface VisualEffectEvent {
  id: string;
  type:
    | "explosion"
    | "air_support"
    | "fireball"
    | "thunder"
    | "meteor"
    | "heal"
    | "shield"
    | "rage"
    | "level_up"
    | "supply_drop"
    | "boss_spawn";
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  radius?: number;
  label?: string;
  username?: string;
  timestamp: number;
}

export interface NotificationBanner {
  id: string;
  text: string;
  username: string;
  type: "info" | "gift" | "boss" | "kill" | "victory";
  timestamp: number;
}

export interface ZombieSurvivalSnapshot {
  mode: "zombie-survival";
  status: GameStatus;
  wave: number;
  targetWaves: number;
  survivalTimeSeconds?: number;
  baseHp: number;
  baseMaxHp: number;
  baseEnergy: number;
  survivorsAlive: number;
  totalPlayers: number;
  players: GamePlayerState[];
  zombies: ZombieState[];
  toxicZones: ToxicZoneState[];
  leaderboard: GamePlayerState[];
  winnerTeam?: boolean;
  mvp?: GamePlayerState | null;
  restartInSeconds?: number;
  config?: ZombieGameConfig;
}

export interface ViewerBattleSnapshot {
  mode: "viewer-battle";
  subMode: BattleSubMode;
  mapId: BattleMapId;
  status: GameStatus;
  countdownSeconds?: number;
  elapsedSeconds: number;
  remainingSeconds?: number;
  safeZone: {
    enabled: boolean;
    x: number;
    y: number;
    radius: number;
    targetRadius: number;
    maxRadius: number;
    stage: number;
    totalStages: number;
    shrinking: boolean;
    warningActive: boolean;
    damagePerTick: number;
  };
  arenaRadius: number;
  maxArenaRadius: number;
  aliveCount: number;
  spectatorCount: number;
  totalPlayers: number;
  players: GamePlayerState[];
  projectiles: BattleProjectileState[];
  boss?: BattleBossState | null;
  leaderboard: GamePlayerState[];
  teamRankings?: TeamRankingEntry[];
  winners: GamePlayerState[];
  awards?: BattleAwardsSummary;
  nextRoundInSeconds?: number;
  config?: BattleMatchConfig;
}

export type GameSnapshot = ZombieSurvivalSnapshot | ViewerBattleSnapshot;

export interface TikTokManagerStats {
  connected: boolean;
  testMode: boolean;
  liveUsername: string;
  totalViewers: number;
  totalFollows: number;
  totalLikes: number;
  totalGifts: number;
  totalEvents: number;
  recentLogs: Array<{
    id: string;
    type: TikTokEventType;
    username: string;
    detail: string;
    timestamp: number;
  }>;
}

export interface HubSystemStatus {
  activeMode: GameMode;
  gameStatus: GameStatus;
  gameSpeed: number;
  fps: number;
  uptimeSeconds: number;
  tiktok: TikTokManagerStats;
  effects: EffectsConfig;
  uiVisibility: UIVisibilityConfig;
}
