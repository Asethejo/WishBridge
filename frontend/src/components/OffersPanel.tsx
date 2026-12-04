import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { HELP_TYPES } from "../lib/constants";
import type { Offer } from "../lib/types";

export default function OffersPanel({ wishId }: { wishId: number }) {
  const qc = useQueryClient();
  const offers = useQuery({ queryKey: ["offers", wishId], queryFn: () => api<Offer[]>(`/wishes/${wishId}/offers`) });
  const review = useMutation({
    mutationFn: (v: { id: number; status: "accepted" | "declined" }) =>
      api(`/offers/${v.id}`, { method: "PUT", body: JSON.stringify({ status: v.status }) }),
    onSuccess: () => { toast.success("Response sent"); qc.invalidateQueries({ queryKey: ["offers", wishId] }); },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <div className="space-y-3 rounded-xl bg-brand-lavender/30 p-4 dark:bg-white/5">
      <p className="text-sm font-semibold">Offers of help</p>
      {offers.data?.length ? offers.data.map((o) => (
        <div key={o.id} className="rounded-lg bg-white p-3 text-sm dark:bg-[#1E1B24]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{o.helper_name} · {HELP_TYPES.find((h) => h.key === o.help_type)?.label ?? o.help_label}</span>
            <span className="badge bg-brand-lavender text-brand capitalize">{o.status}</span>
          </div>
          <p className="mt-1 opacity-80">{o.message}</p>
          {o.status === "accepted" && o.helper_contact && (
            <p className="mt-2 rounded-md bg-emerald-50 p-2 text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-100">
              Contact: <strong>{o.helper_contact}</strong>
            </p>
          )}
          {o.status === "pending" && (
            <div className="mt-2 flex gap-2">
              <button className="btn-primary !py-1.5 text-xs" onClick={() => review.mutate({ id: o.id, status: "accepted" })}><Check size={14} /> Accept</button>
              <button className="btn-ghost !py-1.5 text-xs" onClick={() => review.mutate({ id: o.id, status: "declined" })}><X size={14} /> Decline</button>
            </div>
          )}
        </div>
      )) : <p className="text-xs opacity-70">No offers yet. Helpers will appear here when they respond.</p>}
    </div>
  );
}
