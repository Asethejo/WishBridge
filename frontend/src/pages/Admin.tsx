import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, ShieldAlert, Check, X } from "lucide-react";
import toast from "react-hot-toast";
import { api, API_BASE, fmtINR } from "../lib/api";
import { CATEGORY_LABEL } from "../lib/constants";
import { Counter, EmptyState, Skeleton, StatCard } from "../components/UI";
import type { Wish } from "../lib/types";

type Dash = {
  total_users: number; creators: number; donors: number; total_wishes: number; pending_verification: number;
  verified_wishes: number; fulfilled_wishes: number; active_campaigns: number; simulated_contributions_minor: number;
  categories: { category: string; label: string; count: number; funded_minor: number }[];
  monthly_trend: { month: string; count: number }[];
  recent_activity: { action: string; target: string; at: string }[];
  data_label: string;
};
type AdminUser = { id: number; email: string; full_name: string; role: string; is_verified: boolean; is_suspended: boolean };
type Audit = { id: number; action: string; target: string; at: string };
type QueueItem = Wish & { creator_name: string };

export default function Admin() {
  const qc = useQueryClient();
  const dash = useQuery({ queryKey: ["admin-dash"], queryFn: () => api<Dash>("/admin/dashboard") });
  const queue = useQuery({ queryKey: ["admin-queue"], queryFn: () => api<QueueItem[]>("/admin/verifications") });
  const users = useQuery({ queryKey: ["admin-users"], queryFn: () => api<AdminUser[]>("/admin/users") });
  const audit = useQuery({ queryKey: ["admin-audit"], queryFn: () => api<Audit[]>("/admin/audit-logs?limit=15") });

  const refreshAll = () => {
    ["admin-dash", "admin-queue", "admin-users", "admin-audit"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  };

  const review = useMutation({
    mutationFn: (v: { id: number; action: "approve" | "reject"; reason?: string }) =>
      api(`/admin/verifications/${v.id}`, { method: "PUT", body: JSON.stringify({ action: v.action, reason: v.reason }) }),
    onSuccess: () => { toast.success("Review saved"); refreshAll(); },
    onError: (e) => toast.error((e as Error).message),
  });

  const suspend = useMutation({
    mutationFn: (v: { id: number; is_suspended: boolean }) =>
      api(`/admin/users/${v.id}`, { method: "PUT", body: JSON.stringify({ is_suspended: v.is_suspended }) }),
    onSuccess: () => { toast.success("Account updated"); refreshAll(); },
    onError: (e) => toast.error((e as Error).message),
  });

  const onReject = (id: number) => {
    const reason = window.prompt("Reason for rejection (shown to the creator):");
    if (reason && reason.trim()) review.mutate({ id, action: "reject", reason: reason.trim() });
    else if (reason !== null) toast.error("A reason is required to reject");
  };

  const downloadCsv = async () => {
    const token = localStorage.getItem("wb_access");
    const res = await fetch(`${API_BASE}/admin/analytics/export`, { headers: { Authorization: `Bearer ${token}` } });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wishbridge-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const d = dash.data;
  return (
    <div className="space-y-10">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-semibold text-brand">Administration</p>
          <h1 className="text-3xl font-extrabold md:text-4xl">Platform dashboard</h1>
          <p className="mt-2 max-w-2xl text-sm opacity-75">{d?.data_label ?? "Loading platform data…"}</p>
        </div>
        <button className="btn-ghost" onClick={downloadCsv}><Download size={16} /> Export analytics CSV</button>
      </header>

      {dash.isLoading || !d ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Registered users" value={<Counter value={d.total_users} />} hint={`${d.creators} creators · ${d.donors} donors`} />
            <StatCard label="Pending verification" value={<Counter value={d.pending_verification} />} />
            <StatCard label="Verified wishes" value={<Counter value={d.verified_wishes} />} />
            <StatCard label="Active campaigns" value={<Counter value={d.active_campaigns} />} />
            <StatCard label="Fulfilled" value={<Counter value={d.fulfilled_wishes} />} />
            <StatCard label="Simulated contributions" value={<>₹<Counter value={Math.round(d.simulated_contributions_minor / 100)} /></>} hint="Development mode only" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card h-72 p-5">
              <p className="mb-2 text-sm font-semibold">Wishes by category</p>
              <ResponsiveContainer width="100%" height="88%">
                <BarChart data={d.categories.map((c) => ({ name: c.label, count: c.count }))}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" fontSize={10} interval={0} angle={-25} textAnchor="end" height={70} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#7041A6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="card h-72 p-5">
              <p className="mb-2 text-sm font-semibold">Monthly wish submissions</p>
              <ResponsiveContainer width="100%" height="88%">
                <BarChart data={d.monthly_trend}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#E7BD72" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      <section className="space-y-4" aria-labelledby="queue-h">
        <h2 id="queue-h" className="text-2xl font-extrabold">Verification queue</h2>
        <p className="text-sm opacity-75">Fraud signals are advisory. Every decision is made by a human reviewer and logged.</p>
        {queue.isLoading ? <Skeleton className="h-40" /> : queue.data?.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {queue.data.map((w) => (
              <div key={w.id} className="card space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs opacity-70">{CATEGORY_LABEL[w.category]} · {w.city} · {fmtINR(w.amount_minor)}</p>
                    <h3 className="font-bold">{w.title}</h3>
                    <p className="text-xs opacity-70">Submitted by {w.creator_name}</p>
                  </div>
                  {w.risk && (
                    <span className={`badge shrink-0 ${w.risk.risk_level === "high" ? "bg-red-100 text-red-700" : w.risk.risk_level === "medium" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                      <ShieldAlert size={12} /> {w.risk.risk_level} · {w.risk.risk_score}
                    </span>
                  )}
                </div>
                <p className="line-clamp-3 text-sm opacity-80">{w.description}</p>
                {w.risk && (
                  <ul className="list-disc space-y-1 pl-5 text-xs opacity-80">
                    {w.risk.reasons.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                )}
                <div className="flex gap-2">
                  <button className="btn-primary !py-2" onClick={() => review.mutate({ id: w.id, action: "approve" })}><Check size={14} /> Approve</button>
                  <button className="btn-ghost !py-2" onClick={() => onReject(w.id)}><X size={14} /> Reject</button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Queue is clear" text="There are no wishes waiting for verification." />
        )}
      </section>

      <section className="space-y-4" aria-labelledby="users-h">
        <h2 id="users-h" className="text-2xl font-extrabold">Users</h2>
        {users.isLoading ? <Skeleton className="h-40" /> : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/5 text-xs uppercase opacity-70 dark:border-white/10">
                <tr><th className="p-3">Name</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
              </thead>
              <tbody>
                {users.data?.map((u) => (
                  <tr key={u.id} className="border-b border-black/5 last:border-0 dark:border-white/10">
                    <td className="p-3"><p className="font-semibold">{u.full_name}</p><p className="text-xs opacity-60">{u.email}</p></td>
                    <td className="p-3 capitalize">{u.role}</td>
                    <td className="p-3">{u.is_suspended ? "Suspended" : "Active"}</td>
                    <td className="p-3 text-right">
                      {u.role !== "admin" && (
                        <button className="btn-ghost !py-1 text-xs" onClick={() => suspend.mutate({ id: u.id, is_suspended: !u.is_suspended })}>
                          {u.is_suspended ? "Reinstate" : "Suspend"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="audit-h">
        <h2 id="audit-h" className="text-2xl font-extrabold">Audit log</h2>
        <div className="card divide-y divide-black/5 dark:divide-white/10">
          {audit.data?.map((a) => (
            <div key={a.id} className="flex flex-wrap justify-between gap-2 p-3 text-sm">
              <span className="font-semibold">{a.action}</span>
              <span className="opacity-70">{a.target}</span>
              <span className="opacity-60">{new Date(a.at).toLocaleString("en-IN")}</span>
            </div>
          ))}
          {!audit.data?.length && <p className="p-4 text-sm opacity-70">No audit entries yet.</p>}
        </div>
      </section>
    </div>
  );
}
