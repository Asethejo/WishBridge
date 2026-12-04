import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { CalendarDays, BadgeCheck, Bookmark, HandHeart } from "lucide-react";
import toast from "react-hot-toast";
import { api, fmtINR } from "../lib/api";
import { useAuth } from "../App";
import { CATEGORY_LABEL, CATEGORY_EMOJI, URGENCY_LABEL, FULFILMENT_LABEL } from "../lib/constants";
import { Fairy } from "./Characters";
import type { Wish } from "../lib/types";

export default function WishCard({ wish, index = 0 }: { wish: Wish; index?: number }) {
  const { user } = useAuth();
  const isMoney = wish.fulfilment_method === "funding";
  const save = async () => {
    if (!user) return toast("Sign in to save wishes");
    try {
      await api(`/wishes/${wish.id}/save`, { method: "POST" });
      toast.success("Saved to your wishlist ⭐");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <motion.article
      initial="rest"
      animate="rest"
      whileHover="hover"
      variants={{ rest: { opacity: 1, y: 0 }, hover: { y: -6, rotate: -0.6 } }}
      transition={{ type: "spring", stiffness: 260, damping: 18, delay: index * 0.06 }}
      className="card-cute relative flex flex-col"
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -top-7 right-3 z-10"
        variants={{ rest: { opacity: 0, x: 20, y: 10 }, hover: { opacity: 1, x: 0, y: 0 } }}
        transition={{ type: "spring", stiffness: 200, damping: 14 }}
      >
        <Fairy size={62} />
      </motion.div>
      <div className="relative flex h-28 items-end overflow-hidden rounded-t-3xl bg-gradient-to-br from-brand-lavender via-white to-brand-gold/40 p-4 dark:from-brand/30 dark:to-brand-gold/20">
        <motion.span className="absolute left-4 top-3 inline-block text-3xl" aria-hidden whileHover={{ scale: 1.3, rotate: [0, -12, 12, 0] }}>
          {CATEGORY_EMOJI[wish.category] ?? "✨"}
        </motion.span>
        <span className="badge bg-white/90 text-brand">{CATEGORY_LABEL[wish.category] ?? wish.category}</span>
        {wish.is_verified && (
          <span className="badge absolute right-3 top-3 bg-emerald-100 text-emerald-800"><BadgeCheck size={14} /> Verified</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="line-clamp-2 text-lg font-extrabold leading-snug">{wish.title}</h3>
        <p className="line-clamp-2 text-sm opacity-75">{wish.description}</p>
        {isMoney ? (
          <div>
            <div className="mb-1 flex justify-between text-xs font-bold">
              <span>{fmtINR(wish.funded_minor)} of {fmtINR(wish.amount_minor)}</span>
              <span>{Math.round(wish.progress)}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-brand-lavender dark:bg-white/10">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-brand via-[#A46BD6] to-brand-gold"
                initial={{ width: 0 }} animate={{ width: `${wish.progress}%` }} transition={{ duration: 1, ease: "easeOut" }} />
            </div>
          </div>
        ) : (
          <p className="flex items-center gap-2 rounded-2xl bg-brand-lavender/50 px-3 py-2 text-sm font-bold text-brand dark:bg-white/5 dark:text-brand-lavender">
            <HandHeart size={16} /> Needs help, not money: {FULFILMENT_LABEL[wish.fulfilment_method]}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between text-xs opacity-70">
          <span>{wish.creator_name ?? "Anonymous beneficiary"} · {wish.city}</span>
          {wish.deadline && <span className="flex items-center gap-1"><CalendarDays size={14} />{wish.deadline}</span>}
        </div>
        <span className="badge self-start bg-brand-gold/25 text-brand-ink dark:text-brand-gold">{URGENCY_LABEL[wish.urgency]} urgency</span>
        <div className="flex gap-2">
          <Link to={`/wishes/${wish.id}`} className="btn-primary flex-1 !py-2">{isMoney ? "Support ✨" : "Help 🤝"}</Link>
          <button onClick={save} aria-label="Save wish" className="btn-ghost !px-3"><Bookmark size={16} /></button>
        </div>
      </div>
    </motion.article>
  );
}
