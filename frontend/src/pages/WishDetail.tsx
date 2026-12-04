import { celebrate } from "../lib/celebrate";
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CalendarDays, Bookmark, Sparkles, HandHeart, ShieldAlert } from "lucide-react";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import { api, fmtINR } from "../lib/api";
import { useAuth } from "../App";
import { CATEGORY_LABEL, CATEGORY_EMOJI, URGENCY_LABEL, STATUS_LABEL, FULFILMENT_LABEL, HELP_TYPES, PAYMENT_WARNING } from "../lib/constants";
import { EmptyState, Skeleton } from "../components/UI";
import type { Wish } from "../lib/types";

export default function WishDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [amount, setAmount] = useState(500);
  const [anonymous, setAnonymous] = useState(true);
  const [message, setMessage] = useState("");
  const [helpType, setHelpType] = useState("referral");
  const [offerText, setOfferText] = useState("");
  const [contact, setContact] = useState("");

  const wish = useQuery({ queryKey: ["wish", id], queryFn: () => api<Wish>(`/wishes/${id}`) });

  const give = useMutation({
    mutationFn: () =>
      api("/contributions", {
        method: "POST",
        body: JSON.stringify({ wish_id: Number(id), amount_minor: Math.round(amount * 100), anonymous, message: message.trim() || null }),
      }),
    onSuccess: () => {
      celebrate();
      toast.success("Thank you. Your simulated support is recorded. ✨");
      setMessage("");
      qc.invalidateQueries({ queryKey: ["wish", id] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const offer = useMutation({
    mutationFn: () =>
      api(`/wishes/${id}/offers`, {
        method: "POST",
        body: JSON.stringify({ help_type: helpType, message: offerText.trim(), contact: contact.trim() || null }),
      }),
    onSuccess: () => {
      toast.success("Offer sent. The creator will review it and may share their contact with you.");
      setOfferText("");
      setContact("");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const save = useMutation({
    mutationFn: () => api(`/wishes/${id}/save`, { method: "POST" }),
    onSuccess: () => toast.success("Saved to your wishlist"),
    onError: (e) => toast.error((e as Error).message),
  });

  if (wish.isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-96" /></div>;
  if (wish.isError || !wish.data) return <EmptyState title="Wish not found" text="It may have been withdrawn or is not yet verified." />;

  const w = wish.data;
  const isMoney = w.fulfilment_method === "funding";
  const remainingRupees = w.remaining_minor / 100;
  const canGive = !!user && (user.role === "donor" || user.role === "both") && !w.is_owner &&
    (w.status === "published" || w.status === "partially_funded");
  const canOffer = !!user && (user.role === "donor" || user.role === "both") && !w.is_owner && !isMoney &&
    (w.status === "published" || w.status === "partially_funded" || w.status === "fully_funded");
  const angelsFound = w.status === "fully_funded" || w.status === "fulfilled";

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <article className="space-y-6 lg:col-span-2">
        <div className="card overflow-hidden">
          <div className="flex h-44 items-end bg-gradient-to-br from-brand-lavender via-white to-brand-gold/40 p-6 dark:from-brand/30 dark:to-brand-gold/20">
            <div className="text-5xl" aria-hidden>{CATEGORY_EMOJI[w.category] ?? "✨"}</div>
          </div>
          <div className="space-y-4 p-6 md:p-8">
            <div className="flex flex-wrap gap-2">
              <span className="badge bg-brand-lavender text-brand dark:bg-white/10 dark:text-brand-lavender">{CATEGORY_LABEL[w.category]}</span>
              <span className="badge bg-brand-lavender/60 text-brand dark:bg-white/10">{URGENCY_LABEL[w.urgency]} urgency</span>
              <span className="badge bg-brand-lavender/60 text-brand dark:bg-white/10">{FULFILMENT_LABEL[w.fulfilment_method]}</span>
              {w.is_verified && <span className="badge bg-emerald-100 text-emerald-800"><BadgeCheck size={14} /> Verified</span>}
              <span className="badge bg-amber-100 text-amber-800">{STATUS_LABEL[w.status] ?? w.status}</span>
            </div>
            <h1 className="text-3xl font-extrabold leading-tight md:text-4xl">{w.title}</h1>
            <p className="whitespace-pre-line leading-relaxed opacity-85">{w.description}</p>
            {w.profile_text && (
              <div className="rounded-xl bg-brand-lavender/40 p-4 dark:bg-white/5">
                <p className="text-sm font-semibold">Profile shared with accepted helpers</p>
                <p className="mt-1 whitespace-pre-line text-sm opacity-85">{w.profile_text}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-6 text-sm opacity-75">
              <span>{w.creator_name ?? "Anonymous beneficiary"} · {w.city}</span>
              {w.deadline && <span className="flex items-center gap-1"><CalendarDays size={14} /> Deadline {w.deadline}</span>}
            </div>
          </div>
        </div>
      </article>

      <aside className="space-y-6">
        {isMoney ? (
          <div className="card space-y-5 p-6">
            <div>
              <p className="text-sm opacity-70">Funded so far</p>
              <p className="text-3xl font-extrabold">{fmtINR(w.funded_minor)}</p>
              <p className="text-sm opacity-70">of {fmtINR(w.amount_minor)} requested</p>
            </div>
            <div>
              <div className="h-3 overflow-hidden rounded-full bg-brand-lavender dark:bg-white/10">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-brand to-brand-gold" initial={{ width: 0 }} animate={{ width: `${w.progress}%` }} transition={{ duration: 1 }} />
              </div>
              <p className="mt-2 text-sm font-semibold">
                {angelsFound ? "This wish has found its angels." : `${fmtINR(w.remaining_minor)} still needed`}
              </p>
            </div>
            {angelsFound && (
              <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-100">
                <Sparkles size={18} className="mt-0.5 shrink-0" />
                <p className="text-sm font-semibold">Your wish has found its angel. Thank you to every supporter.</p>
              </div>
            )}
            {canGive && (
              <form className="space-y-4" onSubmit={(e) => {
                e.preventDefault();
                if (amount < 1) return toast.error("Enter at least ₹1");
                if (amount > remainingRupees) return toast.error(`Only ₹${remainingRupees.toLocaleString("en-IN")} remains`);
                give.mutate();
              }}>
                <div>
                  <p className="label">Choose an amount</p>
                  <div className="grid grid-cols-4 gap-2">
                    {[500, 1000, 2500].map((v) => (
                      <button type="button" key={v} onClick={() => setAmount(Math.min(v, remainingRupees))} className="btn-ghost !px-2 !py-2 text-sm">₹{v}</button>
                    ))}
                    <button type="button" onClick={() => setAmount(remainingRupees)} className="btn-ghost !px-2 !py-2 text-sm">Finish it</button>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="amt">Amount (₹)</label>
                  <input id="amt" type="number" min={1} max={remainingRupees} className="input" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="h-4 w-4 accent-brand" />
                  Give anonymously
                </label>
                <div>
                  <label className="label" htmlFor="msg">Private note to the creator (optional)</label>
                  <textarea id="msg" rows={3} maxLength={500} className="input" value={message} onChange={(e) => setMessage(e.target.value)} />
                </div>
                <button type="submit" className="btn-primary w-full" disabled={give.isPending}>{give.isPending ? "Recording…" : "Support this wish"}</button>
                <p className="text-xs opacity-60">Simulated development payment. No real money is transferred.</p>
              </form>
            )}
          </div>
        ) : (
          <div className="card space-y-4 p-6">
            <div className="flex items-center gap-2 font-bold"><HandHeart size={18} /> Offer help</div>
            <p className="text-sm opacity-80">
              This wish is met with connections, skills, or time, not money. Share how you can help. Your contact details are shared only if the creator accepts.
            </p>
            {canOffer ? (
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (offerText.trim().length < 10) return toast.error("Write at least 10 characters"); offer.mutate(); }}>
                <div>
                  <label className="label" htmlFor="ht">Type of help</label>
                  <select id="ht" className="input" value={helpType} onChange={(e) => setHelpType(e.target.value)}>
                    {HELP_TYPES.map((h) => <option key={h.key} value={h.key}>{h.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="om">How can you help?</label>
                  <textarea id="om" rows={4} maxLength={1000} className="input" placeholder="For example: I work in analytics and can refer you for two open roles." value={offerText} onChange={(e) => setOfferText(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="ct">Your contact (optional, shared only if accepted)</label>
                  <input id="ct" className="input" placeholder="Email or phone" maxLength={300} value={contact} onChange={(e) => setContact(e.target.value)} />
                </div>
                <button type="submit" className="btn-primary w-full" disabled={offer.isPending}>{offer.isPending ? "Sending…" : "Send offer"}</button>
              </form>
            ) : !user ? (
              <Link to="/login" className="btn-primary w-full">Sign in to offer help</Link>
            ) : (
              <p className="text-sm opacity-70">This wish is not open for offers right now.</p>
            )}
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
              <ShieldAlert size={14} className="mt-0.5 shrink-0" /> {PAYMENT_WARNING}
            </div>
          </div>
        )}
        {user && (
          <button className="btn-ghost w-full" onClick={() => save.mutate()}><Bookmark size={16} /> Save to wishlist</button>
        )}
        {!user && isMoney && <Link to="/login" className="btn-primary w-full">Sign in to support this wish</Link>}
      </aside>
    </div>
  );
}
