import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, ShieldCheck, User } from "lucide-react";
import { api, errorMessage } from "../../lib/api";
import { Logo } from "../../components/brand/Logo";
import { ProvinceCrest } from "../../game/province/ProvinceArt";
import { getProvince } from "@vlg/province-data";

interface MeResponse {
  user: { id: string; username: string; role: string } | null;
}

export const AdminLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/admin";
  const [checking, setChecking] = useState(true);
  const [already, setAlready] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .get<MeResponse>("/auth/me")
      .then((data) => {
        if (alive) setAlready(!!data.user);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setChecking(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/login", { username, password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="app-bg flex min-h-screen items-center justify-center">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-gold-400/25 border-t-gold-400" />
      </div>
    );
  }
  if (already) return <Navigate to="/admin" replace />;

  const crest = getProvince("ha-noi");
  const crest2 = getProvince("thua-thien-hue");

  return (
    <div className="app-bg grain grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] p-12 lg:flex">
        <div className="pointer-events-none absolute inset-0">
          <div className="drum-rings absolute -left-40 top-1/2 h-[900px] w-[900px] -translate-y-1/2 rounded-full opacity-40" />
          <div className="absolute right-0 top-1/4 h-[420px] w-[420px] rounded-full bg-radial-gold blur-3xl" />
          <div className="absolute bottom-0 left-1/4 h-[380px] w-[380px] rounded-full bg-radial-red blur-3xl" />
        </div>
        <div className="relative">
          <Logo />
        </div>
        <div className="relative">
          <p className="eyebrow mb-4">Trung tâm điều hành</p>
          <h1 className="heading-display max-w-md text-5xl leading-[1.08] text-gradient-rice">
            Điều khiển mọi sân khấu từ một nơi.
          </h1>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-rice/45">
            Vietnam Battle, Deep Drill, kết nối livestream và overlay OBS - tất cả được vận hành trên cùng một máy chủ có thẩm quyền.
          </p>
          <div className="mt-10 flex items-center gap-3">
            {crest && <ProvinceCrest province={crest} className="h-16 w-16" showName={false} />}
            {crest2 && <ProvinceCrest province={crest2} className="h-14 w-14 opacity-80" showName={false} />}
            <div className="ml-2">
              <p className="text-2xl font-bold text-rice/85">63</p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-rice/35">đơn vị hành chính lịch sử</p>
            </div>
          </div>
        </div>
        <p className="relative text-[10px] uppercase tracking-[0.26em] text-rice/25">
          Hệ thống có xác thực · Phân quyền · Nhật ký thao tác
        </p>
      </div>

      <div className="relative flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="btn-ghost btn-xs mb-8 -ml-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Về trang chủ
          </Link>
          <div className="panel-gold p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-400/10">
                <ShieldCheck className="h-5 w-5 text-gold-300" />
              </span>
              <div>
                <p className="eyebrow !mb-0.5">Khu vực quản trị</p>
                <h2 className="font-display text-xl font-semibold text-rice">Đăng nhập</h2>
              </div>
            </div>

            <form onSubmit={(e) => void submit(e)} className="mt-7 space-y-4">
              <label className="block">
                <span className="label">Tên đăng nhập</span>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rice/25" />
                  <input
                    className="input pl-10"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    placeholder="admin"
                    required
                    autoFocus
                  />
                </div>
              </label>
              <label className="block">
                <span className="label">Mật khẩu</span>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rice/25" />
                  <input
                    className="input px-10"
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-rice/30 transition hover:text-rice/70"
                    aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </label>

              {error && (
                <p role="alert" className="rounded-lg border border-lacquer-500/30 bg-lacquer-600/10 px-3 py-2 text-xs text-lacquer-300">
                  {error}
                </p>
              )}

              <button type="submit" className="btn-primary w-full" disabled={busy}>
                {busy ? "Đang kiểm tra..." : "Vào bảng điều khiển"}
              </button>
            </form>

            <div className="mt-6 border-t border-white/[0.06] pt-4">
              <p className="text-[10px] leading-relaxed text-rice/25">
                Phiên đăng nhập dùng cookie HttpOnly. Tài khoản khởi tạo được cấu hình qua biến môi trường ADMIN_USERNAME / ADMIN_PASSWORD.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
