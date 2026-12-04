import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Mascot, Fairy } from "./Characters";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-3xl bg-brand-lavender/60 dark:bg-white/10 ${className}`} />;
}

export function EmptyState({ title, text, icon, children, character = "fairy" }: {
  title: string; text: string; icon?: ReactNode; children?: ReactNode; character?: "fairy" | "star" | "none";
}) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card-cute grid place-items-center gap-3 p-10 text-center">
      {icon ?? (character === "fairy" ? <Fairy size={110} /> : character === "star" ? <Mascot size={90} /> : null)}
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="max-w-sm text-sm opacity-70">{text}</p>
      {children}
    </motion.div>
  );
}

/** Words that bounce in one by one and wiggle on hover. */
export function BouncyWords({ text, className = "" }: { text: string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={className}>
      {text.split(" ").map((word, i) => (
        <motion.span
          key={`${word}-${i}`}
          className="inline-block"
          style={{ marginRight: "0.3em" }}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : i * 0.08, type: "spring", stiffness: 300, damping: 14 }}
          whileHover={reduce ? undefined : { y: -4, rotate: -3 }}
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}

export function Counter({ value }: { value: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setN(value);
      return;
    }
    const start = performance.now();
    const duration = 1200;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - start) / duration, 1);
      setN(Math.round(value * p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{n.toLocaleString("en-IN")}</>;
}

export function StatCard({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode }) {
  return (
    <motion.div whileHover={{ y: -4, rotate: -1 }} className="card-cute p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium opacity-70">{label}</p>
        {icon && <span className="grid h-9 w-9 place-items-center rounded-2xl bg-brand-lavender text-brand">{icon}</span>}
      </div>
      <p className="mt-2 text-3xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs opacity-60">{hint}</p>}
    </motion.div>
  );
}
