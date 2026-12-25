// ---------------------------------------------------------------------------
// Spin Clash - kiểu dữ liệu dùng chung
// (hợp nhất từ dự án SpinClashLive vào nền tảng VIETNAM LIVE GAMES)
// ---------------------------------------------------------------------------

export type SpinPhase = "waiting" | "countdown" | "battle" | "final_battle" | "victory" | "results" | "reset";

export interface SpinTopStats {
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  spin_power: number;
  stamina: number;
  weight: number;
  crit_rate: number;
}

export interface SpinTopDesign {
  shape: string;
  blade_count?: number;
  primary: string;
  secondary: string;
  accent: string;
  glow: string;
  metalness?: number;
  roughness?: number;
  layers?: number;
  scale?: { radius?: number; height?: number };
  [key: string]: unknown;
}

export interface SpinTopType {
  key: string;
  name: string;
  family: string;
  description?: string;
  stats: SpinTopStats;
  design: SpinTopDesign;
  enabled?: boolean;
}

export interface SpinBuffDef {
  key: string;
  name: string;
  duration: number;
  max_stack: number;
  stack_rule: "stack" | "refresh" | "replace" | string;
  params: Record<string, unknown>;
  color: string;
  enabled?: boolean;
}

export interface SpinGiftMapping {
  gift_key: string;
  gift_name: string;
  tier: "small" | "medium" | "large" | "special" | string;
  coins: number;
  action: "summon_top" | "upgrade_top" | "activate_buff" | "join_slot" | "heal_top" | string;
  payload: Record<string, unknown>;
  enabled?: boolean;
}

export interface SpinArenaConfig {
  radius: number;
  bowl_depth: number;
  wall_height: number;
  wall_thickness: number;
  segments: number;
  floor_color: string;
  ring_color: string;
  accent_color: string;
  grid_color: string;
  fog_color: string;
  camera: { pitch_deg: number; distance: number; fov: number; shake: number; zoom_battle?: number };
  gravity: number;
  center_force: number;
  top_restitution: number;
  top_friction: number;
  floor_friction: number;
  spin_decay: number;
  balance_force: number;
  knockback_scale: number;
  [key: string]: unknown;
}

export interface SpinRoundsConfig {
  wait_seconds: number;
  countdown_seconds: number;
  battle_max_seconds: number;
  final_battle_seconds: number;
  results_seconds: number;
  break_seconds: number;
  min_tops_to_start: number;
  max_tops: number;
  final_battle_at_alive: number;
  win_condition: string;
  spawn_grace_seconds: number;
  allow_join_mid_battle: boolean;
  [key: string]: unknown;
}

export interface SpinTikTokConfig {
  mode: string;
  username: string;
  connector_url: string;
  dedupe_ttl_seconds: number;
  rate_limit_per_second: number;
  per_user_cooldown_seconds: number;
  queue_max: number;
  combo_window_seconds: number;
  combo_upgrade_threshold: number;
  follow_grants_slot: boolean;
  like_gift_threshold: number;
  share_grants_buff: boolean;
  auto_reconnect: boolean;
  reconnect_max_backoff_seconds: number;
  gift_auto_buff: boolean;
  gift_auto_buff_by_tier: Record<string, string[]>;
  [key: string]: unknown;
}

export interface SpinSettings {
  rounds: SpinRoundsConfig;
  arena: SpinArenaConfig;
  tiktok: SpinTikTokConfig;
}

export interface SpinConfigDocument {
  tops: SpinTopType[];
  buffs: SpinBuffDef[];
  gifts: SpinGiftMapping[];
  settings: SpinSettings;
}

export interface SpinPublicTop {
  key: string;
  name: string;
  family: string;
  stats: SpinTopStats;
  design: SpinTopDesign;
}

export interface SpinPublicBuff {
  key: string;
  name: string;
  duration: number;
  color: string;
  stack_rule: string;
}

export interface SpinPublicConfig {
  tops: SpinPublicTop[];
  buffs: SpinPublicBuff[];
  arena: SpinArenaConfig;
  rounds: SpinRoundsConfig;
}

export interface SpinBuffModifiers {
  attack_mult: number;
  speed_mult: number;
  defense_mult: number;
  spin_mult: number;
  shield_hp: number;
  life_steal: number;
  crit_bonus: number;
  knockback_mult: number;
  regen_per_sec: number;
  invincible: boolean;
}

export interface SpinActiveBuffPublic {
  key: string;
  name: string;
  color: string;
  stacks: number;
  time_left: number;
}

export interface SpinAvatar {
  initials: string;
  color: string;
}

export interface SpinTopPublic {
  id: string;
  username: string;
  name: string;
  avatar: SpinAvatar;
  type: string;
  type_name: string;
  family: string;
  color: string;
  level: number;
  hp: number;
  max_hp: number;
  hp_pct: number;
  shield: number;
  alive: boolean;
  p: [number, number, number];
  q: [number, number, number, number];
  spin: number;
  tilt: number;
  buffs: SpinActiveBuffPublic[];
  attack: number;
  defense: number;
  damage: number;
  knockouts: number;
  survival: number;
  champion: boolean;
  reason: string;
}

export interface SpinLeaderboardEntry {
  id: string;
  username: string;
  name: string;
  avatar: SpinAvatar;
  type: string;
  color: string;
  alive: boolean;
  hp: number;
  hp_pct: number;
  damage: number;
  knockouts: number;
  survival: number;
  champion: boolean;
  rank: number;
}

export interface SpinRoundPublic {
  number: number;
  phase: SpinPhase;
  label: string;
  is_final: boolean;
  time_left: number | null;
  countdown: number | null;
  winner: SpinTopPublic | null;
}

export interface SpinStateSnapshot {
  type: "state";
  server_time: number;
  phase: SpinPhase;
  round: SpinRoundPublic;
  tops: SpinTopPublic[];
  leaderboard: SpinLeaderboardEntry[];
  paused: boolean;
}

export interface SpinHelloMessage {
  type: "hello";
  config: SpinPublicConfig;
  state: SpinStateSnapshot;
  physics: string;
}

export interface SpinEventMessage {
  type: "event";
  event: string;
  message?: string;
  [key: string]: unknown;
}

export type SpinServerMessage = SpinStateSnapshot | SpinEventMessage | SpinHelloMessage;
