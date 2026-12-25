import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cx } from "../lib/cx";

/**
 * Dựng nội dung ở kích thước thiết kế cố định (mặc định 1920x1080) rồi thu phóng
 * vừa khung chứa. Đảm bảo overlay OBS hiển thị đúng bố cục ở mọi độ phân giải.
 */
export const StageScaler = ({
  width = 1920,
  height = 1080,
  zoom = 1,
  className,
  children,
}: {
  width?: number;
  height?: number;
  zoom?: number;
  className?: string;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Đo ngay: ResizeObserver có thể chậm/không chạy ở một số môi trường
    // (headless, OBS browser source cũ) khiến overlay không bao giờ vẽ.
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setBox({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = Math.min(box.w / width, box.h / height) * zoom;
  const left = (box.w - width * scale) / 2;
  const top = (box.h - height * scale) / 2;

  return (
    <div ref={ref} className={cx("relative h-full w-full overflow-hidden", className)}>
      {box.w > 0 && (
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ width, height, transform: `translate(${left}px, ${top}px) scale(${scale})` }}
        >
          {children}
        </div>
      )}
    </div>
  );
};
