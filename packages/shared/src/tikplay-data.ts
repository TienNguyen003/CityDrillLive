/**
 * Dữ liệu tĩnh dùng chung cho TIKPLAY ARCADE: 150 pet, 5 đường đua Blox,
 * 3 đường đua bi và các hàm hình học để server mô phỏng và web vẽ cùng một
 * đường đua.
 */
import type { PetElement, PetRarity, PetSpeciesDef } from "./tikplay.js";

// ---------------------------------------------------------------------------
// BATTLE PET ROYALE - 150 quái vật pixel
// ---------------------------------------------------------------------------

const ELEMENT_PREFIXES: Record<PetElement, string[]> = {
  fire: ["Hỏa", "Lửa", "Tro", "Nắng", "Phượng"],
  water: ["Thủy", "Sóng", "Băng", "Mưa", "Ngọc"],
  nature: ["Mộc", "Lá", "Hoa", "Rừng", "Dây"],
  earth: ["Thạch", "Đất", "Núi", "Sa", "Kim"],
  light: ["Quang", "Thánh", "Sao", "Bình", "Hào"],
  shadow: ["Ám", "Bóng", "Đêm", "Ma", "Huyết"],
};

const CREATURE_SUFFIXES = ["Long", "Hổ", "Ưng", "Sói", "Lân"] as const;

const ELEMENT_PALETTE: Record<PetElement, [string, string, string]> = {
  fire: ["#fb923c", "#ef4444", "#fde68a"],
  water: ["#38bdf8", "#2563eb", "#bae6fd"],
  nature: ["#4ade80", "#15803d", "#dcfce7"],
  earth: ["#d6b16a", "#78716c", "#fef3c7"],
  light: ["#fde047", "#f59e0b", "#fffbeb"],
  shadow: ["#a78bfa", "#6d28d9", "#312e81"],
};

const ELEMENT_SKILL: Record<PetElement, { name: string; desc: string }> = {
  fire: { name: "Hoả Cầu", desc: "Ném cầu lửa gây sát thương diện rộng và cháy lan." },
  water: { name: "Thuỷ Triều", desc: "Sóng nước đẩy lùi kẻ địch và hồi máu cho pet đồng minh gần nhất." },
  nature: { name: "Dây Gai", desc: "Trói kẻ địch gần nhất và rút máu theo thời gian." },
  earth: { name: "Địa Chấn", desc: "Làm choáng kẻ địch quanh pet và tăng giáp tạm thời." },
  light: { name: "Thánh Quang", desc: "Hồi máu bản thân và thiêu đốt kẻ địch trong tầm." },
  shadow: { name: "Bóng Tối", desc: "Hút máu kẻ địch gần nhất và dịch chuyển một đoạn ngắn." },
};

/** Thứ tự độ hiếm cho mỗi hệ: 25 pet/hệ (7 common, 5 uncommon, 5 rare, 4 epic, 3 legendary, 1 mythic). */
const RARITY_SEQUENCE: PetRarity[] = [
  ...Array<PetRarity>(7).fill("common"),
  ...Array<PetRarity>(5).fill("uncommon"),
  ...Array<PetRarity>(5).fill("rare"),
  ...Array<PetRarity>(4).fill("epic"),
  ...Array<PetRarity>(3).fill("legendary"),
  "mythic",
];

const RARITY_POWER: Record<PetRarity, { hp: number; atk: number; speed: number }> = {
  common: { hp: 60, atk: 6, speed: 34 },
  uncommon: { hp: 82, atk: 8, speed: 37 },
  rare: { hp: 108, atk: 11, speed: 40 },
  epic: { hp: 142, atk: 15, speed: 44 },
  legendary: { hp: 190, atk: 20, speed: 49 },
  mythic: { hp: 255, atk: 28, speed: 55 },
};

const ELEMENT_MOD: Record<PetElement, { hp: number; atk: number; speed: number }> = {
  fire: { hp: 0.9, atk: 1.25, speed: 1.05 },
  water: { hp: 1.1, atk: 1.0, speed: 1.0 },
  nature: { hp: 1.05, atk: 1.05, speed: 1.0 },
  earth: { hp: 1.35, atk: 0.85, speed: 0.85 },
  light: { hp: 0.95, atk: 1.1, speed: 1.25 },
  shadow: { hp: 0.9, atk: 1.2, speed: 1.1 },
};

const buildPetSpecies = (): PetSpeciesDef[] => {
  const list: PetSpeciesDef[] = [];
  for (const element of Object.keys(ELEMENT_PREFIXES) as PetElement[]) {
    ELEMENT_PREFIXES[element].forEach((prefix, i) => {
      CREATURE_SUFFIXES.forEach((suffix, j) => {
        const n = i * CREATURE_SUFFIXES.length + j;
        const rarity = RARITY_SEQUENCE[n] ?? "common";
        const power = RARITY_POWER[rarity];
        const mod = ELEMENT_MOD[element];
        const skill = ELEMENT_SKILL[element];
        list.push({
          id: `${element}-${n + 1}`,
          name: `${prefix} ${suffix}`,
          element,
          rarity,
          hp: Math.round(power.hp * mod.hp),
          atk: Math.round(power.atk * mod.atk * 10) / 10,
          speed: Math.round(power.speed * mod.speed * 10) / 10,
          skillName: skill.name,
          skillDesc: skill.desc,
          palette: ELEMENT_PALETTE[element],
          shape: j + 1,
        });
      });
    });
  }
  return list;
};

export const PET_SPECIES: PetSpeciesDef[] = buildPetSpecies();

export const PET_SPECIES_BY_ID: Record<string, PetSpeciesDef> = Object.fromEntries(
  PET_SPECIES.map((species) => [species.id, species]),
);

export const PET_SPECIES_BY_ELEMENT: Record<PetElement, PetSpeciesDef[]> = Object.fromEntries(
  (Object.keys(ELEMENT_PREFIXES) as PetElement[]).map((element) => [
    element,
    PET_SPECIES.filter((species) => species.element === element),
  ]),
) as Record<PetElement, PetSpeciesDef[]>;

export const PET_RARITY_WEIGHT: Record<PetRarity, number> = {
  common: 50,
  uncommon: 25,
  rare: 14,
  epic: 7,
  legendary: 3,
  mythic: 1,
};

export const PET_ELEMENT_COLOR: Record<PetElement, string> = {
  fire: "#fb923c",
  water: "#38bdf8",
  nature: "#4ade80",
  earth: "#d6b16a",
  light: "#fde047",
  shadow: "#a78bfa",
};

// ---------------------------------------------------------------------------
// BLOX RACERS - 5 đường đua
// ---------------------------------------------------------------------------

export type BloxTrackIndex = 0 | 1 | 2 | 3 | 4;

export interface BloxTrackDef {
  index: BloxTrackIndex;
  name: string;
  theme: "desert" | "neon" | "ice" | "lava" | "cloud";
  sky: [string, string];
  ground: string;
  road: string;
  accent: string;
  hillAmplitude: number;
  turns: number;
  phase: number;
}

export const BLOX_TRACKS: BloxTrackDef[] = [
  { index: 0, name: "Hẻm núi khối hộp", theme: "desert", sky: ["#7dd3fc", "#fbbf24"], ground: "#c2703d", road: "#3f3f46", accent: "#f97316", hillAmplitude: 0.16, turns: 2.4, phase: 0.3 },
  { index: 1, name: "Đường đua neon", theme: "neon", sky: ["#1e1b4b", "#7c3aed"], ground: "#111827", road: "#27272a", accent: "#22d3ee", hillAmplitude: 0.12, turns: 3.1, phase: 1.1 },
  { index: 2, name: "Băng trượt cực quang", theme: "ice", sky: ["#0ea5e9", "#e0f2fe"], ground: "#bae6fd", road: "#64748b", accent: "#a5f3fc", hillAmplitude: 0.2, turns: 2.8, phase: 2.2 },
  { index: 3, name: "Núi lửa dung nham", theme: "lava", sky: ["#450a0a", "#f97316"], ground: "#292524", road: "#57534e", accent: "#ef4444", hillAmplitude: 0.17, turns: 3.5, phase: 0.7 },
  { index: 4, name: "Cầu mây trên cao", theme: "cloud", sky: ["#93c5fd", "#fce7f3"], ground: "#dbeafe", road: "#94a3b8", accent: "#f472b6", hillAmplitude: 0.22, turns: 2.1, phase: 1.7 },
];

export const bloxTrack = (index: number): BloxTrackDef =>
  BLOX_TRACKS[Math.max(0, Math.min(BLOX_TRACKS.length - 1, Math.floor(index)))]!;

/** Điểm trên đường đua theo tiến độ 0..1, trả toạ độ chuẩn hoá và góc tiếp tuyến. */
export const bloxTrackPoint = (trackIndex: number, t: number): { x: number; y: number; angle: number } => {
  const track = bloxTrack(trackIndex);
  const u = Math.max(0, Math.min(1, t));
  const x = 0.05 + u * 0.9;
  const y =
    0.5 +
    Math.sin(u * Math.PI * 2 * track.turns + track.phase) * track.hillAmplitude * 0.5 +
    Math.sin(u * Math.PI * 6 + track.phase * 2) * 0.03;
  const dx = 0.9;
  const dy =
    Math.cos(u * Math.PI * 2 * track.turns + track.phase) * track.hillAmplitude * Math.PI * track.turns +
    Math.cos(u * Math.PI * 6 + track.phase * 2) * 0.03 * Math.PI * 6;
  return { x, y, angle: Math.atan2(dy, dx) };
};

// ---------------------------------------------------------------------------
// MARBLE RUSH - 3 đường đua bi
// ---------------------------------------------------------------------------

export type MarbleTrackIndex = 0 | 1 | 2;

export interface MarbleTrackDef {
  index: MarbleTrackIndex;
  name: string;
  theme: "sunset" | "storm" | "candy";
  sky: [string, string];
  rail: string;
  accent: string;
  turns: number;
  phase: number;
  glow: string;
}

export const MARBLE_TRACKS: MarbleTrackDef[] = [
  { index: 0, name: "Thung lũng hoàng hôn", theme: "sunset", sky: ["#fb923c", "#7c2d12"], rail: "#fbbf24", accent: "#f97316", turns: 3, phase: 0.4, glow: "#fde68a" },
  { index: 1, name: "Vực bão giông", theme: "storm", sky: ["#1e3a8a", "#0f172a"], rail: "#a5b4fc", accent: "#8b5cf6", turns: 4, phase: 1.6, glow: "#c4b5fd" },
  { index: 2, name: "Xoáy kẹo ngọt", theme: "candy", sky: ["#f9a8d4", "#6d28d9"], rail: "#fbcfe8", accent: "#ec4899", turns: 5, phase: 2.5, glow: "#fdf2f8" },
];

export const marbleTrack = (index: number): MarbleTrackDef =>
  MARBLE_TRACKS[Math.max(0, Math.min(MARBLE_TRACKS.length - 1, Math.floor(index)))]!;

/** Đường bi zíc zắc từ trên xuống dưới; toạ độ chuẩn hoá 0..1. */
export const marbleTrackPoint = (trackIndex: number, t: number): { x: number; y: number; angle: number } => {
  const track = marbleTrack(trackIndex);
  const u = Math.max(0, Math.min(1, t));
  const y = 0.05 + u * 0.9;
  const x = 0.5 + Math.sin(u * Math.PI * track.turns + track.phase) * 0.34;
  const dx = Math.cos(u * Math.PI * track.turns + track.phase) * Math.PI * track.turns * 0.34;
  const dy = 0.9;
  return { x, y, angle: Math.atan2(dy, dx) };
};

// ---------------------------------------------------------------------------
// Tiện ích so khớp quà/từ khoá
// ---------------------------------------------------------------------------

export const normalizeMatchText = (input: string): string =>
  input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, (m) => (m === "Đ" ? "D" : "d"))
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
