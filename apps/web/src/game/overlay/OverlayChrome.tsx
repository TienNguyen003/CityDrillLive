import { AlertTriangle } from "lucide-react";

export const OverlayError = ({ message }: { message: string }) => (
  <div className="overlay-stage flex items-center justify-center p-6">
    <div className="max-w-md rounded-2xl border border-lacquer-500/40 bg-ink-950/90 px-6 py-5 text-center backdrop-blur">
      <AlertTriangle className="mx-auto h-7 w-7 text-lacquer-400" />
      <p className="mt-3 text-sm font-semibold text-rice">Không thể mở overlay</p>
      <p className="mt-1 text-xs leading-relaxed text-rice/45">{message}</p>
      <p className="mt-3 text-[10px] uppercase tracking-[0.2em] text-rice/25">Kiểm tra token trong Overlay Manager</p>
    </div>
  </div>
);

export const OverlayLoading = () => (
  <div className="overlay-stage flex items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold-400/25 border-t-gold-400" />
  </div>
);
