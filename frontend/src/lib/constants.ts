export const CATEGORIES: { key: string; label: string; emoji: string }[] = [
  { key: "education", label: "Education", emoji: "🎓" },
  { key: "healthcare", label: "Healthcare", emoji: "🩺" },
  { key: "family_support", label: "Family support", emoji: "🏡" },
  { key: "food_essentials", label: "Food and essentials", emoji: "🥣" },
  { key: "housing", label: "Housing and shelter", emoji: "🛖" },
  { key: "employment", label: "Employment", emoji: "🛠️" },
  { key: "small_business", label: "Small business", emoji: "🧵" },
  { key: "technology", label: "Technology", emoji: "💻" },
  { key: "children", label: "Children's wishes", emoji: "🎈" },
  { key: "disability", label: "Disability assistance", emoji: "♿" },
  { key: "elderly", label: "Elderly assistance", emoji: "🤝" },
  { key: "personal_dreams", label: "Personal dreams", emoji: "✨" },
  { key: "sports_talent", label: "Sports and talent", emoji: "🏅" },
  { key: "arts_creativity", label: "Arts and creativity", emoji: "🎨" },
  { key: "emergency", label: "Emergency support", emoji: "🚨" },
  { key: "other", label: "Other lawful needs", emoji: "🌱" },
];

export const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));
export const CATEGORY_EMOJI: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.emoji]));

export const STATUS_LABEL: Record<string, string> = {
  submitted: "Under verification",
  published: "Live",
  partially_funded: "Partially funded",
  fully_funded: "Fully funded",
  fulfilled: "Fulfilled",
  rejected: "Needs changes",
};

export const STATUS_CLASS: Record<string, string> = {
  submitted: "bg-amber-100 text-amber-800",
  published: "bg-brand-lavender text-brand",
  partially_funded: "bg-brand-lavender text-brand",
  fully_funded: "bg-emerald-100 text-emerald-800",
  fulfilled: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
};

export const URGENCY_LABEL: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  emergency: "Emergency",
};

export const FULFILMENT_OPTIONS = [
  { key: "funding", label: "Money", hint: "For costs such as a laptop, fees, or equipment. Supporters contribute funds." },
  { key: "connection", label: "Connections & referrals", hint: "For jobs and careers. Supporters share referrals, resume reviews, or introductions. Money is never requested." },
  { key: "skills", label: "Skills & mentorship", hint: "Coaching, tutoring, interview practice, or a skills session." },
];
export const FULFILMENT_LABEL: Record<string, string> = Object.fromEntries(FULFILMENT_OPTIONS.map((o) => [o.key, o.label]));

export const HELP_TYPES = [
  { key: "referral", label: "Referral at my company" },
  { key: "resume_review", label: "Resume review" },
  { key: "introduction", label: "Introduction to a hiring manager" },
  { key: "interview_prep", label: "Interview practice" },
  { key: "mentorship", label: "Mentorship" },
  { key: "skills_session", label: "Skills session" },
  { key: "other", label: "Other help" },
];

export const PAYMENT_WARNING =
  "WishBridge never asks for payment in exchange for jobs, referrals or introductions. If anyone asks you to pay a fee, stop and report them.";
