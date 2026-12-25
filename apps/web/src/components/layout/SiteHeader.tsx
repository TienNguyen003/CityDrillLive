import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, ShieldCheck, X } from "lucide-react";
import { Logo } from "../brand/Logo";
import { StatusDot } from "../ui/Misc";
import { cx } from "../../lib/cx";

const NAV = [
  { to: "/", label: "Trang chủ" },
  { to: "/detective", label: "Phá Án" },
  { to: "/admin", label: "Bảng điều khiển" },
];

export const SiteHeader = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <header
      className={cx(
        "sticky top-0 z-50 transition-all duration-300",
        scrolled ? "border-b border-white/[0.06] bg-ink-950/85 backdrop-blur-xl" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-6 px-5 md:px-8">
        <Link to="/" className="shrink-0" aria-label="VIETNAM LIVE GAMES - trang chủ">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                cx(
                  "relative rounded-lg px-3.5 py-2 text-sm font-medium transition",
                  isActive ? "text-gold-200" : "text-rice/55 hover:text-rice",
                )
              }
            >
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive && <span className="absolute inset-x-3 -bottom-0.5 h-px bg-gold-400/70" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-4 lg:flex">
          <StatusDot status="live" label="Realtime" pulse />
          <Link to="/admin" className="btn-primary btn-xs">
            <ShieldCheck className="h-3.5 w-3.5" /> Quản trị
          </Link>
        </div>
        <button
          type="button"
          className="btn-ghost lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Mở menu"
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-b border-white/[0.06] bg-ink-950/95 backdrop-blur-xl lg:hidden"
          >
            <div className="flex flex-col gap-1 px-5 py-4">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    cx("rounded-lg px-3 py-2.5 text-sm", isActive ? "bg-gold-400/10 text-gold-200" : "text-rice/60")
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
