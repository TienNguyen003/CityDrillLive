import { Link } from "react-router-dom";
import { Logo } from "../brand/Logo";

export const SiteFooter = () => (
  <footer className="relative mt-24 border-t border-white/[0.06]">
    <div className="mx-auto max-w-7xl px-5 py-14 md:px-8">
      <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-rice/45">
            Nền tảng game livestream tương tác đậm chất Việt Nam. Hai tựa game, một hệ thống realtime, một trung tâm điều khiển.
          </p>
          <p className="mt-5 text-[11px] leading-relaxed text-rice/25">
            Dữ liệu địa danh phản ánh 63 đơn vị hành chính cấp tỉnh trước sáp nhập 2025 và được lưu trữ lịch sử độc lập.
          </p>
        </div>
        <FooterCol
          title="Trò chơi"
          links={[
            { to: "/battle", label: "Vietnam Battle" },
            { to: "/drill", label: "Deep Drill" },
          ]}
        />
        <FooterCol
          title="Vận hành"
          links={[
            { to: "/admin", label: "Bảng điều khiển" },
            { to: "/admin/overlays", label: "Overlay OBS" },
            { to: "/admin/connections", label: "Kết nối livestream" },
          ]}
        />
        <div>
          <p className="eyebrow mb-4">Nguồn hình ảnh</p>
          <ul className="space-y-2 text-sm text-rice/45">
            <li>Đồ hoạ gốc: SVG &amp; canvas thủ công</li>
            <li>Biểu tượng: Lucide (ISC)</li>
            <li>Phông chữ: Be Vietnam Pro, Lora</li>
          </ul>
        </div>
      </div>
      <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/[0.05] pt-6 text-[11px] text-rice/25 md:flex-row md:items-center">
        <p>© {new Date().getFullYear()} VIETNAM LIVE GAMES - Sản phẩm trình diễn quy mô thương mại.</p>
        <p className="tracking-[0.2em]">VIỆT NAM · REALTIME · LIVE GAMES</p>
      </div>
    </div>
  </footer>
);

const FooterCol = ({ title, links }: { title: string; links: Array<{ to: string; label: string }> }) => (
  <div>
    <p className="eyebrow mb-4">{title}</p>
    <ul className="space-y-2.5">
      {links.map((link) => (
        <li key={link.to}>
          <Link to={link.to} className="text-sm text-rice/45 transition hover:text-gold-200">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  </div>
);
