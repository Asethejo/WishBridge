import { Mascot } from "../components/Characters";
import { celebrate } from "../lib/celebrate";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bell, Trash2, CheckCircle2, Wallet, HeartHandshake, Layers } from "lucide-react";
import toast from "react-hot-toast";
import { api, fmtINR } from "../lib/api";
import { CATEGORIES, CATEGORY_LABEL, STATUS_LABEL, STATUS_CLASS } from "../lib/constants";
import { useAuth } from "../App";
import VerifyBanner from "../components/VerifyBanner";
import OffersPanel from "../components/OffersPanel";
import MyOffers from "../components/MyOffers";
import { Counter, EmptyState, Skeleton, StatCard } from "../components/UI";
import type { Wish } from "../lib/types";

type Contribution = { id: number; wish_id: number; wish_title: string; wish_category: string; amount_minor: number; created_at: string; anonymous: boolean };
type Notif = { id: number; title: string; body: string; read: boolean; created_at: string };
type MatchResult = { wish_id: number; title: string; remaining_minor: number; score: number; explanation: string };
const COLORS = ["#7041A6", "#E7BD72", "#36A77A", "#E9A23B", "#9B72CF", "#C9A0DC", "#5E8C61", "#D96C6C", "#4B6CB7", "#B07D2B"];

export default function Dashboard() {
  const { user } = useAuth();
  const isCreator = user?.role === "creator" || user?.role === "both";
  const isDonor = user?.role === "donor" || user?.role === "both";
  return (
    <div className="space-y-10">
      <header>
        <p className="text-sm font-semibold text-brand">Your dashboard</p>
        <div className="flex items-center gap-3"><h1 className="text-3xl font-extrabold md:text-4xl">Hello, {user?.full_name} 👋</h1><Mascot size={48} /></div>
      </header>
      <VerifyBanner />
      {isDonor && <DonorView />}
      {isCreator && <CreatorView />}
      {user?.role === "admin" && (
        <EmptyState title="Administrator account" text="Review verifications, fraud flags and platform analytics.">
          <Link to="/admin" className="btn-primary">Open admin panel</Link>
        </EmptyState>
      )}
    </div>
  );
}

function DonorView() {
  const qc = useQueryClient();
  const contribs = useQuery({ queryKey: ["my-contribs"], queryFn: () => api<Contribution[]>("/contributions/my") });
  const notifs = useQuery({ queryKey: ["notifs"], queryFn: () => api<Notif[]>("/notifications") });
  const data = contribs.data ?? [];
  const total = data.reduce((s, c) => s + c.amount_minor, 0);
  const uniqueWishes = new Set(data.map((c) => c.wish_id)).size;

  const monthly = Object.entries(
    data.reduce<Record<string, number>>((acc, c) => {
      const m = c.created_at.slice(0, 7);
      acc[m] = (acc[m] ?? 0) + c.amount_minor / 100;
      return acc;
    }, {})
  ).sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }));

  const byCategory = Object.entries(
    data.reduce<Record<string, number>>((acc, c) => {
      acc[c.wish_category] = (acc[c.wish_category] ?? 0) + c.amount_minor / 100;
      return acc;
    }, {})
  ).map(([key, value]) => ({ name: CATEGORY_LABEL[key] ?? key, value }));

  const markRead = useMutation({
    mutationFn: (id: number) => api(`/notifications/${id}/read`, { method: "PUT" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifs"] }),
  });

  return (
    <section className="space-y-6" aria-labelledby="donor-h">
      <h2 id="donor-h" className="text-2xl font-extrabold">Giving overview</h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total contributed (simulated)" value={<>₹<Counter value={Math.round(total / 100)} /></>} />
        <StatCard label="Wishes supported" value={<Counter value={uniqueWishes} />} />
        <StatCard label="Contributions" value={<Counter value={data.length} />} />
        <StatCard label="Notifications" value={<Counter value={(notifs.data ?? []).filter((n) => !n.read).length} />} hint="Unread" />
      </div>

      {data.length === 0 && !contribs.isLoading ? (
        <EmptyState title="Your impact starts here" text="Support a verified wish from Discover and your giving timeline will appear here." icon={<HeartHandshake size={40} className="text-brand" />}>
          <Link to="/discover" className="btn-primary">Discover wishes</Link>
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="card h-72 p-5 lg:col-span-3">
            <p className="mb-2 text-sm font-semibold">Monthly giving</p>
            <ResponsiveContainer width="100%" height="88%">
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v) => fmtINR(Number(v) * 100)} />
                <Bar dataKey="amount" fill="#7041A6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="card h-72 p-5 lg:col-span-2">
            <p className="mb-2 text-sm font-semibold">By category</p>
            <ResponsiveContainer width="100%" height="88%">
              <PieChart>
                <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                  {byCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => fmtINR(Number(v) * 100)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <MyOffers />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="mb-4 flex items-center gap-2 font-bold"><Bell size={18} /> Notifications</h3>
          {notifs.data?.length ? (
            <ul className="space-y-3">
              {notifs.data.slice(0, 6).map((n) => (
                <li key={n.id} className={`rounded-xl p-3 ${n.read ? "opacity-60" : "bg-brand-lavender/50 dark:bg-white/5"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{n.title}</p>
                      <p className="text-xs opacity-75">{n.body}</p>
                    </div>
                    {!n.read && (
                      <button aria-label="Mark as read" onClick={() => markRead.mutate(n.id)} className="shrink-0 text-brand">
                        <CheckCircle2 size={18} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm opacity-70">No notifications yet.</p>
          )}
        </div>
        <AIMatcher />
      </div>

      <div>
        <h3 className="mb-3 flex items-center gap-2 font-bold"><Wallet size={18} /> Contribution history</h3>
        {data.length ? (
          <div className="card divide-y divide-black/5 dark:divide-white/10">
            {data.slice(0, 10).map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <Link to={`/wishes/${c.wish_id}`} className="font-semibold hover:text-brand">{c.wish_title}</Link>
                <span className="opacity-70">{new Date(c.created_at).toLocaleDateString("en-IN")}</span>
                <span className="font-bold">{fmtINR(c.amount_minor)}</span>
              </div>
            ))}
          </div>
        ) : contribs.isLoading ? <Skeleton className="h-24" /> : null}
      </div>
    </section>
  );
}

function AIMatcher() {
  const [interests, setInterests] = useState<string[]>(["education"]);
  const [budget, setBudget] = useState(10000);
  const toggle = (k: string) => setInterests((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  const match = useMutation({
    mutationFn: () =>
      api<{ results: MatchResult[] }>("/ai/match-wishes", {
        method: "POST",
        body: JSON.stringify({ interests, budget_minor: Math.round(budget * 100), query: "" }),
      }),
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <div className="card p-6">
      <h3 className="mb-1 flex items-center gap-2 font-bold"><Layers size={18} /> AI wish matcher</h3>
      <p className="mb-4 text-xs opacity-70">Semantic matching with TF-IDF cosine similarity, budget and category filters. Verified wishes only.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Interests">
        {CATEGORIES.slice(0, 10).map((c) => (
          <button
            key={c.key}
            aria-pressed={interests.includes(c.key)}
            onClick={() => toggle(c.key)}
            className={`badge px-3 py-1 text-xs transition ${interests.includes(c.key) ? "bg-brand text-white" : "bg-brand-lavender/60 text-brand dark:bg-white/10 dark:text-brand-lavender"}`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-end gap-3">
        <div className="flex-1">
          <label className="label" htmlFor="bud">Budget (₹)</label>
          <input id="bud" type="number" min={1} className="input" value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
        </div>
        <button className="btn-primary" onClick={() => match.mutate()} disabled={match.isPending || interests.length === 0}>
          {match.isPending ? "Matching…" : "Find matches"}
        </button>
      </div>
      <ul className="mt-4 space-y-3">
        {match.data?.results.slice(0, 4).map((r) => (
          <li key={r.wish_id} className="rounded-xl bg-brand-lavender/40 p-3 dark:bg-white/5">
            <Link to={`/wishes/${r.wish_id}`} className="font-semibold hover:text-brand">{r.title}</Link>
            <p className="text-xs opacity-75">{r.explanation}</p>
          </li>
        ))}
        {match.data && match.data.results.length === 0 && <li className="text-sm opacity-70">No verified wishes fit this budget and interest set.</li>}
      </ul>
    </div>
  );
}

function CreatorView() {
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ["my-wishes"], queryFn: () => api<Wish[]>("/wishes/mine") });
  const fulfil = useMutation({
    mutationFn: (id: number) => api(`/wishes/${id}/fulfil`, { method: "POST" }),
    onSuccess: () => { celebrate();
    toast.success("Fulfilment confirmed. Thank you for closing the loop! 🎉"); qc.invalidateQueries({ queryKey: ["my-wishes"] }); },
    onError: (e) => toast.error((e as Error).message),
  });
  const withdraw = useMutation({
    mutationFn: (id: number) => api(`/wishes/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success("Wish withdrawn"); qc.invalidateQueries({ queryKey: ["my-wishes"] }); },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <section className="space-y-6" aria-labelledby="creator-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="creator-h" className="text-2xl font-extrabold">My wishes</h2>
        <Link to="/create" className="btn-primary">Make a new wish</Link>
      </div>
      {mine.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
      ) : mine.data?.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {mine.data.map((w) => (
            <div key={w.id} className="card space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs opacity-70">{CATEGORY_LABEL[w.category]}</p>
                  <h3 className="font-bold">{w.title}</h3>
                </div>
                <span className={`badge shrink-0 ${STATUS_CLASS[w.status] ?? ""}`}>{STATUS_LABEL[w.status] ?? w.status}</span>
              </div>
              {w.status === "fully_funded" && (
                <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-100">
                  Your wish has found its angel! Confirm once the support has reached you.
                </p>
              )}
              {w.status === "rejected" && w.rejection_reason && (
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-100">{w.rejection_reason}</p>
              )}
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold"><span>{fmtINR(w.funded_minor)}</span><span>{fmtINR(w.amount_minor)}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-brand-lavender dark:bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-brand to-brand-gold" style={{ width: `${w.progress}%` }} />
                </div>
              </div>
              {w.fulfilment_method !== "funding" && <OffersPanel wishId={w.id} />}
              <div className="flex flex-wrap gap-2">
                {w.status === "fully_funded" && (
                  <button className="btn-primary !py-2" onClick={() => fulfil.mutate(w.id)} disabled={fulfil.isPending}>Confirm fulfilment</button>
                )}
                {w.funded_minor === 0 && (
                  <button className="btn-ghost !py-2" onClick={() => withdraw.mutate(w.id)}><Trash2 size={14} /> Withdraw</button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="No wishes yet" text="Share a need or dream. Your identity can stay private." >
          <Link to="/create" className="btn-primary">Make your first wish</Link>
        </EmptyState>
      )}
    </section>
  );
}
