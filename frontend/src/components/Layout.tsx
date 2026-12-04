import { useEffect, useState } from "react";
import { Outlet, Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun, LogOut, FlaskConical, Sparkles } from "lucide-react";
import { useAuth } from "../App";
import { api } from "../lib/api";
import { Mascot } from "./Characters";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dark, setDark] = useState(() => localStorage.getItem("wb_theme") === "dark");
  const meta = useQuery({ queryKey: ["meta"], queryFn: () => api<{ demo_mode: boolean }>("/meta"), staleTime: Infinity });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("wb_theme", dark ? "dark" : "light");
  }, [dark]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `relative rounded-full px-3 py-1.5 text-sm font-bold transition hover:bg-brand-lavender/60 hover:text-brand ${isActive ? "bg-brand-lavender text-brand" : "opacity-70"}`;
  const canCreate = user?.role === "creator" || user?.role === "both";

  return (
    <div className="min-h-screen">
      {meta.data?.demo_mode && (
        <motion.div initial={{ y: -40 }} animate={{ y: 0 }} className="bg-brand-gold/30 px-4 py-2 text-center text-sm font-bold text-brand-ink dark:text-brand-gold">
          <FlaskConical size={14} className="mr-1 inline" />
          Demo mode: contributions are simulated and no real money moves.
        </motion.div>
      )}
      <header className="sticky top-0 z-40 border-b border-black/5 bg-white/75 backdrop-blur-xl dark:border-white/10 dark:bg-[#1A1820]/75">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="group flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <Mascot size={44} />
            <span className="text-gradient-brand">WishBridge</span>
            <motion.span className="hidden sm:inline" animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: "linear" }}>
              <Sparkles size={14} className="text-brand-gold" />
            </motion.span>
          </Link>
          <nav className="hidden items-center gap-2 md:flex" aria-label="Main">
            <NavLink to="/discover" className={linkClass}>Discover</NavLink>
            {user && <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>}
            {canCreate && <NavLink to="/create" className={linkClass}>Make a wish</NavLink>}
            {user?.role === "admin" && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
          </nav>
          <div className="flex items-center gap-2">
            <motion.button whileTap={{ rotate: 180, scale: 0.8 }} aria-label="Toggle dark mode" onClick={() => setDark((d) => !d)} className="rounded-2xl p-2 hover:bg-brand-lavender/50">
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </motion.button>
            {user ? (
              <button className="btn-ghost" onClick={() => { logout(); navigate("/"); }}><LogOut size={16} /> Sign out</button>
            ) : (
              <Link to="/login" className="btn-primary">Sign in</Link>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <AnimatePresence mode="wait">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-4 px-4 pb-10 pt-4 text-sm opacity-70">
        <Link to="/privacy" className="font-semibold hover:text-brand">Privacy</Link>
        <Link to="/terms" className="font-semibold hover:text-brand">Terms</Link>
        <span>Made with ✨ · WishBridge</span>
      </footer>
    </div>
  );
}
