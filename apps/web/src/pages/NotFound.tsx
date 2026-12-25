import { Link } from "react-router-dom";
import { Compass, Home } from "lucide-react";
import { LogoMark } from "../components/brand/Logo";

export const NotFoundPage = () => (
  <div className="app-bg grain flex min-h-[70vh] items-center justify-center px-5 py-24">
    <div className="panel-gold relative w-full max-w-lg overflow-hidden p-10 text-center">
      <div className="drum-rings pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-gold-400/10" />
      <LogoMark className="mx-auto h-14 w-14" />
      <p className="mt-6 font-display text-6xl font-semibold text-gradient-gold">404</p>
      <h1 className="mt-2 font-display text-xl font-semibold text-rice">Trang này không tồn tại</h1>
      <p className="mt-2 text-sm leading-relaxed text-rice/40">
        Đường dẫn có thể đã bị đổi, hoặc bạn gõ nhầm. Hãy quay về sân khấu chính.
      </p>
      <div className="mt-7 flex justify-center gap-2">
        <Link to="/" className="btn-primary">
          <Home className="h-4 w-4" /> Trang chủ
        </Link>
        <Link to="/battle" className="btn-secondary">
          <Compass className="h-4 w-4" /> Vietnam Battle
        </Link>
      </div>
    </div>
  </div>
);
