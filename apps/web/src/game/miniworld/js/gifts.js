// Gift catalog shared by the mock gift picker and the VFX engine.
// `apiName` is the canonical name sent to /api/gift and recognized by the backend catalog.
// `price` (coins) also drives the backend tier thresholds: <10 small, >=10 medium, >=100 large.
export const GIFT_CATALOG = [
  {
    key: 'rose', apiName: 'Rose', label: 'Hoa hồng', icon: '🌹', price: 1, tier: 'small', mapWide: false,
    desc: 'Cánh hoa hồng bay + lấp lánh',
    aliases: ['rose', 'hoa hồng', 'hoa hong', 'flower'],
  },
  {
    key: 'icecream', apiName: 'Ice Cream', label: 'Kem', icon: '🍦', price: 5, tier: 'small', mapWide: false,
    desc: 'Bão tuyết băng giá + hoa tuyết',
    aliases: ['ice cream', 'icecream', 'ice_cream', 'kem', 'kem que', 'snow'],
  },
  {
    key: 'fireworks', apiName: 'Fireworks', label: 'Pháo hoa', icon: '🎆', price: 25, tier: 'medium', mapWide: false,
    desc: 'Nhiều đợt pháo hoa rực rỡ trên trời',
    aliases: ['fireworks', 'firework', 'pháo hoa', 'phao hoa'],
  },
  {
    key: 'rainbow', apiName: 'Rainbow', label: 'Cầu vồng', icon: '🌈', price: 60, tier: 'medium', mapWide: false,
    desc: 'Cầu vồng 7 sắc + mưa sắc màu',
    aliases: ['rainbow', 'cầu vồng', 'cau vong'],
  },
  {
    key: 'luckycat', apiName: 'Lucky Cat', label: 'Mèo may mắn', icon: '🐱', price: 100, tier: 'large', mapWide: false,
    desc: 'Mưa đồng xu vàng + lấp lánh may mắn',
    aliases: ['lucky cat', 'luckycat', 'lucky_cat', 'mèo may mắn', 'meo may man', 'mèo thần tài', 'meo than tai'],
  },
  {
    key: 'ufo', apiName: 'UFO', label: 'Đĩa bay', icon: '🛸', price: 200, tier: 'large', mapWide: true,
    desc: 'Đĩa bay bay ngang + quét sáng toàn map',
    aliases: ['ufo', 'đĩa bay', 'dia bay', 'flying saucer'],
  },
  {
    key: 'meteor', apiName: 'Meteor', label: 'Thiên thạch', icon: '☄️', price: 350, tier: 'large', mapWide: true,
    desc: 'Mưa thiên thạch + chấn động toàn map',
    aliases: ['meteor', 'thiên thạch', 'thien thach', 'sao băng', 'sao bang', 'meteor shower'],
  },
  {
    key: 'dragon', apiName: 'Dragon', label: 'Rồng lửa', icon: '🐉', price: 500, tier: 'large', mapWide: true,
    desc: 'Rồng lửa uốn lượn + bão lửa toàn map',
    aliases: ['dragon', 'rồng lửa', 'rong lua', 'rồng', 'rong', 'fire dragon'],
  },
];

export function normalizeGiftName(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const GIFT_BY_KEY = new Map();
const GIFT_BY_ALIAS = new Map();
for (const def of GIFT_CATALOG) {
  GIFT_BY_KEY.set(def.key, def);
  const names = [def.key, def.apiName, def.label, ...(def.aliases || [])];
  for (const n of names) {
    const norm = normalizeGiftName(n);
    if (norm) GIFT_BY_ALIAS.set(norm, def);
  }
}

export function giftKeyFromName(name) {
  const def = GIFT_BY_ALIAS.get(normalizeGiftName(name));
  return def ? def.key : null;
}

export function getGiftDef(key) {
  return GIFT_BY_KEY.get(key) || GIFT_BY_ALIAS.get(normalizeGiftName(key)) || null;
}

export const GIFT_TIER_LABEL = { small: 'nhỏ', medium: 'vừa', large: 'lớn' };
