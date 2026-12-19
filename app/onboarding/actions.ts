"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), schema.nullable());

const schema = z.object({
  first_name: z.string().trim().min(1, "Enter your first name").max(80),
  career_field: z.string().trim().min(2, "Choose or type your field").max(120),
  employment_status: z.enum(["employed", "looking", "student", "changing", "freelance"], { error: "Pick the closest match" }),
  country: z.enum(["US", "UK", "Other"], { error: "Pick where you're job hunting" }),
  years_experience: z.enum(["lt1", "1-3", "3-5", "5-10", "10+"], { error: "Pick a range" }),
  career_goals: optional(z.string().trim().max(2000)),
  preferred_job_type: optional(z.enum(["full-time", "part-time", "contract", "remote", "hybrid"])),
});

export async function completeOnboarding(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireUser("/onboarding");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { message: "Some answers need another look.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ ...parsed.data, onboarding_step: 7, onboarding_completed_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) {
    console.error("onboarding update failed", error.code);
    return { message: "We couldn't save your answers. Please try again." };
  }
  redirect("/dashboard");
}
