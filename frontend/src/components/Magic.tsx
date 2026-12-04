import { motion, useReducedMotion } from "framer-motion";

const SPARKS = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 97,
  top: (i * 53) % 91,
  delay: (i % 6) * 0.4,
  size: 10 + (i % 4) * 4,
  color: i % 3 === 0 ? "#E7BD72" : i % 3 === 1 ? "#FFFFFF" : "#E9DDF8",
}));

/** Twinkling sparkles for hero sections. Static when reduced motion is on. */
export function MagicBackground() {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {SPARKS.map((s, i) => (
        <motion.span
          key={i}
          className="absolute select-none"
          style={{ left: `${s.left}%`, top: `${s.top}%`, fontSize: s.size, color: s.color }}
          animate={reduce ? undefined : { opacity: [0.2, 1, 0.2], scale: [0.8, 1.2, 0.8], rotate: [0, 45, 0] }}
          transition={{ duration: 3 + (i % 3), repeat: Infinity, delay: s.delay, ease: "easeInOut" }}
        >
          ✦
        </motion.span>
      ))}
      <motion.div className="absolute -left-10 top-10 h-40 w-40 rounded-full bg-brand-gold/20 blur-2xl"
        animate={reduce ? undefined : { x: [0, 30, 0], y: [0, 20, 0] }} transition={{ duration: 8, repeat: Infinity }} />
      <motion.div className="absolute bottom-0 right-10 h-56 w-56 rounded-full bg-white/10 blur-3xl"
        animate={reduce ? undefined : { x: [0, -25, 0], y: [0, -15, 0] }} transition={{ duration: 10, repeat: Infinity }} />
    </div>
  );
}
