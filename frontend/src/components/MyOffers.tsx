import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import type { Offer } from "../lib/types";

export default function MyOffers() {
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ["my-offers"], queryFn: () => api<Offer[]>("/offers/mine") });
  const withdraw = useMutation({
    mutationFn: (id: number) => api(`/offers/${id}/withdraw`, { method: "POST" }),
    onSuccess: () => { toast.success("Offer withdrawn"); qc.invalidateQueries({ queryKey: ["my-offers"] }); },
    onError: (e) => toast.error((e as Error).message),
  });
  if (!mine.data?.length) return null;
  return (
    <div className="card p-6">
      <h3 className="mb-4 font-bold">My offers of help</h3>
      <ul className="space-y-3">
        {mine.data.map((o) => (
          <li key={o.id} className="rounded-xl bg-brand-lavender/40 p-3 text-sm dark:bg-white/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link to={`/wishes/${o.wish_id}`} className="font-semibold hover:text-brand">{o.wish_title}</Link>
              <span className="badge bg-white capitalize text-brand dark:bg-[#1E1B24]">{o.status}</span>
            </div>
            <p className="opacity-75">{o.help_label}</p>
            {o.status === "accepted" && o.creator_contact && (
              <div className="mt-2 rounded-md bg-emerald-50 p-2 text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-100">
                <p>Contact {o.creator_contact.name} at <strong>{o.creator_contact.email}</strong>.</p>
                {o.creator_profile && <p className="mt-1 whitespace-pre-line text-xs">{o.creator_profile}</p>}
              </div>
            )}
            {(o.status === "pending" || o.status === "accepted") && (
              <button className="btn-ghost mt-2 !py-1 text-xs" onClick={() => withdraw.mutate(o.id)}>Withdraw offer</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
