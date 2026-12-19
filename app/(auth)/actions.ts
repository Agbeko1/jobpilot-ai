"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth";
import type { ActionState } from "@/lib/types";

const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const email = z.email("Enter a valid email address").max(254).transform((v) => v.trim().toLowerCase());
const password = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(72, "Use 72 characters or fewer")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

// ---------------------------------------------------------------------------
const registerSchema = z.object({
  first_name: z.string().trim().min(1, "Enter your first name").max(80),
  email,
  password,
  terms: z.literal("on", { error: "You need to accept the terms to continue" }),
});

export async function register(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = { first_name: String(formData.get("first_name") ?? ""), email: String(formData.get("email") ?? "") };
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Works with Supabase's default email template (PKCE code flow).
      emailRedirectTo: `${site()}/auth/callback?next=/onboarding`,
      data: { first_name: parsed.data.first_name },
    },
  });

  if (error) {
    if (error.code === "weak_password") return { fieldErrors: { password: [error.message] }, values };
    if (error.status === 429) return { message: "Too many attempts. Please wait a few minutes and try again.", values };
    // Do not reveal whether an account already exists for this email.
    console.error("signUp failed", { code: error.code, status: error.status });
  }
  return { ok: true, message: "Check your email for a link to confirm your account. It may take a minute to arrive." };
}

// ---------------------------------------------------------------------------
const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password").max(72) });

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { message: "Please confirm your email first. Check your inbox for the link we sent.", values };
    if (error.status === 429) return { message: "Too many attempts. Please wait a few minutes and try again.", values };
    return { message: "That email and password don't match an account.", values };
  }
  redirect(safeNextPath(formData.get("next")));
}

// ---------------------------------------------------------------------------
export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ email }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${site()}/auth/callback?next=/reset-password`,
  });
  if (error?.status === 429) return { message: "Too many attempts. Please wait a few minutes and try again." };
  // Same answer whether or not the account exists.
  return { ok: true, message: "If an account uses that email, we've sent a link to reset your password." };
}

// ---------------------------------------------------------------------------
const resetSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match" });

export async function resetPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { message: "Your reset link has expired. Request a new one." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { fieldErrors: { password: ["Choose a password you haven't used here before"] } };
    if (error.code === "weak_password") return { fieldErrors: { password: [error.message] } };
    return { message: "We couldn't update your password. Please try again." };
  }
  redirect("/dashboard?notice=password-updated");
}

// ---------------------------------------------------------------------------
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
