import type { CSSProperties } from "react";

export type DetectiveCaseLike = any;

/**
 * Bìa hồ sơ "dossier" cho các trang công khai.
 * Nếu admin tải ảnh bìa (cover_image), sẽ dùng ảnh; ngược lại dùng bố cục typographic
 * theo đúng palette Detective Noir, giữ được nhận diện chung mà không hardcode nội dung.
 */
export const DossierCover = ({ case: c, variant = "card", className = "" }: { case: DetectiveCaseLike; variant?: "card" | "hero" | "wide"; className?: string }) => {
  if (c?.cover_image) {
    return (
      <div className={`relative overflow-hidden bg-[#10151D] ${className}`}>
        <img src={c.cover_image} alt={c.title ?? "Bìa hồ sơ"} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#10151D]/90 via-transparent to-transparent" />
      </div>
    );
  }

  const height = variant === "hero" ? "h-72" : variant === "wide" ? "h-56" : "h-40";
  const withHeight = !className || !/h-/.test(className);
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-[#1B2531] via-[#10151D] to-[#0c1118] ${withHeight ? height : ""} ${className}`}>
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(rgba(198,163,106,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(198,163,106,0.35) 1px, transparent 1px)", backgroundSize: "28px 28px" }} />
      <div className="absolute inset-0 opacity-[0.35]" style={{ backgroundImage: "radial-gradient(circle at 25% 20%, rgba(198,163,106,0.18) 0, transparent 42%), radial-gradient(circle at 75% 80%, rgba(135,147,162,0.14) 0, transparent 42%)" }} />
      <div className="absolute left-4 top-4 flex items-center gap-2">
        <span className="rounded border border-[#354150] bg-[#10151D]/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C6A36A]">HỒ SƠ VỤ ÁN SỐ {c?.code ?? ""}</span>
      </div>
      <div className="absolute bottom-4 left-4 right-4">
        <p className="text-[10px] uppercase tracking-[0.28em] text-[#8793A2]">THE CASE ROOM</p>
        <p className="mt-1 font-display text-lg font-semibold text-[#E8E1D5] line-clamp-1">{c?.title ?? "Vụ án"}</p>
        <p className="mt-1 text-[11px] text-[#8793A2]">{c?.location ? `${c.location} · ` : ""}{c?.time_label ?? ""}</p>
      </div>
      <div className="absolute right-4 top-4 rounded border border-[#354150] bg-[#C6A36A]/10 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#C6A36A]">Nghiêm phong</div>
    </div>
  );
};
