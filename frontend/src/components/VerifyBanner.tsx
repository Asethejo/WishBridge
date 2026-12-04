import { celebrate } from "../lib/celebrate";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MailCheck } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";

export default function VerifyBanner() {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<{ email_verified: boolean; email: string }>("/users/me") });

  const send = useMutation({
    mutationFn: () => api<{ dev_code?: string }>("/auth/verification/send", { method: "POST" }),
    onSuccess: (r) => {
      setDevCode(r.dev_code ?? null);
      toast.success("A 6-digit code was sent to your email. It expires in 10 minutes.");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const confirm = useMutation({
    mutationFn: () => api("/auth/verification/confirm", { method: "POST", body: JSON.stringify({ code }) }),
    onSuccess: () => {
      celebrate();
      toast.success("Email verified. You can now create and support wishes 🎉");
      setCode("");
      setDevCode(null);
      qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  if (!me.data || me.data.email_verified) return null;

  return (
    <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700/40 dark:bg-amber-900/20">
      <div className="flex items-start gap-3">
        <MailCheck className="mt-0.5 shrink-0 text-amber-700" size={20} />
        <div className="text-sm text-amber-900 dark:text-amber-100">
          <p><strong>Verify your email to create wishes and support them.</strong> Browsing works without verification.</p>
          <p className="mt-1 text-xs opacity-80">We sent a 6-digit code to {me.data.email}. Check your spam folder if you don't see it.</p>
        </div>
      </div>

      {devCode && (
        <p className="rounded-lg bg-white p-2 text-sm dark:bg-[#1E1B24]">
          Local testing code: <strong className="tracking-widest">{devCode}</strong> (shown only in development)
        </p>
      )}

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^\d{6}$/.test(code)) return toast.error("Enter the 6-digit code");
          confirm.mutate();
        }}
      >
        <label htmlFor="verify-code" className="sr-only">6-digit verification code</label>
        <input
          id="verify-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="123456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="input max-w-[12rem] text-center text-lg tracking-widest"
        />
        <button type="submit" className="btn-primary" disabled={confirm.isPending}>
          {confirm.isPending ? "Checking…" : "Verify email"}
        </button>
        <button type="button" className="btn-ghost" onClick={() => send.mutate()} disabled={send.isPending}>
          {send.isPending ? "Sending…" : "Send new code"}
        </button>
      </form>
    </div>
  );
}
