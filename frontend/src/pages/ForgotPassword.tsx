import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { api } from "../lib/api";

type RequestValues = { email: string };
type ResetValues = { code: string; password: string; confirm: string };

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [devCode, setDevCode] = useState<string | null>(null);
  const request = useForm<RequestValues>({ defaultValues: { email: "" } });
  const reset = useForm<ResetValues>({ defaultValues: { code: "", password: "", confirm: "" } });

  const onRequest = async (v: RequestValues) => {
    try {
      const r = await api<{ dev_code?: string }>("/auth/password/request-code", { method: "POST", body: JSON.stringify({ email: v.email }) });
      setEmail(v.email);
      setDevCode(r.dev_code ?? null);
      setStep("code");
      toast.success("If an account exists, a 6-digit code has been sent.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onReset = async (v: ResetValues) => {
    if (v.password !== v.confirm) return toast.error("Passwords do not match");
    if (!/^\d{6}$/.test(v.code)) return toast.error("Enter the 6-digit code");
    try {
      await api("/auth/password/reset", { method: "POST", body: JSON.stringify({ email, code: v.code, new_password: v.password }) });
      toast.success("Password updated. Please sign in.");
      navigate("/login");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-md card p-6 md:p-8">
      <h1 className="text-2xl font-extrabold">Reset your password</h1>
      {step === "email" ? (
        <form onSubmit={request.handleSubmit(onRequest)} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" {...request.register("email", { required: true })} />
          </div>
          <button className="btn-primary w-full" disabled={request.formState.isSubmitting}>Send 6-digit code</button>
        </form>
      ) : (
        <form onSubmit={reset.handleSubmit(onReset)} className="mt-6 space-y-4">
          <p className="text-sm opacity-80">Enter the 6-digit code sent to {email}. It expires in 10 minutes.</p>
          {devCode && (
            <p className="rounded-lg bg-brand-lavender/50 p-2 text-sm dark:bg-white/10">
              Local testing code: <strong className="tracking-widest">{devCode}</strong> (shown only in development)
            </p>
          )}
          <div>
            <label className="label" htmlFor="code">Code</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="input max-w-[12rem] text-center text-lg tracking-widest" {...reset.register("code")} />
          </div>
          <div>
            <label className="label" htmlFor="password">New password</label>
            <input id="password" type="password" autoComplete="new-password" className="input" {...reset.register("password", { minLength: { value: 8, message: "At least 8 characters" } })} />
            {reset.formState.errors.password && <p className="error-text">{reset.formState.errors.password.message}</p>}
          </div>
          <div>
            <label className="label" htmlFor="confirm">Confirm password</label>
            <input id="confirm" type="password" autoComplete="new-password" className="input" {...reset.register("confirm")} />
          </div>
          <button className="btn-primary w-full" disabled={reset.formState.isSubmitting}>Update password</button>
          <button type="button" className="btn-ghost w-full" onClick={() => { setStep("email"); setDevCode(null); }}>Use a different email or resend</button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-brand">Back to sign in</Link></p>
    </div>
  );
}
