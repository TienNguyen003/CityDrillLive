/**
 * Bộ dữ liệu 63 đơn vị hành chính cấp tỉnh của Việt Nam TRƯỚC khi sáp nhập 2025
 * (58 tỉnh + 5 thành phố trực thuộc trung ương). Đây là dữ liệu lịch sử, được lưu
 * độc lập với địa giới hành chính hiện hành (34 đơn vị từ 2025).
 */

export type ProvinceType = "province" | "city";

export type VietnameseRegion =
  | "Tây Bắc Bộ"
  | "Đông Bắc Bộ"
  | "Đồng bằng sông Hồng"
  | "Bắc Trung Bộ"
  | "Duyên hải Nam Trung Bộ"
  | "Tây Nguyên"
  | "Đông Nam Bộ"
  | "Đồng bằng sông Cửu Long";

export type HistoricalRegion = "Bắc Bộ" | "Trung Bộ" | "Nam Bộ";

export type ProvinceMotif =
  | "lake"
  | "mountain"
  | "beach"
  | "delta"
  | "temple"
  | "cave"
  | "forest"
  | "city"
  | "river"
  | "island"
  | "port"
  | "waterfall"
  | "highland"
  | "pagoda";

export type ProvinceMediaType = "landmark" | "food" | "culture" | "festival" | "specialty" | "hero";

/** Ảnh minh hoạ gắn với một mục nội dung của tỉnh (địa danh, món ăn...). */
export interface ProvinceMediaItem {
  /** Khớp chính xác với một mục trong landmarks / local_foods / culture / festivals. */
  label: string;
  type: ProvinceMediaType;
  url: string;
  /** Tác giả hoặc nguồn ảnh - hiển thị cùng ảnh để đảm bảo ghi công. */
  credit: string;
  license: string;
  /** Trang nguồn (ví dụ tệp Wikimedia Commons). */
  source?: string;
}

export interface Province {
  id: string;
  name: string;
  type: ProvinceType;
  region: VietnameseRegion;
  historical_region: HistoricalRegion;
  short_description: string;
  primary_color: string;
  secondary_color: string;
  hero_image: string | null;
  thumbnail: string | null;
  landmarks: string[];
  local_foods: string[];
  /** Đặc sản địa phương - mặc định lấy theo local_foods nếu chưa cấu hình. */
  specialties?: string[];
  culture: string[];
  festivals: string[];
  slogans: string[];
  /** Từ khoá hỗ trợ khi khán giả bình luận ủng hộ tỉnh trong Vietnam Battle. */
  aliases: string[];
  motif: ProvinceMotif;
  background_music?: string | null;
  victory_effect: string;
  supporter_effect: string;
  /** Ảnh minh hoạ do quản trị viên quản lý (không nằm trong bộ dữ liệu gốc). */
  media?: ProvinceMediaItem[];
}

export const REGION_ORDER: VietnameseRegion[] = [
  "Tây Bắc Bộ",
  "Đông Bắc Bộ",
  "Đồng bằng sông Hồng",
  "Bắc Trung Bộ",
  "Duyên hải Nam Trung Bộ",
  "Tây Nguyên",
  "Đông Nam Bộ",
  "Đồng bằng sông Cửu Long",
];

export const REGION_SHORT: Record<VietnameseRegion, string> = {
  "Tây Bắc Bộ": "Tây Bắc",
  "Đông Bắc Bộ": "Đông Bắc",
  "Đồng bằng sông Hồng": "ĐB sông Hồng",
  "Bắc Trung Bộ": "Bắc Trung Bộ",
  "Duyên hải Nam Trung Bộ": "Nam Trung Bộ",
  "Tây Nguyên": "Tây Nguyên",
  "Đông Nam Bộ": "Đông Nam Bộ",
  "Đồng bằng sông Cửu Long": "ĐB sông Cửu Long",
};
