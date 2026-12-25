import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { DEFAULT_OVERLAY_CONFIG } from "@vlg/shared";
import type { BattleTheme, OverlayConfig } from "@vlg/shared";
import { api, errorMessage } from "../../lib/api";

const bool = (value: string | null, fallback: boolean): boolean => {
  if (value === null) return fallback;
  return value === "1" || value === "true";
};

const parseOverrides = (search: URLSearchParams): Partial<OverlayConfig> => {
  const out: Partial<OverlayConfig> = {};
  const theme = search.get("theme");
  if (theme === "heritage" || theme === "royal" || theme === "neon") out.theme = theme as BattleTheme;
  if (search.has("showScore")) out.showScore = bool(search.get("showScore"), true);
  if (search.has("showFeed")) out.showFeed = bool(search.get("showFeed"), true);
  if (search.has("showSpotlight")) out.showSpotlight = bool(search.get("showSpotlight"), true);
  if (search.has("transparent")) out.transparent = bool(search.get("transparent"), true);
  const animation = search.get("animation");
  if (animation === "low" || animation === "normal" || animation === "high") out.animationIntensity = animation;
  const scale = Number(search.get("scale"));
  if (Number.isFinite(scale) && scale >= 0.5 && scale <= 1.5) out.scale = scale;
  return out;
};

export interface OverlaySetup {
  token: string;
  ready: boolean;
  error: string | null;
  config: OverlayConfig;
}

/** Đọc cấu hình overlay từ URL, xác thực token và giữ trang trong suốt cho OBS. */
export const useOverlaySetup = (room: "battle" | "drill"): OverlaySetup => {
  const [search] = useSearchParams();
  const token = search.get("token") ?? "";
  const [remote, setRemote] = useState<Partial<OverlayConfig>>({});
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add("overlay-html");
    document.body.classList.add("overlay-body");
    return () => {
      document.documentElement.classList.remove("overlay-html");
      document.body.classList.remove("overlay-body");
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setError("Thiếu token overlay trong URL. Sao chép URL từ Overlay Manager.");
      setReady(true);
      return;
    }
    let alive = true;
    setReady(false);
    api
      .get<{ valid: boolean; config: OverlayConfig }>(`/overlays/validate?token=${encodeURIComponent(token)}&room=${room}`)
      .then((result) => {
        if (!alive) return;
        setRemote(result.config ?? {});
        setError(null);
        setReady(true);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(errorMessage(err));
        setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [token, room]);

  const config: OverlayConfig = {
    ...DEFAULT_OVERLAY_CONFIG,
    ...remote,
    ...parseOverrides(search),
  };

  return { token, ready, error, config };
};
