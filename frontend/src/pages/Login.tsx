import { Fairy } from "../components/Characters";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api, saveTokens } from "../lib/api";
import { useAuth } from "../App";
import type { TokenOut } from "../lib/types";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
  full_name: z.string().optional(),
  role: z.enum(["creator", "donor", "both"]),
});
type FormValues = z.infer<typeof schema>;

const DEMO = [
  { label: "Wish creator", email: "creator@wishbridge.demo" },
  { label: "Donor / angel", email: "donor@wishbridge.demo" },
  { label: "Administrator", email: "admin@wishbridge.demo" },
];

export default function Login() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">(params.get("mode") === "register" ? "register" : "login");
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "", full_name: "", role: "donor" },
  });

  const onSubmit = async (v: FormValues) => {
    if (mode === "register" && (!v.full_name || v.full_name.trim().length < 2)) {
      toast.error("Please enter your name");
      return;
    }
    try {
      const body = mode === "login"
        ? { email: v.email, password: v.password }
        : { email: v.email, password: v.password, full_name: v.full_name, role: v.role };
      const t = await api<TokenOut>(mode === "login" ? "/auth/login" : "/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      });
      saveTokens(t);
      setUser({ role: t.role, full_name: t.full_name });
      toast.success(`Welcome, ${t.full_name}`);
      navigate(t.role === "admin" ? "/admin" : "/dashboard");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-2">
      <div className="flex flex-col justify-center">
        <Fairy size={120} className="mb-2" />
        <h1 className="text-3xl font-extrabold md:text-4xl">
          {mode === "login" ? "Welcome back" : "Join WishBridge"}
        </h1>
        <p className="mt-3 opacity-75">
          Your identity stays private by default. Verification documents are never shown to donors or the public.
        </p>
        <div className="mt-6 space-y-2">
          <p className="text-sm font-semibold">Try a demo account (synthetic data):</p>
          <div className="flex flex-wrap gap-2">
            {DEMO.map((d) => (
              <button
                key={d.email}
                type="button"
                className="btn-ghost !py-1.5 text-sm"
                onClick={() => { setMode("login"); setValue("email", d.email); setValue("password", "Demo@12345"); toast(`${d.label} filled in. Press Sign in.`); }}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-6 md:p-8">
        <div role="tablist" className="mb-6 grid grid-cols-2 rounded-xl bg-brand-lavender/50 p-1 dark:bg-white/5">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-lg py-2 text-sm font-semibold transition ${mode === m ? "bg-white text-brand shadow dark:bg-[#2A2632]" : "opacity-70"}`}
            >
              {m === "login" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {mode === "register" && (
            <>
              <div>
                <label className="label" htmlFor="full_name">Full name</label>
                <input id="full_name" className="input" {...register("full_name")} />
              </div>
              <div>
                <label className="label" htmlFor="role">I want to</label>
                <select id="role" className="input" {...register("role")}>
                  <option value="donor">Support wishes (donor / angel)</option>
                  <option value="creator">Share my wishes (wish creator)</option>
                  <option value="both">Both</option>
                </select>
              </div>
            </>
          )}
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" className="input" {...register("email")} />
            {errors.email && <p className="error-text">{errors.email.message}</p>}
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} className="input" {...register("password")} />
            {errors.password && <p className="error-text">{errors.password.message}</p>}
          </div>
          <button type="submit" className="btn-primary w-full" disabled={isSubmitting}>
            {isSubmitting ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
        {mode === "login" && (
          <p className="mt-4 text-center text-sm"><Link to="/forgot-password" className="font-semibold text-brand">Forgot password?</Link></p>
        )}
      </div>
    </div>
  );
}
