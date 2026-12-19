import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export type SessionUser = { id: string; email: string | null };

// The signed-in user, verified on the server. Cached per request.
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return (data as Profile | null) ?? null;
});

// For private pages and actions. Signed-out users go to login; suspended
// accounts are signed out with a notice.
export async function requireUser(nextPath = "/dashboard") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const profile = await getProfile();
  if (!profile) redirect("/login?error=profile");
  if (profile.status === "suspended") redirect("/suspended");
  return { user, profile };
}

// Admin check runs in the database (is_admin reads admin_roles as definer),
// never from anything the browser sends.
export const isAdmin = cache(async (): Promise<boolean> => {
  const user = await getUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_admin");
  return !error && data === true;
});

export async function requireAdmin() {
  const ctx = await requireUser("/admin");
  if (!(await isAdmin())) redirect("/dashboard");
  return ctx;
}

// Only allow same-site relative paths after login, to prevent open redirects.
export function safeNextPath(value: unknown, fallback = "/dashboard") {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
