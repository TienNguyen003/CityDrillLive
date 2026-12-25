import type { TikplayGameId } from "@vlg/shared";

/**
 * Hằng số bố cục + theme HUD dùng chung cho cả HUD 2D và renderer 3D sau này.
 *
 * Toàn bộ sân khấu thiết kế ở hệ toạ độ 1920×1080 (StageScaler tự thu phóng).
 * - Game landscape: canvas full-bleed toàn bộ 1920×1080, HUD nằm ở rìa.
 * - Marble Rush (dọc 9:16): canvas 9:16 ở giữa (607.5×1080), nền tối hai bên,
 *   HUD nằm gọn trong khung dọc.
 */

export const STAGE_W = 1920;
export const STAGE_H = 1080;

/** Khung dọc 9:16 của Marble Rush (đúng tỉ lệ khi cao 1080). */
export const MARBLE_FRAME_W = 607.5;
export const MARBLE_FRAME_H = 1080;

export type HudLayout = "landscape" | "vertical";

/** Vùng an toàn (design px) mà camera/nội dung 3D phải chừa để HUD không che nhân vật chính. */
export interface HudInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface HudTheme {
  layout: HudLayout;
  /** Viền dày 3-4px của panel (màu chủ đạo). */
  border: string;
  /** Màu bevel sáng phía trên. */
  bevel: string;
  /** Nền panel đặc (không alpha). */
  panel: string;
  /** Nền header / hàng xen kẽ. */
  panelAlt: string;
  /** Nền chip / ô con / thanh track. */
  deep: string;
  /** Màu nhấn chính (tiêu đề, số liệu). */
  accent: string;
  /** Màu nhấn phụ (highlight, cảnh báo). */
  accent2: string;
  text: string;
  muted: string;
  /** Nền sân khấu chính. */
  backdrop: string;
  /** Nền tối hai bên (Marble dọc). */
  sideBackdrop: string;
}

export const HUD_THEMES: Record<TikplayGameId, HudTheme> = {
  "tank-clash": {
    layout: "landscape",
    border: "#f59e0b",
    bevel: "#fde68a",
    panel: "#0b1a10",
    panelAlt: "#12281a",
    deep: "#07110a",
    accent: "#fbbf24",
    accent2: "#22c55e",
    text: "#f5faef",
    muted: "#a3b8a5",
    backdrop: "#0b1d12",
    sideBackdrop: "#050b08",
  },
  "blox-racers": {
    layout: "landscape",
    border: "#38bdf8",
    bevel: "#bae6fd",
    panel: "#081a2b",
    panelAlt: "#0c2539",
    deep: "#05111d",
    accent: "#7dd3fc",
    accent2: "#fb923c",
    text: "#eff8ff",
    muted: "#93b8d4",
    backdrop: "#0a1526",
    sideBackdrop: "#050c16",
  },
  "battle-pet-royale": {
    layout: "landscape",
    border: "#ec4899",
    bevel: "#fbcfe8",
    panel: "#1b0c2f",
    panelAlt: "#281244",
    deep: "#11071f",
    accent: "#f472b6",
    accent2: "#c084fc",
    text: "#fdf4ff",
    muted: "#c9aede",
    backdrop: "#1a0d2e",
    sideBackdrop: "#0b0514",
  },
  "marble-rush": {
    layout: "vertical",
    border: "#8b5cf6",
    bevel: "#ddd6fe",
    panel: "#150b28",
    panelAlt: "#21123d",
    deep: "#0d061a",
    accent: "#c4b5fd",
    accent2: "#fbbf24",
    text: "#f6f2ff",
    muted: "#b3a1d6",
    backdrop: "#140b26",
    sideBackdrop: "radial-gradient(circle at 50% 28%, #2a1650 0%, #0d0719 58%, #04020a 100%)",
  },
  "shove-the-snow": {
    layout: "landscape",
    border: "#38bdf8",
    bevel: "#bae6fd",
    panel: "#071a2e",
    panelAlt: "#0b2742",
    deep: "#041120",
    accent: "#7dd3fc",
    accent2: "#ef4444",
    text: "#f2faff",
    muted: "#9cc0dc",
    backdrop: "#0b1830",
    sideBackdrop: "#050d18",
  },
};

export const GAME_LAYOUT: Record<TikplayGameId, HudLayout> = {
  "tank-clash": "landscape",
  "blox-racers": "landscape",
  "battle-pet-royale": "landscape",
  "marble-rush": "vertical",
  "shove-the-snow": "landscape",
};

/**
 * Vùng an toàn cho HUD theo từng game (đơn vị design px).
 * - Landscape: tính trên toàn sân khấu 1920×1080.
 * - Marble Rush (vertical): tính trên khung dọc 607.5×1080.
 * Renderer 3D đọc bảng này để căn camera/nội dung không bị HUD che.
 */
export const SAFE_INSETS: Record<TikplayGameId, HudInsets> = {
  "tank-clash": { top: 100, right: 404, bottom: 96, left: 360 },
  "blox-racers": { top: 100, right: 404, bottom: 96, left: 360 },
  "battle-pet-royale": { top: 100, right: 404, bottom: 96, left: 360 },
  "marble-rush": { top: 170, right: 18, bottom: 120, left: 18 },
  "shove-the-snow": { top: 236, right: 404, bottom: 96, left: 360 },
};

export const getHudTheme = (game: TikplayGameId): HudTheme => HUD_THEMES[game];

export const getSafeInsets = (game: TikplayGameId): HudInsets => SAFE_INSETS[game];

export const isVerticalGame = (game: TikplayGameId): boolean => GAME_LAYOUT[game] === "vertical";
