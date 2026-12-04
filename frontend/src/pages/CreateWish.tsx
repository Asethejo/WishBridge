import { celebrate } from "../lib/celebrate";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Sparkles, ShieldCheck } from "lucide-react";
import { api, fmtINR } from "../lib/api";
import { CATEGORIES, CATEGORY_LABEL, URGENCY_LABEL } from "../lib/constants";

const schema = z.object({
  title: z.string().min(5, "At least 5 characters").max(160),
  description: z.string().min(30, "Tell us a little more (30+ characters)").max(4000),
  category: z.string().min(1, "Choose a category"),
  amount: z.number({ invalid_type_error: "Enter an amount" }).min(100, "Minimum ₹100").max(10000000, "Maximum ₹1,00,00,000"),
  city: z.string().min(2, "Enter a city or region"),
  urgency: z.enum(["low", "medium", "high", "emergency"]),
  deadline: z.string().optional(),
  anonymous: z.boolean(),
  consent: z.boolean().refine((v) => v, { message: "Please confirm the declaration" }),
});
type FormValues = z.infer<typeof schema>;

export default function CreateWish() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState<1 | 2>(1);
  const [suggestion, setSuggestion] = useState<{ category: string; confidence: number } | null>(null);

  const { register, handleSubmit, trigger, getValues, setValue, watch, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: { title: "", description: "", category: "", amount: 1000, city: "", urgency: "medium", deadline: "", anonymous: true, consent: false },
    });
  const values = watch();

  const next = async () => {
    const ok = await trigger(["title", "description", "category", "amount", "city", "urgency"]);
    if (ok) setStep(2);
  };

  const suggestCategory = async () => {
    const text = getValues("description");
    if (text.trim().length < 10) return toast.error("Write a few sentences first");
    try {
      const r = await api<{ category: string; confidence: number }>("/ai/classify-wish", {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      setValue("category", r.category, { shouldValidate: true });
      setSuggestion(r);
      toast.success("Category suggested. You can change it anytime.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onSubmit = async (v: FormValues) => {
    try {
      await api("/wishes", {
        method: "POST",
        body: JSON.stringify({
          title: v.title,
          description: v.description,
          category: v.category,
          amount_minor: Math.round(v.amount * 100),
          city: v.city,
          urgency: v.urgency,
          anonymous: v.anonymous,
          deadline: v.deadline || null,
        }),
      });
      celebrate();
      toast.success("Wish submitted for verification 🌟");
      qc.invalidateQueries({ queryKey: ["my-wishes"] });
      navigate("/dashboard");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold md:text-4xl">Make a wish</h1>
        <p className="mt-2 opacity-75">Every wish is verified by our team before it appears to supporters.</p>
        <ol className="mt-4 flex gap-3 text-sm font-semibold" aria-label="Progress">
          <li className={step === 1 ? "text-brand" : "opacity-50"}>1 · Your wish</li>
          <li className={step === 2 ? "text-brand" : "opacity-50"}>2 · Preview & submit</li>
        </ol>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <section className={`card space-y-5 p-6 md:p-8 ${step === 1 ? "" : "hidden"}`}>
          <div>
            <label className="label" htmlFor="title">Wish title</label>
            <input id="title" className="input" placeholder="A laptop for my programming course" {...register("title")} />
            {errors.title && <p className="error-text">{errors.title.message}</p>}
          </div>
          <div>
            <label className="label" htmlFor="description">Describe your wish</label>
            <textarea id="description" rows={5} className="input" placeholder="What is needed, why it matters, and how it will be used." {...register("description")} />
            {errors.description && <p className="error-text">{errors.description.message}</p>}
            <button type="button" onClick={suggestCategory} className="btn-ghost mt-3 !py-1.5 text-sm">
              <Sparkles size={14} /> Suggest a category
            </button>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="category">Category</label>
              <select id="category" className="input" {...register("category")}>
                <option value="">Choose…</option>
                {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              {suggestion && (
                <p className="mt-1 text-xs opacity-70">
                  Suggested: {CATEGORY_LABEL[suggestion.category]} · model confidence {Math.round(suggestion.confidence * 100)}%
                </p>
              )}
              {errors.category && <p className="error-text">{errors.category.message}</p>}
            </div>
            <div>
              <label className="label" htmlFor="amount">Amount needed (₹)</label>
              <input id="amount" type="number" min={100} className="input" {...register("amount", { valueAsNumber: true })} />
              {errors.amount && <p className="error-text">{errors.amount.message}</p>}
            </div>
            <div>
              <label className="label" htmlFor="city">City or region</label>
              <input id="city" className="input" {...register("city")} />
              {errors.city && <p className="error-text">{errors.city.message}</p>}
            </div>
            <div>
              <label className="label" htmlFor="urgency">Urgency</label>
              <select id="urgency" className="input" {...register("urgency")}>
                {(["low", "medium", "high", "emergency"] as const).map((u) => <option key={u} value={u}>{URGENCY_LABEL[u]}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="deadline">Deadline (optional)</label>
              <input id="deadline" type="date" className="input" {...register("deadline")} />
            </div>
            <label className="flex items-center gap-2 self-end text-sm">
              <input type="checkbox" className="h-4 w-4 accent-brand" {...register("anonymous")} />
              Keep my name hidden from the public
            </label>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={next} className="btn-primary">Continue to preview</button>
          </div>
        </section>

        {step === 2 && (
          <section className="space-y-6">
            <div className="card overflow-hidden">
              <div className="h-24 bg-gradient-to-br from-brand-lavender via-white to-brand-gold/40 dark:from-brand/30 dark:to-brand-gold/20" />
              <div className="space-y-3 p-6">
                <span className="badge bg-brand-lavender text-brand dark:bg-white/10 dark:text-brand-lavender">{CATEGORY_LABEL[values.category] ?? "Category"}</span>
                <h2 className="text-2xl font-extrabold">{values.title}</h2>
                <p className="whitespace-pre-line opacity-80">{values.description}</p>
                <p className="text-sm opacity-70">
                  {fmtINR(Math.round((values.amount || 0) * 100))} · {values.city} · {URGENCY_LABEL[values.urgency]} urgency ·{" "}
                  {values.anonymous ? "Anonymous profile" : "Name shown to supporters"}
                </p>
              </div>
            </div>
            <div className="card space-y-4 p-6">
              <div className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} /> Declaration</div>
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" {...register("consent")} />
                <span>I confirm this request is truthful, that I will provide verification documents if asked, and that I understand donations are routed only through the platform.</span>
              </label>
              {errors.consent && <p className="error-text">{errors.consent.message}</p>}
              <div className="flex flex-wrap justify-between gap-3 pt-2">
                <button type="button" className="btn-ghost" onClick={() => setStep(1)}>Back to edit</button>
                <button type="submit" className="btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? "Submitting…" : "Submit for verification"}
                </button>
              </div>
            </div>
          </section>
        )}
      </form>
    </div>
  );
}
