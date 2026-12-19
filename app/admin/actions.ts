"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COUNTRY_CODES, CURRENCIES } from "@/lib/countries";
import type { ActionState } from "@/lib/types";

// Every admin action re-checks the admin role on the server, and the database
// checks it again through RLS. The audit trigger records each change.

// Missing fields (e.g. the apply box that isn't shown) and blank ones become null.
const optionalText = (max: number) =>
  z.preprocess((v) => (v == null || (typeof v === "string" && v.trim() === "") ? null : v), z.string().trim().max(max).nullable());
const optionalInt = z.preprocess(
  (v) => (v === "" || v == null ? null : Number(String(v).replace(/[,\s]/g, ""))),
  z.number().int("Use a whole number").min(0).max(100_000_000).nullable(),
);

const jobSchema = z
  .object({
    title: z.string().trim().min(2, "Enter a job title").max(200),
    company: z.string().trim().min(1, "Enter the company").max(200),
    country_code: z.enum(COUNTRY_CODES, { error: "Choose a country" }),
    city: optionalText(120),
    employment_type: z.enum(["full-time", "part-time", "contract", "internship", "temporary"]),
    work_setting: z.enum(["remote", "hybrid", "on-site"]),
    salary_currency: z.preprocess((v) => (v == null || v === "" ? null : v), z.enum(CURRENCIES).nullable()),
    salary_min: optionalInt,
    salary_max: optionalInt,
    description: z.string().trim().min(50, "Write at least 50 characters").max(20000),
    apply_method: z.enum(["url", "email"]),
    apply_url: optionalText(2000),
    apply_email: optionalText(254),
    closes_on: z.preprocess((v) => (v == null || v === "" ? null : v), z.iso.date("Use a valid date").nullable()),
    employer_verified: z.preprocess((v) => v === "on", z.boolean()),
    intent: z.enum(["draft", "publish"]),
  })
  .superRefine((v, ctx) => {
    if (v.apply_method === "url") {
      if (!v.apply_url) ctx.addIssue({ code: "custom", path: ["apply_url"], message: "Add the application link" });
      else if (!/^https:\/\/[^\s]+\.[^\s]+/i.test(v.apply_url)) ctx.addIssue({ code: "custom", path: ["apply_url"], message: "Use a full https:// link" });
    }
    if (v.apply_method === "email") {
      if (!v.apply_email || !z.email().safeParse(v.apply_email).success) ctx.addIssue({ code: "custom", path: ["apply_email"], message: "Add a valid email address" });
    }
    if ((v.salary_min != null || v.salary_max != null) && !v.salary_currency) {
      ctx.addIssue({ code: "custom", path: ["salary_currency"], message: "Choose a currency" });
    }
    if (v.salary_min != null && v.salary_max != null && v.salary_max < v.salary_min) {
      ctx.addIssue({ code: "custom", path: ["salary_max"], message: "Maximum must be at least the minimum" });
    }
    if (v.closes_on && v.closes_on < new Date().toISOString().slice(0, 10)) {
      ctx.addIssue({ code: "custom", path: ["closes_on"], message: "Closing date can't be in the past" });
    }
    if (v.intent === "publish" && !v.employer_verified) {
      ctx.addIssue({ code: "custom", path: ["employer_verified"], message: "Confirm the employer and role are genuine before publishing" });
    }
  });

const FIELD_LABELS: Record<string, string> = {
  title: "job title",
  company: "company",
  country_code: "country",
  city: "city",
  employment_type: "employment type",
  work_setting: "work setting",
  salary_currency: "salary currency",
  salary_min: "minimum salary",
  salary_max: "maximum salary",
  description: "description",
  apply_method: "how to apply",
  apply_url: "application link",
  apply_email: "application email",
  closes_on: "closing date",
  employer_verified: "employer confirmation",
};

// What the admin typed, sent back on error so the form can show it again
// (React resets forms after every submit).
function textValues(formData: FormData) {
  const out: Record<string, string> = {};
  formData.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  });
  return out;
}

export async function saveJobPost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = formData.get("id");
  const jobId = typeof id === "string" && id ? z.uuid().safeParse(id).data : undefined;
  if (typeof id === "string" && id && !jobId) return { message: "That job post doesn't exist." };

  const values = textValues(formData);
  const parsed = jobSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors as Record<string, string[] | undefined>;
    const names = Object.keys(fieldErrors).map((k) => FIELD_LABELS[k] ?? k);
    return {
      message: `Please fix: ${names.join(", ")}.`,
      fieldErrors,
      values,
    };
  }

  const { intent, ...v } = parsed.data;
  const row = {
    ...v,
    apply_url: v.apply_method === "url" ? v.apply_url : null,
    apply_email: v.apply_method === "email" ? v.apply_email : null,
    salary_currency: v.salary_min == null && v.salary_max == null ? null : v.salary_currency,
    ...(intent === "publish" ? { status: "live" as const } : jobId ? {} : { status: "draft" as const }),
  };

  const supabase = await createClient();
  const { error } = jobId
    ? await supabase.from("job_posts").update(row).eq("id", jobId)
    : await supabase.from("job_posts").insert(row);

  if (error) {
    console.error("saveJobPost failed", error.code, error.message);
    return { message: "The job couldn't be saved. Check the fields and try again.", values };
  }
  revalidatePath("/admin/jobs");
  revalidatePath("/jobs");
  redirect(`/admin/jobs?saved=${intent === "publish" ? "published" : "draft"}`);
}

const statusSchema = z.object({ id: z.uuid(), status: z.enum(["live", "unpublished"]) });

export async function setJobStatus(formData: FormData) {
  await requireAdmin();
  const parsed = statusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/jobs?error=invalid");

  const supabase = await createClient();
  const { error } = await supabase.from("job_posts").update({ status: parsed.data.status }).eq("id", parsed.data.id);
  if (error) {
    // Most often: publishing a post whose employer isn't verified yet.
    redirect(`/admin/jobs?error=${error.code === "23514" ? "verify" : "save"}`);
  }
  revalidatePath("/admin/jobs");
  revalidatePath("/jobs");
  redirect(`/admin/jobs?saved=${parsed.data.status === "live" ? "published" : "unpublished"}`);
}
