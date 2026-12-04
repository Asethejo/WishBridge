import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, HandHeart, ShieldCheck, Pencil, Heart } from "lucide-react";
import { api } from "../lib/api";
import WishCard from "../components/WishCard";
import { Counter, Skeleton, StatCard, BouncyWords } from "../components/UI";
import { Fairy, Mascot } from "../components/Characters";
import { MagicBackground } from "../components/Magic";
import type { Wish } from "../lib/types";

type Stats = { users: number; verified_wishes: number; fulfilled_wishes: number; simulated_support_minor: number; label: string };

const STEPS = [
  { icon: Pencil, title: "Share a wish privately", text: "Describe a need or dream. You choose whether your name is shown.", color: "bg-pink-100 text-pink-600" },
  { icon: ShieldCheck, title: "Verified with care", text: "Our team reviews every wish before supporters can see it.", color: "bg-emerald-100 text-emerald-700" },
  { icon: HandHeart, title: "An angel steps in", text: "Support with money, or with a referral, a resume review, or mentoring.", color: "bg-amber-100 text-amber-700" },
];

export default function Landing() {
  const stats = useQuery({ queryKey: ["stats"], queryFn: () => api<Stats>("/stats/public") });
  const featured = useQuery({ queryKey: ["featured"], queryFn: () => api<{ items: Wish[] }>("/wishes?sort=recent&limit=3") });

  return (
    <div className="space-y-20">
      <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-brand via-[#8A4FC4] to-[#4A2A73] px-6 py-14 text-white md:px-14 md:py-24">
        <MagicBackground />
        <div className="relative grid items-center gap-10 md:grid-cols-2">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <motion.p className="badge bg-white/15 px-3 py-1 text-sm text-brand-gold" animate={{ y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 2.5 }}>
              <Sparkles size={14} /> Where wishes find their angels
            </motion.p>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight md:text-6xl">
              <BouncyWords text="One person has a wish." />
              <span className="mt-2 block text-gradient">
                <BouncyWords text="Another can make it come true ✨" />
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-white/85">
              Share a dream or an essential need, or discover verified wishes and help make them real. Anonymously, if you prefer.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/discover" className="btn-primary !bg-white !text-brand">Discover wishes 🌟</Link>
              <Link to="/login?mode=register" className="btn-ghost !border-white/40 !bg-white/10 !text-white hover:!bg-white/20">Make a wish 💫</Link>
            </div>
          </motion.div>

          <div className="relative mx-auto flex h-80 w-full max-w-md items-center justify-center md:h-[26rem]">
            <motion.div className="absolute inset-10 rounded-full bg-white/10 blur-2xl" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 4, repeat: Infinity }} />
            <Fairy size={200} />
            <motion.div className="absolute left-2 top-6" animate={{ x: [0, 12, 0], y: [0, -8, 0] }} transition={{ duration: 5, repeat: Infinity }}>
              <Fairy size={86} />
            </motion.div>
            <motion.div className="absolute bottom-6 right-4" animate={{ x: [0, -10, 0] }} transition={{ duration: 4, repeat: Infinity }}>
              <Mascot size={78} />
            </motion.div>
            <motion.span className="absolute right-10 top-4 text-3xl" animate={{ rotate: 360 }} transition={{ duration: 8, repeat: Infinity, ease: "linear" }}>🌙</motion.span>
          </div>
        </div>
      </section>

      <section aria-label="Platform statistics" className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Members" icon={<Heart size={16} />} value={<Counter value={stats.data?.users ?? 0} />} />
        <StatCard label="Verified wishes" icon={<ShieldCheck size={16} />} value={<Counter value={stats.data?.verified_wishes ?? 0} />} />
        <StatCard label="Wishes fulfilled" icon={<Sparkles size={16} />} value={<Counter value={stats.data?.fulfilled_wishes ?? 0} />} />
        <StatCard label="Simulated support" icon={<HandHeart size={16} />}
          value={<>₹<Counter value={Math.round((stats.data?.simulated_support_minor ?? 0) / 100)} /></>}
          hint="Demo mode, not real donations" />
      </section>

      <section>
        <h2 className="mb-6 text-center text-2xl font-extrabold md:text-3xl">How wishes come true 🪄</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <motion.div key={s.title} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              transition={{ delay: i * 0.12 }} whileHover={{ y: -8, rotate: i % 2 ? 1 : -1 }} className="card-cute p-6 text-center">
              <motion.div className={`mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl ${s.color}`}
                animate={{ y: [0, -6, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.3 }}>
                <s.icon size={28} />
              </motion.div>
              <h3 className="text-lg font-extrabold">{s.title}</h3>
              <p className="mt-2 text-sm opacity-75">{s.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-extrabold md:text-3xl">Fresh wishes ✨</h2>
          <Link to="/discover" className="text-sm font-bold text-brand hover:underline">See all →</Link>
        </div>
        {featured.isLoading ? (
          <div className="grid gap-5 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-80" />)}</div>
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            {featured.data?.items.map((w, i) => <WishCard key={w.id} wish={w} index={i} />)}
          </div>
        )}
      </section>
    </div>
  );
}
