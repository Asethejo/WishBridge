import type { TokenOut } from "./types";

export const API_BASE: string = (import.meta.env.VITE_API_URL as string | undefined) || "/api";

const KEYS = ["wb_access", "wb_refresh", "wb_user"];

export function getToken(): string | null {
  return localStorage.getItem("wb_access");
}

export function saveTokens(t: TokenOut) {
  localStorage.setItem("wb_access", t.access_token);
  localStorage.setItem("wb_refresh", t.refresh_token);
  localStorage.setItem("wb_user", JSON.stringify({ role: t.role, full_name: t.full_name }));
}

export function clearSession() {
  KEYS.forEach((k) => localStorage.removeItem(k));
}

export function currentUser(): { role: string; full_name: string } | null {
  const raw = localStorage.getItem("wb_user");
  return raw ? JSON.parse(raw) : null;
}

export async function api<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API_BASE + path, {
    ...opts,
    headers: { ...headers, ...(opts.headers as Record<string, string>) },
  });
  if (!res.ok) {
    let message = res.statusText || "Something went wrong";
    try {
      const j = await res.json();
      if (typeof j.detail === "string") message = j.detail;
      else if (Array.isArray(j.detail)) message = j.detail[0]?.msg ?? message;
    } catch {
      /* keep default message */
    }
    if (res.status === 401 && token) clearSession();
    throw new Error(message);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const fmtINR = (minor: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(minor / 100);
