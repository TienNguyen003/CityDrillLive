import { useState } from "react";
import { Navigate, Outlet, Link, NavLink, useLocation } from "react-router-dom";
import {
  ChevronRight,
  CircleDot,
  ExternalLink,
  FileText,
  Gift,
  History,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MonitorPlay,
  Pickaxe,
  Plug,
  Settings,
  ShieldCheck,
  Skull,
  Swords,
  X,
  Car,
  Crosshair,
  PawPrint,
  Snowflake,
} from "lucide-react";
import { useAdminAuth } from "../../lib/adminAuth";
import { AdminAuthProvider } from "../../lib/adminAuth";
import { Logo } from "../../components/brand/Logo";
import { StatusDot } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";

const NAV_GROUPS = [
  {
    label: "Tổng quan",
    items: [{ to: "/admin", label: "Bảng điều khiển", icon: LayoutDashboard, end: true }],
  },
  {
    label: "Trò chơi",
    items: [
      { to: "/admin/battle", label: "Vietnam Battle", icon: Swords },
      { to: "/admin/drill", label: "Deep Drill", icon: Pickaxe },
      { to: "/admin/hub", label: "Game Hub", icon: Skull },
      { to: "/admin/spin", label: "Spin Clash", icon: CircleDot },
      { to: "/admin/miniworld", label: "Mini World", icon: Map },
      { to: "/admin/detective", label: "Detective Case Room", icon: FileText },
    ],
  },
  {
    label: "TikPlay Arcade",
    items: [
      { to: "/admin/tank-clash", label: "Tank Clash", icon: Crosshair },
      { to: "/admin/blox-racers", label: "Blox Racers", icon: Car },
      { to: "/admin/battle-pet-royale", label: "Battle Pet Royale", icon: PawPrint },
      { to: "/admin/marble-rush", label: "Marble Rush", icon: CircleDot },
      { to: "/admin/shove-the-snow", label: "Shove the Snow", icon: Snowflake },
    ],
  },
  {
    label: "Nội dung",
    items: [
      { to: "/admin/provinces", label: "Quản lý tỉnh thành", icon: Map },
      { to: "/admin/content", label: "Thư viện nội dung", icon: FileText },
      { to: "/admin/gifts", label: "Quà tặng & mapping", icon: Gift },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      { to: "/admin/connections", label: "Kết nối livestream", icon: Plug },
      { to: "/admin/overlays", label: "Quản lý overlay", icon: MonitorPlay },
      { to: "/admin/history", label: "Lịch sử & nhật ký", icon: History },
      { to: "/admin/settings", label: "Cài đặt", icon: Settings },
    ],
  },
];

const TITLES: Record<string, string> = {
  "/admin": "Bảng điều khiển",
  "/admin/battle": "Vietnam Battle - điều khiển",
  "/admin/provinces": "Quản lý tỉnh thành",
  "/admin/content": "Thư viện nội dung",
  "/admin/gifts": "Quà tặng & mapping",
  "/admin/drill": "Deep Drill - điều khiển",
  "/admin/hub": "Game Hub - điều khiển",
  "/admin/spin": "Spin Clash - điều khiển",
  "/admin/miniworld": "Mini World - điều khiển",
  "/admin/detective": "Detective Case Room - quản trị vụ án",
  "/admin/tank-clash": "Tank Clash - điều khiển",
  "/admin/blox-racers": "Blox Racers - điều khiển",
  "/admin/battle-pet-royale": "Battle Pet Royale - điều khiển",
  "/admin/marble-rush": "Marble Rush - điều khiển",
  "/admin/shove-the-snow": "Shove the Snow - điều khiển",
  "/admin/connections": "Kết nối livestream",
  "/admin/overlays": "Quản lý overlay",
  "/admin/history": "Lịch sử & nhật ký",
  "/admin/settings": "Cài đặt hệ thống",
};

const AdminShell = () => {
  const { user, loading, logout } = useAdminAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading) {
    return (
      <div className="app-bg flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-gold-400/25 border-t-gold-400" />
          <p className="text-xs uppercase tracking-[0.24em] text-rice/35">Đang xác thực phiên...</p>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center justify-between px-5">
        <Link to="/admin" onClick={() => setMobileOpen(false)}>
          <Logo />
        </Link>
        <button type="button" className="btn-ghost btn-xs lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Đóng menu">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mx-5 flex items-center gap-2 rounded-xl border border-jade-400/20 bg-jade-500/[0.06] px-3 py-2">
        <StatusDot status="online" label="Máy chủ hoạt động" pulse />
      </div>
      <nav className="scroll-thin mt-4 flex-1 px-3 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="mb-1.5 px-3 text-[9px] font-bold uppercase tracking-[0.28em] text-rice/25">{group.label}</p>
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={"end" in item ? item.end : false}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cx(
                    "group mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition",
                    isActive
                      ? "border border-gold-400/20 bg-gold-400/[0.08] text-gold-200"
                      : "border border-transparent text-rice/50 hover:bg-white/[0.03] hover:text-rice/85",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon className={cx("h-4 w-4 shrink-0", isActive ? "text-gold-300" : "text-rice/35 group-hover:text-rice/70")} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {isActive && <ChevronRight className="h-3.5 w-3.5 text-gold-300/70" />}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-white/[0.06] p-4">
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-950/50 px-3 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-400/15 text-xs font-bold text-gold-200">
            {(user.displayName ?? user.username).slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-rice/85">{user.displayName ?? user.username}</p>
            <p className="text-[10px] uppercase tracking-wider text-rice/30">{user.role}</p>
          </div>
          <button type="button" onClick={() => void logout()} className="btn-ghost btn-xs" title="Đăng xuất" aria-label="Đăng xuất">
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
        <Link to="/" className="mt-2 flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] text-rice/35 transition hover:text-gold-200">
          <ExternalLink className="h-3 w-3" /> Xem trang công khai
        </Link>
      </div>
    </div>
  );

  return (
    <div className="app-bg grain min-h-screen">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 border-r border-white/[0.06] bg-ink-950/70 backdrop-blur-xl lg:block">
          {sidebar}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-[80] lg:hidden">
            <button type="button" aria-label="Đóng menu" className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-[280px] border-r border-white/10 bg-ink-900">{sidebar}</div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex h-[64px] items-center justify-between gap-4 border-b border-white/[0.06] bg-ink-950/80 px-4 backdrop-blur-xl md:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" className="btn-ghost btn-xs lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Mở menu">
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-xs text-rice/35">
                <ShieldCheck className="h-3.5 w-3.5 text-gold-400/70" />
                <span className="hidden sm:inline">Quản trị</span>
                <ChevronRight className="hidden h-3 w-3 sm:block" />
                <span className="truncate font-medium text-rice/70">{TITLES[location.pathname] ?? "Điều khiển"}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <StatusDot status="online" label="Realtime" pulse />
              <span className="hidden rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[10px] uppercase tracking-wider text-rice/35 sm:inline">
                v1.0
              </span>
            </div>
          </header>
          <main className="min-w-0 flex-1 px-4 py-6 md:px-7 md:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};

export const AdminLayout = () => (
  <AdminAuthProvider>
    <AdminShell />
  </AdminAuthProvider>
);
