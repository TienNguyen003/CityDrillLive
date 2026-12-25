/**
 * TIKPLAY ARCADE - hợp đồng dữ liệu chung cho 5 game lấy cảm hứng từ TikPlay:
 * Tank Clash, Blox Racers, Battle Pet Royale, Marble Rush và Shove the Snow.
 *
 * Cơ chế được biên soạn từ mô tả chính thức trên trang game gốc. Toàn bộ hình
 * ảnh/âm thanh trong repo là đồ hoạ gốc vẽ bằng Canvas, không dùng tài nguyên
 * của game gốc.
 */

// ---------------------------------------------------------------------------
// Danh mục game
// ---------------------------------------------------------------------------

export const TIKPLAY_GAME_IDS = [
  "tank-clash",
  "blox-racers",
  "battle-pet-royale",
  "marble-rush",
  "shove-the-snow",
] as const;

export type TikplayGameId = (typeof TIKPLAY_GAME_IDS)[number];

export const isTikplayGameId = (value: unknown): value is TikplayGameId =>
  typeof value === "string" && (TIKPLAY_GAME_IDS as readonly string[]).includes(value);

export interface TikplayGameMeta {
  id: TikplayGameId;
  name: string;
  subtitle: string;
  description: string;
  genre: string;
  mode: string;
  /** Màu nhận diện chính/ phụ và nền sân khấu. */
  accent: string;
  accentSoft: string;
  background: string;
  /** Trang tham chiếu gốc đã dùng để nghiên cứu cơ chế. */
  sourceUrl: string;
  /** Số người xem tối đa theo mô tả gốc (null = không công bố). */
  maxPlayers: number | null;
}

export const TIKPLAY_GAMES: Record<TikplayGameId, TikplayGameMeta> = {
  "tank-clash": {
    id: "tank-clash",
    name: "Tank Clash",
    subtitle: "Đấu trường xe tăng của chat",
    description:
      "Mỗi người xem lái xe tăng mang tên và ảnh của mình, tự động chiến đấu. Chat gửi hồi máu, xe tăng sức mạnh, khiên, xe tăng điên, loạt tên lửa, hố đen và không kích. Tối đa 100 xe tăng, ai hạ gục nhiều nhất sẽ thắng.",
    genre: "Hành động · Sinh tồn",
    mode: "Chat vs Chat",
    accent: "#f59e0b",
    accentSoft: "#fbbf24",
    background: "#0b1d12",
    sourceUrl: "https://tikplay.games/vi/games/tank-clash-1792255861225",
    maxPlayers: 100,
  },
  "blox-racers": {
    id: "blox-racers",
    name: "Blox Racers",
    subtitle: "Đua xe khối hộp trên năm đường đua",
    description:
      "Chat của bạn đua trên năm đường đua. Mỗi người xem có một chiếc xe, giúp xe của mình bằng turbo, cổng dịch chuyển và ba lô phản lực, hoặc tấn công xe dẫn đầu bằng tên lửa, laser và UFO. Người thắng ở lại, những người khác tham gia lại.",
    genre: "Đua xe · Casual",
    mode: "Chat vs Chat",
    accent: "#38bdf8",
    accentSoft: "#7dd3fc",
    background: "#0a1526",
    sourceUrl: "https://tikplay.games/vi/games/blox-racers-1792957037609",
    maxPlayers: null,
  },
  "battle-pet-royale": {
    id: "battle-pet-royale",
    name: "Battle Pet Royale",
    subtitle: "Battle royale thú cưng pixel",
    description:
      "Người xem quay quái vật pixel từ gacha với sáu độ hiếm, rồi đưa vào battle royale AFK. Pet lên cấp, giữ số trận thắng và ở cùng người xem qua nhiều buổi livestream. Chat có thể hồi máu, tạo khiên, tung kỹ năng và chiếm camera. 150 quái vật để sưu tầm.",
    genre: "Battle royale · Sinh tồn",
    mode: "Chat vs Chat",
    accent: "#f472b6",
    accentSoft: "#f9a8d4",
    background: "#1a0d2e",
    sourceUrl: "https://tikplay.games/vi/games/battle-pet-royale-1795038194432",
    maxPlayers: null,
  },
  "marble-rush": {
    id: "marble-rush",
    name: "Marble Rush",
    subtitle: "Đua bi trên những đường đua hoang dã",
    description:
      "Mỗi người xem thả một viên bi vào cuộc đua, rồi chat tăng tốc, ném bom thiên hà, rải vỏ chuối và gọi bão quét qua đoàn đua trên ba đường đua hoang dã. Đua từng chặng hoặc cả một giải đấu.",
    genre: "Đua xe · Casual",
    mode: "Chat vs Chat",
    accent: "#a78bfa",
    accentSoft: "#c4b5fd",
    background: "#140b26",
    sourceUrl: "https://tikplay.games/vi/games/marble-rush-1792014678581",
    maxPlayers: null,
  },
  "shove-the-snow": {
    id: "shove-the-snow",
    name: "Shove the Snow",
    subtitle: "Dọn tuyết khỏi thị trấn Giáng sinh",
    description:
      "Dọn sạch thị trấn bị tuyết vùi trong khi chat làm tuyết rơi trở lại. Xúc, thổi và cào 1.000.000 tuyết trước trận bão tuyết tiếp theo, đấm yêu tinh lén lút, nhận trợ giúp từ chim cánh cụt, tuần lộc và đội thần lùn.",
    genre: "Casual · Xây dựng & idle",
    mode: "Streamer vs Chat",
    accent: "#60a5fa",
    accentSoft: "#93c5fd",
    background: "#0b1830",
    sourceUrl: "https://tikplay.games/vi/games/shove-the-snow-1795982351779",
    maxPlayers: null,
  },
};

// ---------------------------------------------------------------------------
// Hành động trong game (mỗi game một bảng riêng)
// ---------------------------------------------------------------------------

export type TikplayActionKind = "join" | "power" | "attack" | "support" | "chaos" | "utility" | "economy" | "world";

export interface TikplayActionDef {
  id: string;
  label: string;
  description: string;
  kind: TikplayActionKind;
  icon: string;
  /** Quà mặc định dùng cho hành động này. */
  defaultGift: string;
  defaultDiamonds: number;
}

export const TIKPLAY_ACTIONS: Record<TikplayGameId, TikplayActionDef[]> = {
  "tank-clash": [
    { id: "join", label: "Tham chiến", description: "Người xem vào chiến trường trong chiếc xe tăng của riêng mình.", kind: "join", icon: "tank", defaultGift: "Rose", defaultDiamonds: 1 },
    { id: "heal", label: "Hồi máu nhanh", description: "+45% máu kèm ánh sáng xanh lá.", kind: "support", icon: "heart", defaultGift: "Heart", defaultDiamonds: 5 },
    { id: "power_tank", label: "Xe tăng sức mạnh", description: "30 giây: to hơn, giáp vàng, pháo đôi, x2 máu và sát thương.", kind: "power", icon: "star", defaultGift: "Lion", defaultDiamonds: 100 },
    { id: "shield", label: "Khiên", description: "Khiên lục giác 15 giây hấp thụ 200 sát thương.", kind: "support", icon: "shield", defaultGift: "Finger Heart", defaultDiamonds: 10 },
    { id: "crazy_tank", label: "Xe tăng điên", description: "12 giây: màu cầu vồng, xoay tháp pháo và xả đạn mọi hướng.", kind: "chaos", icon: "zap", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "missiles", label: "Loạt tên lửa", description: "Bắn 6 tên lửa tự dẫn vào 6 kẻ địch gần nhất.", kind: "attack", icon: "rocket", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "black_hole", label: "Hố đen", description: "Hố đen 6 giây hút và nghiền nát xe tăng quanh nó.", kind: "chaos", icon: "orbit", defaultGift: "Galaxy", defaultDiamonds: 500 },
    { id: "airstrike", label: "Không kích", description: "Chiến đấu cơ thả 9 quả bom thành một hàng vào nhóm đông nhất.", kind: "attack", icon: "plane", defaultGift: "Galaxy", defaultDiamonds: 500 },
  ],
  "blox-racers": [
    { id: "join", label: "Tham gia", description: "Nhận xe mang tên mình ở vạch xuất phát.", kind: "join", icon: "car", defaultGift: "Rose", defaultDiamonds: 1 },
    { id: "turbo", label: "Turbo", description: "Lao vọt lên trước với vệt sáng xanh trong vài giây.", kind: "support", icon: "flame", defaultGift: "Heart", defaultDiamonds: 5 },
    { id: "shield", label: "Khiên", description: "Bong bóng chặn đòn tấn công tiếp theo.", kind: "support", icon: "shield", defaultGift: "Finger Heart", defaultDiamonds: 10 },
    { id: "giant", label: "Khổng lồ", description: "Xe lớn dần qua ba bước và cán bẹp xe nó chạy qua.", kind: "power", icon: "expand", defaultGift: "Lion", defaultDiamonds: 100 },
    { id: "teleport", label: "Cổng dịch chuyển", description: "Đưa xe lên thật xa, sát nhóm dẫn đầu.", kind: "utility", icon: "portal", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "jetpack", label: "Phản lực", description: "Nâng xe lên và bay là là trên đường đua vài giây.", kind: "support", icon: "jetpack", defaultGift: "Heart", defaultDiamonds: 5 },
    { id: "phoenix", label: "Phượng hoàng", description: "Hoá chim lửa, bay qua đường đua và đáp ở vị trí thứ nhất.", kind: "power", icon: "phoenix", defaultGift: "Galaxy", defaultDiamonds: 500 },
    { id: "rocket", label: "Tên lửa", description: "Tên lửa bay tới xe dẫn đầu và hất tung nó lên không trung.", kind: "attack", icon: "rocket", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "emp", label: "EMP", description: "Sét đánh làm xe dẫn đầu và các xe quanh đó đứng khựng.", kind: "attack", icon: "zap", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "laser", label: "Laser", description: "Vệ tinh bắn tia laser khổng lồ vào xe dẫn đầu.", kind: "attack", icon: "laser", defaultGift: "Lion", defaultDiamonds: 100 },
    { id: "ufo", label: "UFO", description: "UFO hút xe dẫn đầu lên rồi thả xuống cuối đoàn đua.", kind: "chaos", icon: "ufo", defaultGift: "Galaxy", defaultDiamonds: 500 },
  ],
  "battle-pet-royale": [
    { id: "join", label: "Tham gia / Gacha", description: "Người xem chưa có pet sẽ nhận pet đầu tiên qua gacha.", kind: "join", icon: "egg", defaultGift: "Rose", defaultDiamonds: 1 },
    { id: "gacha", label: "Gacha", description: "Rút ngẫu nhiên một pet mới, thay pet hiện tại và bắt đầu từ cấp 1.", kind: "power", icon: "gacha", defaultGift: "Galaxy", defaultDiamonds: 500 },
    { id: "heal_exp", label: "Hồi máu / EXP", description: "Hồi 1/4 máu khi chiến đấu, hoặc nhận EXP lên cấp khi giữa ván / đã bị loại.", kind: "support", icon: "heart", defaultGift: "Heart", defaultDiamonds: 5 },
    { id: "shield", label: "Khiên", description: "Chặn mọi đòn trong 4 giây; nhiều khiên cộng dồn.", kind: "support", icon: "shield", defaultGift: "Finger Heart", defaultDiamonds: 10 },
    { id: "skill", label: "Kỹ năng", description: "Pet dùng kỹ năng đặc biệt lên kẻ địch gần nhất trong tầm.", kind: "attack", icon: "sparkles", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "camera_skill", label: "Cam kỹ năng", description: "Camera cận cảnh pet dùng kỹ năng rồi trở lại đấu trường.", kind: "utility", icon: "camera", defaultGift: "Lion", defaultDiamonds: 100 },
    { id: "camera", label: "Cam", description: "Camera cận cảnh pet trong giây lát.", kind: "utility", icon: "camera", defaultGift: "Heart", defaultDiamonds: 5 },
  ],
  "marble-rush": [
    { id: "join", label: "Tham gia cuộc đua", description: "Nhận viên bi mang tên và ảnh của mình ở cuộc đua tiếp theo.", kind: "join", icon: "marble", defaultGift: "Rose", defaultDiamonds: 1 },
    { id: "boost", label: "Tăng tốc bi", description: "Tăng tốc lửa trong 5 giây; mỗi lần gửi cộng thêm thời gian.", kind: "support", icon: "flame", defaultGift: "Heart", defaultDiamonds: 5 },
    { id: "galaxy_bomb", label: "Bom thiên hà", description: "Bom truy đuổi viên bi dẫn đầu và nổ tung, hất nó xuống cuối.", kind: "attack", icon: "bomb", defaultGift: "Lion", defaultDiamonds: 100 },
    { id: "banana", label: "Vỏ chuối", description: "Chuối khổng lồ rơi trúng viên dẫn đầu, làm nó trượt lùi.", kind: "attack", icon: "banana", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "chaos_storm", label: "Bão hỗn loạn", description: "Sét đánh mọi viên bi, xáo trộn vị trí tới trước/lùi lại/trái/phải.", kind: "chaos", icon: "storm", defaultGift: "Galaxy", defaultDiamonds: 500 },
  ],
  "shove-the-snow": [
    { id: "snowball", label: "Quả cầu tuyết", description: "Cầu tuyết khổng lồ vỡ thành 2.500 tuyết cần xúc.", kind: "world", icon: "snowball", defaultGift: "Rose", defaultDiamonds: 1 },
    { id: "snow_gun", label: "Súng phun tuyết", description: "Thổi 10.000 tuyết vào một chỗ gần streamer.", kind: "world", icon: "snowgun", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "snow_cloud", label: "Mây tuyết", description: "Mây mang tên người gửi rơi tuyết tới khi chỗ đó có 10.000.", kind: "world", icon: "cloud", defaultGift: "Heart", defaultDiamonds: 5 },
    { id: "santa_sleigh", label: "Xe trượt ông già Noel", description: "Ông già Noel bay qua thị trấn và thả 50.000 tuyết dọc đường.", kind: "world", icon: "sleigh", defaultGift: "Galaxy", defaultDiamonds: 500 },
    { id: "penguin", label: "Chim cánh cụt", description: "Dọn 2.500 tuyết gần nhất - một chút trợ giúp.", kind: "support", icon: "penguin", defaultGift: "Heart", defaultDiamonds: 5 },
    { id: "reindeer", label: "Tuần lộc", description: "Cào đi 10.000 tuyết, từng chút một.", kind: "support", icon: "reindeer", defaultGift: "Finger Heart", defaultDiamonds: 10 },
    { id: "elf_squad", label: "Đội yêu tinh giúp việc", description: "Sáu yêu tinh cầm xẻng dọn 50.000 tuyết.", kind: "support", icon: "elves", defaultGift: "Lion", defaultDiamonds: 100 },
    { id: "snow_plow", label: "Xe trượt ủi tuyết", description: "Lưỡi ủi khổng lồ đẩy 50.000 tuyết sang một bên.", kind: "support", icon: "plow", defaultGift: "Lion", defaultDiamonds: 100 },
    { id: "prankster_elf", label: "Yêu tinh tinh nghịch", description: "Đuổi streamer 25 giây; bắt được sẽ trộm xẻng/làm kẹt máy. Đấm nó để đuổi đi.", kind: "chaos", icon: "imp", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "blizzard", label: "Bão tuyết", description: "30 giây tuyết rơi trở lại phần đất đã dọn, kèm hai yêu tinh.", kind: "chaos", icon: "storm", defaultGift: "Galaxy", defaultDiamonds: 500 },
    { id: "win_plus", label: "+1 trận thắng", description: "Cộng một trận thắng vào bộ đếm.", kind: "economy", icon: "trophy", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "win_minus", label: "-1 trận thắng", description: "Trừ một trận thắng khỏi bộ đếm.", kind: "chaos", icon: "trophy-down", defaultGift: "Star", defaultDiamonds: 20 },
    { id: "save_snow", label: "Cứu tuyết", description: "Dừng đếm ngược Reset tuyết, hoặc chặn lượt reset tiếp theo.", kind: "utility", icon: "lifebuoy", defaultGift: "Finger Heart", defaultDiamonds: 10 },
    { id: "reset_snow", label: "Reset tuyết", description: "Bắt đầu đếm ngược 60 giây; hết giờ thì thị trấn phủ lại 1.000.000 tuyết.", kind: "chaos", icon: "reset", defaultGift: "Galaxy", defaultDiamonds: 500 },
    { id: "save_wins", label: "Cứu lần thắng", description: "Dừng đếm ngược Reset lần thắng.", kind: "utility", icon: "lifebuoy", defaultGift: "Finger Heart", defaultDiamonds: 10 },
    { id: "reset_wins", label: "Reset lần thắng", description: "Đếm ngược 60 giây, hết giờ thì toàn bộ số lần thắng về 0.", kind: "chaos", icon: "reset", defaultGift: "Galaxy", defaultDiamonds: 500 },
  ],
};

export const tikplayActionsFor = (game: TikplayGameId): TikplayActionDef[] => TIKPLAY_ACTIONS[game];

// ---------------------------------------------------------------------------
// Luật kích hoạt (mapping riêng từng game)
// ---------------------------------------------------------------------------

export type TikplayTrigger = "gift" | "like" | "comment" | "follow" | "share";

export interface TikplayRule {
  id: string;
  trigger: TikplayTrigger;
  /** gift: mã/tên quà · comment: từ khoá · like: ngưỡng số like · follow/share: để trống. */
  match: string;
  action: string;
  enabled: boolean;
  cooldownSec: number;
  points: number;
}

const rule = (
  game: TikplayGameId,
  trigger: TikplayTrigger,
  match: string,
  action: string,
  extra: Partial<TikplayRule> = {},
): TikplayRule => ({
  id: `${game}:${trigger}:${match || "any"}:${action}`,
  trigger,
  match,
  action,
  enabled: true,
  cooldownSec: trigger === "gift" ? 0 : 2,
  points: trigger === "gift" ? 1 : trigger === "like" ? 1 : trigger === "follow" ? 10 : trigger === "share" ? 5 : 3,
  ...extra,
});

export const DEFAULT_TIKPLAY_RULES: Record<TikplayGameId, TikplayRule[]> = {
  "tank-clash": [
    rule("tank-clash", "gift", "Rose", "join"),
    rule("tank-clash", "gift", "Heart", "heal"),
    rule("tank-clash", "gift", "Finger Heart", "shield"),
    rule("tank-clash", "gift", "Star", "missiles"),
    rule("tank-clash", "gift", "Lion", "power_tank"),
    rule("tank-clash", "gift", "Galaxy", "black_hole"),
    rule("tank-clash", "comment", "join", "join"),
    rule("tank-clash", "comment", "vao", "join"),
    rule("tank-clash", "comment", "vào", "join"),
    rule("tank-clash", "comment", "choi", "join"),
    rule("tank-clash", "comment", "", "join"),
    rule("tank-clash", "like", "1", "join"),
    rule("tank-clash", "follow", "", "shield"),
    rule("tank-clash", "share", "", "join"),
  ],
  "blox-racers": [
    rule("blox-racers", "gift", "Rose", "join"),
    rule("blox-racers", "gift", "Heart", "turbo"),
    rule("blox-racers", "gift", "Finger Heart", "shield"),
    rule("blox-racers", "gift", "Star", "rocket"),
    rule("blox-racers", "gift", "Lion", "giant"),
    rule("blox-racers", "gift", "Galaxy", "phoenix"),
    rule("blox-racers", "comment", "join", "join"),
    rule("blox-racers", "comment", "dua", "join"),
    rule("blox-racers", "comment", "đua", "join"),
    rule("blox-racers", "comment", "", "join"),
    rule("blox-racers", "like", "1", "join"),
    rule("blox-racers", "follow", "", "shield"),
    rule("blox-racers", "share", "", "teleport"),
  ],
  "battle-pet-royale": [
    rule("battle-pet-royale", "gift", "Rose", "join"),
    rule("battle-pet-royale", "gift", "Heart", "heal_exp"),
    rule("battle-pet-royale", "gift", "Finger Heart", "shield"),
    rule("battle-pet-royale", "gift", "Star", "skill"),
    rule("battle-pet-royale", "gift", "Lion", "camera_skill"),
    rule("battle-pet-royale", "gift", "Galaxy", "gacha"),
    rule("battle-pet-royale", "comment", "join", "join"),
    rule("battle-pet-royale", "comment", "vao", "join"),
    rule("battle-pet-royale", "comment", "vào", "join"),
    rule("battle-pet-royale", "comment", "", "join"),
    rule("battle-pet-royale", "like", "1", "heal_exp"),
    rule("battle-pet-royale", "follow", "", "shield"),
    rule("battle-pet-royale", "share", "", "skill"),
  ],
  "marble-rush": [
    rule("marble-rush", "gift", "Rose", "join"),
    rule("marble-rush", "gift", "Heart", "boost"),
    rule("marble-rush", "gift", "Finger Heart", "boost"),
    rule("marble-rush", "gift", "Star", "banana"),
    rule("marble-rush", "gift", "Lion", "galaxy_bomb"),
    rule("marble-rush", "gift", "Galaxy", "chaos_storm"),
    rule("marble-rush", "comment", "join", "join"),
    rule("marble-rush", "comment", "dua", "join"),
    rule("marble-rush", "comment", "đua", "join"),
    rule("marble-rush", "comment", "", "join"),
    rule("marble-rush", "like", "1", "join"),
    rule("marble-rush", "follow", "", "boost"),
    rule("marble-rush", "share", "", "boost"),
  ],
  "shove-the-snow": [
    rule("shove-the-snow", "gift", "Rose", "snowball"),
    rule("shove-the-snow", "gift", "Heart", "penguin"),
    rule("shove-the-snow", "gift", "Finger Heart", "reindeer"),
    rule("shove-the-snow", "gift", "Star", "snow_gun"),
    rule("shove-the-snow", "gift", "Lion", "elf_squad"),
    rule("shove-the-snow", "gift", "Galaxy", "santa_sleigh"),
    rule("shove-the-snow", "comment", "tuyet", "snowball"),
    rule("shove-the-snow", "comment", "tuyết", "snowball"),
    rule("shove-the-snow", "comment", "giup", "penguin"),
    rule("shove-the-snow", "comment", "giúp", "penguin"),
    rule("shove-the-snow", "like", "1", "snow_cloud"),
    rule("shove-the-snow", "follow", "", "penguin"),
    rule("shove-the-snow", "share", "", "reindeer"),
  ],
};

// ---------------------------------------------------------------------------
// Cấu hình
// ---------------------------------------------------------------------------

export interface TikplayEffectSettings {
  particles: boolean;
  screenShake: boolean;
  banners: boolean;
  confetti: boolean;
}

export interface TikplaySpamSettings {
  maxActionsPerUserPerMinute: number;
  minActionIntervalMs: number;
  maxGiftBurst: number;
}

export interface TikplayConfig {
  game: TikplayGameId;
  autoStart: boolean;
  roundSeconds: number;
  maxViewers: number;
  maxEntities: number;
  bots: number;
  bossEnabled: boolean;
  effects: TikplayEffectSettings;
  spam: TikplaySpamSettings;
  rules: TikplayRule[];
  /** Tuỳ chọn riêng của từng game (track, thời lượng hiệu ứng, ngưỡng...). */
  options: Record<string, number | string | boolean>;
}

const baseConfig = (game: TikplayGameId, roundSeconds: number, maxViewers: number, maxEntities: number, bots: number): TikplayConfig => ({
  game,
  autoStart: true,
  roundSeconds,
  maxViewers,
  maxEntities,
  bots,
  bossEnabled: true,
  effects: { particles: true, screenShake: true, banners: true, confetti: true },
  spam: { maxActionsPerUserPerMinute: 90, minActionIntervalMs: 250, maxGiftBurst: 20 },
  rules: structuredClone(DEFAULT_TIKPLAY_RULES[game]),
  options: {},
});

export const DEFAULT_TIKPLAY_CONFIGS: Record<TikplayGameId, TikplayConfig> = {
  "tank-clash": baseConfig("tank-clash", 180, 100, 100, 10),
  "blox-racers": baseConfig("blox-racers", 150, 60, 60, 8),
  "battle-pet-royale": baseConfig("battle-pet-royale", 180, 60, 60, 10),
  "marble-rush": baseConfig("marble-rush", 120, 60, 60, 10),
  "shove-the-snow": baseConfig("shove-the-snow", 300, 100, 100, 0),
};

// ---------------------------------------------------------------------------
// Trạng thái chung
// ---------------------------------------------------------------------------

export type TikplayStatus = "idle" | "running" | "paused" | "finished";

export interface TikplayRoundInfo {
  number: number;
  status: TikplayStatus;
  elapsedSec: number;
  remainingSec: number;
  phase: string;
  winnerName: string | null;
  winnerDetail: string | null;
}

export interface TikplayViewer {
  id: string;
  name: string;
  avatar: string | null;
  color: string;
  joinedAt: number;
  actions: number;
  points: number;
  isBot?: boolean;
}

export interface TikplayLeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  avatar: string | null;
  color: string;
  score: number;
  detail: string;
  isBot?: boolean;
}

export type TikplayFeedKind =
  | "join"
  | "action"
  | "gift"
  | "elimination"
  | "winner"
  | "system"
  | "milestone"
  | "like"
  | "comment"
  | "follow"
  | "share";

export interface TikplayFeedEntry {
  id: string;
  ts: number;
  kind: TikplayFeedKind;
  viewerName: string;
  text: string;
  action?: string;
  giftName?: string;
  color?: string;
}

export interface TikplayFx {
  id: string;
  kind: string;
  x: number;
  y: number;
  color: string;
  label?: string;
  bornAt: number;
  ttl: number;
}

export interface TikplayStats {
  events: number;
  actions: number;
  gifts: number;
  giftValue: number;
  comments: number;
  likes: number;
  follows: number;
  shares: number;
  viewers: number;
}

export interface TikplayCommonState {
  game: TikplayGameId;
  status: TikplayStatus;
  round: TikplayRoundInfo;
  config: TikplayConfig;
  viewers: TikplayViewer[];
  leaderboard: TikplayLeaderboardEntry[];
  feed: TikplayFeedEntry[];
  fx: TikplayFx[];
  stats: TikplayStats;
  connection: "live" | "demo" | "reconnecting";
  serverTime: number;
}

// ---------------------------------------------------------------------------
// TANK CLASH
// ---------------------------------------------------------------------------

export interface TankClashTankView {
  id: string;
  name: string;
  avatar: string | null;
  color: string;
  x: number;
  y: number;
  angle: number;
  turret: number;
  hp: number;
  maxHp: number;
  kills: number;
  deaths: number;
  alive: boolean;
  power: boolean;
  crazy: boolean;
  shieldHp: number;
  shieldUntil: number;
  respawnIn: number;
  isBot: boolean;
}

export interface TankShellView {
  id: string;
  x: number;
  y: number;
  angle: number;
  color: string;
  ownerId: string;
  kind: "shell" | "missile";
}

export interface TankBlackHoleView {
  id: string;
  x: number;
  y: number;
  until: number;
  ownerName: string;
}

export interface TankAirstrikeView {
  id: string;
  x: number;
  y: number;
  until: number;
  ownerName: string;
  bombs: number;
}

export interface TankBoomView {
  id: string;
  x: number;
  y: number;
  bornAt: number;
  radius: number;
  color: string;
  kind: "hit" | "explosion" | "airstrike" | "blackhole";
}

export interface TankClashData {
  tanks: TankClashTankView[];
  shells: TankShellView[];
  blackHoles: TankBlackHoleView[];
  airstrikes: TankAirstrikeView[];
  booms: TankBoomView[];
}

export interface TankClashSnapshot extends TikplayCommonState {
  game: "tank-clash";
  data: TankClashData;
}

// ---------------------------------------------------------------------------
// BLOX RACERS
// ---------------------------------------------------------------------------

export interface BloxCarView {
  id: string;
  name: string;
  avatar: string | null;
  color: string;
  /** Tiến độ 0..1 trên đường đua. */
  progress: number;
  speed: number;
  rank: number;
  lap: number;
  shield: boolean;
  giant: number;
  jetpack: boolean;
  phoenix: boolean;
  turbo: boolean;
  stunned: boolean;
  finished: boolean;
  style: number;
  isBot: boolean;
}

export interface BloxProjectileView {
  id: string;
  kind: "rocket" | "laser" | "ufo" | "emp";
  fromProgress: number;
  toProgress: number;
  bornAt: number;
  until: number;
}

export interface BloxRacersData {
  cars: BloxCarView[];
  trackIndex: number;
  trackName: string;
  trackLength: number;
  projectiles: BloxProjectileView[];
  winnerId: string | null;
}

export interface BloxRacersSnapshot extends TikplayCommonState {
  game: "blox-racers";
  data: BloxRacersData;
}

// ---------------------------------------------------------------------------
// BATTLE PET ROYALE
// ---------------------------------------------------------------------------

export type PetRarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export type PetElement = "fire" | "water" | "nature" | "earth" | "light" | "shadow";

export const PET_RARITIES: PetRarity[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];

export const PET_RARITY_LABEL: Record<PetRarity, string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
  mythic: "Mythic",
};

export const PET_RARITY_COLOR: Record<PetRarity, string> = {
  common: "#94a3b8",
  uncommon: "#4ade80",
  rare: "#38bdf8",
  epic: "#a78bfa",
  legendary: "#fbbf24",
  mythic: "#fb7185",
};

export const PET_ELEMENTS: PetElement[] = ["fire", "water", "nature", "earth", "light", "shadow"];

export const PET_ELEMENT_LABEL: Record<PetElement, string> = {
  fire: "Lửa",
  water: "Nước",
  nature: "Tự nhiên",
  earth: "Đất",
  light: "Ánh sáng",
  shadow: "Bóng tối",
};

export interface PetSpeciesDef {
  id: string;
  name: string;
  element: PetElement;
  rarity: PetRarity;
  hp: number;
  atk: number;
  speed: number;
  skillName: string;
  skillDesc: string;
  palette: [string, string, string];
  shape: number;
}

export interface PetBattlePetView {
  id: string;
  ownerId: string;
  ownerName: string;
  avatar: string | null;
  color: string;
  speciesId: string;
  petName: string;
  element: PetElement;
  rarity: PetRarity;
  level: number;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  alive: boolean;
  shield: number;
  skillFlash: boolean;
  targetId: string | null;
  isBoss: boolean;
}

export interface PetGachaRevealView {
  id: string;
  ownerName: string;
  speciesId: string;
  rarity: PetRarity;
  bornAt: number;
  until: number;
}

export interface PetCameraView {
  targetId: string;
  mode: "closeup" | "skill";
  until: number;
}

export interface BattlePetRoyaleData {
  pets: PetBattlePetView[];
  reveals: PetGachaRevealView[];
  camera: PetCameraView | null;
  zoneRadius: number;
  zoneCenterX: number;
  zoneCenterY: number;
  winnerId: string | null;
}

export interface BattlePetRoyaleSnapshot extends TikplayCommonState {
  game: "battle-pet-royale";
  data: BattlePetRoyaleData;
}

// ---------------------------------------------------------------------------
// MARBLE RUSH
// ---------------------------------------------------------------------------

export interface MarbleView {
  id: string;
  name: string;
  avatar: string | null;
  color: string;
  color2: string;
  progress: number;
  speed: number;
  rank: number;
  boost: boolean;
  finished: boolean;
  spin: number;
  isBot: boolean;
}

export interface MarbleEventView {
  id: string;
  kind: "bomb" | "banana" | "storm" | "lightning";
  targetId: string | null;
  x: number;
  y: number;
  bornAt: number;
  until: number;
}

export interface MarbleRushData {
  marbles: MarbleView[];
  trackIndex: number;
  trackName: string;
  trackLength: number;
  events: MarbleEventView[];
  winnerId: string | null;
  storm: boolean;
}

export interface MarbleRushSnapshot extends TikplayCommonState {
  game: "marble-rush";
  data: MarbleRushData;
}

// ---------------------------------------------------------------------------
// SHOVE THE SNOW
// ---------------------------------------------------------------------------

export const SNOW_GRID_W = 96;
export const SNOW_GRID_H = 54;
export const SNOW_TARGET = 1_000_000;

export interface SnowHelperView {
  id: string;
  kind: "penguin" | "reindeer" | "elf" | "plow" | "santa";
  name: string;
  x: number;
  y: number;
  progress: number;
  bornAt: number;
  until: number;
}

export interface SnowFloaterView {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  bornAt: number;
}

export interface ShoveTheSnowData {
  gridWidth: number;
  gridHeight: number;
  /** Độ dày tuyết 0..1 cho từng ô, hàng ngang từ trái sang phải, trên xuống dưới. */
  grid: number[];
  totalSnow: number;
  targetSnow: number;
  clearedPct: number;
  shovel: { x: number; y: number; radius: number; active: boolean; ownerName: string };
  helpers: SnowHelperView[];
  elf: { x: number; y: number; state: "hidden" | "chasing" | "stunned" | "fleeing"; until: number };
  blizzardUntil: number;
  wins: number;
  resetAt: number | null;
  saveWindowUntil: number | null;
  winResetAt: number | null;
  winSaveWindowUntil: number | null;
  frozenUntil: number;
  floaters: SnowFloaterView[];
}

export interface ShoveTheSnowSnapshot extends TikplayCommonState {
  game: "shove-the-snow";
  data: ShoveTheSnowData;
}

// ---------------------------------------------------------------------------
// Hợp nhất snapshot
// ---------------------------------------------------------------------------

export type TikplaySnapshot =
  | TankClashSnapshot
  | BloxRacersSnapshot
  | BattlePetRoyaleSnapshot
  | MarbleRushSnapshot
  | ShoveTheSnowSnapshot;

/** Thông tin chung dùng cho HUD, không cần phân biệt game. */
export const tikplayCommonOf = (snapshot: TikplaySnapshot): TikplayCommonState => snapshot;

export interface TikplayShovelInput {
  x: number;
  y: number;
  active: boolean;
  punch: boolean;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export interface TikplayGameSummary {
  id: TikplayGameId;
  name: string;
  status: TikplayStatus;
  round: number;
  viewers: number;
  entities: number;
  leader: string | null;
  sourceUrl: string;
}

export interface TikplayDashboard {
  games: TikplayGameSummary[];
  connection: "live" | "demo" | "reconnecting";
  serverTime: number;
}

/** Tên sự kiện Socket.IO riêng cho từng game - mỗi game là một kênh độc lập. */
export const TIKPLAY_EVENTS = {
  state: (game: TikplayGameId): string => `tikplay:${game}:state`,
  event: (game: TikplayGameId): string => `tikplay:${game}:event`,
  dashboard: "tikplay:dashboard",
} as const;

export interface TikplayEventMessage {
  game: TikplayGameId;
  kind: "action" | "round" | "system" | "winner" | "ignored";
  message: string;
  viewerName?: string;
  action?: string;
  ts: number;
}
