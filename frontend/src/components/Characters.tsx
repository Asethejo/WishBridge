import { motion, useReducedMotion } from "framer-motion";

/** Original fairy illustration: wings flutter, body floats, eyes blink. */
export function Fairy({ size = 120, className = "" }: { size?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.svg
      width={size}
      height={size * 1.2}
      viewBox="0 0 120 144"
      role="img"
      aria-label="Friendly fairy"
      className={className}
      animate={reduce ? undefined : { y: [0, -10, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
    >
      <defs>
        <linearGradient id="wingGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#E9DDF8" />
          <stop offset="100%" stopColor="#E7BD72" />
        </linearGradient>
      </defs>
      <motion.g style={{ transformOrigin: "60px 60px" }} animate={reduce ? undefined : { scaleX: [1, 0.5, 1] }} transition={{ duration: 0.7, repeat: Infinity }}>
        <ellipse cx="32" cy="56" rx="26" ry="34" fill="url(#wingGrad)" opacity="0.9" />
        <ellipse cx="88" cy="56" rx="26" ry="34" fill="url(#wingGrad)" opacity="0.9" />
      </motion.g>
      <ellipse cx="60" cy="42" rx="26" ry="24" fill="#7041A6" />
      <circle cx="60" cy="48" r="18" fill="#FFE0C7" />
      <path d="M41 42 Q60 20 79 42 Q68 33 60 38 Q51 33 41 42Z" fill="#7041A6" />
      <motion.ellipse cx="53" cy="49" rx="2.8" ry="3.2" fill="#24212A" style={{ transformOrigin: "53px 49px" }}
        animate={reduce ? undefined : { scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 3.5, repeat: Infinity, times: [0, 0.9, 0.94, 1] }} />
      <motion.ellipse cx="67" cy="49" rx="2.8" ry="3.2" fill="#24212A" style={{ transformOrigin: "67px 49px" }}
        animate={reduce ? undefined : { scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 3.5, repeat: Infinity, times: [0, 0.9, 0.94, 1] }} />
      <circle cx="46" cy="57" r="3.5" fill="#FF9EC4" opacity="0.7" />
      <circle cx="74" cy="57" r="3.5" fill="#FF9EC4" opacity="0.7" />
      <path d="M54 57 Q60 63 66 57" stroke="#24212A" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M42 70 Q60 62 78 70 L92 120 Q60 130 28 120 Z" fill="#E7BD72" />
      <path d="M50 78 Q60 84 70 78" stroke="#FFFFFF" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M44 78 Q28 90 36 102" stroke="#FFE0C7" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M76 78 Q92 90 84 102" stroke="#FFE0C7" strokeWidth="5" fill="none" strokeLinecap="round" />
      <line x1="84" y1="102" x2="100" y2="80" stroke="#E9A23B" strokeWidth="2.5" strokeLinecap="round" />
      <motion.path d={starPath(101, 74, 9, 4)} fill="#FFD86B"
        animate={reduce ? undefined : { scale: [1, 1.25, 1], rotate: [0, 20, 0] }}
        style={{ transformOrigin: "101px 74px" }} transition={{ duration: 1.6, repeat: Infinity }} />
      <ellipse cx="52" cy="128" rx="6" ry="3.5" fill="#FFE0C7" />
      <ellipse cx="68" cy="128" rx="6" ry="3.5" fill="#FFE0C7" />
    </motion.svg>
  );
}

/** Wishy: a friendly star mascot that bounces and blinks. */
export function Mascot({ size = 80, className = "" }: { size?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="Wishy, the wish star"
      className={className}
      animate={reduce ? undefined : { y: [0, -6, 0], rotate: [0, -4, 4, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
    >
      <defs>
        <linearGradient id="starGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE38A" />
          <stop offset="100%" stopColor="#E7BD72" />
        </linearGradient>
      </defs>
      <path d={starPath(60, 62, 52, 26)} fill="url(#starGrad)" stroke="#E9A23B" strokeWidth="2" strokeLinejoin="round" />
      <motion.ellipse cx="47" cy="60" rx="4" ry="5" fill="#24212A" style={{ transformOrigin: "47px 60px" }}
        animate={reduce ? undefined : { scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4, repeat: Infinity, times: [0, 0.92, 0.95, 1] }} />
      <motion.ellipse cx="73" cy="60" rx="4" ry="5" fill="#24212A" style={{ transformOrigin: "73px 60px" }}
        animate={reduce ? undefined : { scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4, repeat: Infinity, times: [0, 0.92, 0.95, 1] }} />
      <circle cx="40" cy="72" r="4" fill="#FF9EC4" opacity="0.7" />
      <circle cx="80" cy="72" r="4" fill="#FF9EC4" opacity="0.7" />
      <path d="M52 72 Q60 80 68 72" stroke="#24212A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </motion.svg>
  );
}

/** Builds an SVG path for a star with n points. */
export function starPath(cx: number, cy: number, outer: number, inner: number, points = 5): string {
  const parts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    parts.push(`${i === 0 ? "M" : "L"}${(cx + r * Math.cos(angle)).toFixed(1)} ${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return parts.join(" ") + " Z";
}
