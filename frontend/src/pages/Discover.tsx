import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Search, Shuffle } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { CATEGORIES } from "../lib/constants";
import WishCard from "../components/WishCard";
import { EmptyState, Skeleton } from "../components/UI";
import type { Wish } from "../lib/types";

const SORTS = [
  { key: "recent", label: "Recently added" },
  { key: "progress", label: "Almost there" },
  { key: "deadline", label: "Ending soon" },
  { key: "amount", label: "Smallest amount" },
];

export default function Discover() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [urgency, setUrgency] = useState("");
  const [budget, setBudget] = useState("");
  const [sort, setSort] = useState("recent");
  const [method, setMethod] = useState("");

  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (category) params.set("category", category);
  if (urgency) params.set("urgency", urgency);
  if (method) params.set("method", method);
  if (budget) params.set("max_amount", String(Math.round(Number(budget) * 100)));
  params.set("sort", sort);
  params.set("limit", "24");

  const list = useQuery({
    queryKey: ["wishes", params.toString()],
    queryFn: () => api<{ items: Wish[]; total: number }>(`/wishes?${params.toString()}`),
    placeholderData: keepPreviousData,
  });

  const surprise = async () => {
    try {
      const w = await api<Wish>("/wishes/random");
      navigate(`/wishes/${w.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-3xl font-extrabold md:text-4xl">Discover wishes</h1>
          <p className="mt-2 opacity-75">Only verified wishes appear here. Identities of beneficiaries are protected.</p>
        </div>
        <button onClick={surprise} className="btn-ghost"><Shuffle size={16} /> Random verified wish</button>
      </header>

      <section className="card grid gap-4 p-5 md:grid-cols-5" aria-label="Filters">
        <div className="md:col-span-2">
          <label className="label" htmlFor="search">Search</label>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
            <input id="search" className="input pl-9" placeholder="Laptop, bicycle, training…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="cat">Category</label>
          <select id="cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="urg">Urgency</label>
          <select id="urg" className="input" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
            <option value="">Any</option>
            <option value="emergency">Emergency</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="method">Help type</label>
          <select id="method" className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="">All</option>
            <option value="funding">Money</option>
            <option value="connection">Connections & referrals</option>
            <option value="skills">Skills & mentorship</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="budget">Max remaining (₹)</label>
          <input id="budget" type="number" min={1} className="input" placeholder="Any" value={budget} onChange={(e) => setBudget(e.target.value)} />
        </div>
        <div className="md:col-span-5 flex flex-wrap gap-2" role="group" aria-label="Sort">
          {SORTS.map((s) => (
            <button
              key={s.key}
              aria-pressed={sort === s.key}
              onClick={() => setSort(s.key)}
              className={`badge px-3 py-1.5 text-sm transition ${sort === s.key ? "bg-brand text-white" : "bg-brand-lavender/60 text-brand dark:bg-white/10 dark:text-brand-lavender"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      {list.isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-96" />)}
        </div>
      ) : list.data?.items.length ? (
        <>
          <p className="text-sm opacity-70">{list.data.total} wish{list.data.total === 1 ? "" : "es"} found</p>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {list.data.items.map((w, i) => <WishCard key={w.id} wish={w} index={i} />)}
          </div>
        </>
      ) : (
        <EmptyState title="No wishes match these filters" text="Try clearing a filter or searching for something broader." />
      )}
    </div>
  );
}
