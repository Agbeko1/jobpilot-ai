"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { saveJobPost } from "../actions";
import { COUNTRIES, CURRENCIES, countryName } from "@/lib/countries";
import { Alert, Badge, Field, buttonClass, cn, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState, JobPost } from "@/lib/types";

export function JobForm({ job }: { job?: JobPost }) {
  const [state, action] = useActionState<ActionState, FormData>(saveJobPost, {});
  const fe = state.fieldErrors ?? {};
  const sv = state.values;
  const alertRef = useRef<HTMLDivElement>(null);

  // React resets a form after each submit. After an error we refill it from
  // what was submitted (state.values); otherwise from the saved job.
  const dv = (key: keyof JobPost & string): string => {
    if (sv && key in sv) return sv[key] ?? "";
    const v = job?.[key];
    return v == null ? "" : String(v);
  };
  const verifiedDefault = sv ? sv.employer_verified === "on" : Boolean(job?.employer_verified);

  const [method, setMethod] = useState<"url" | "email">(job?.apply_method ?? "url");
  const [preview, setPreview] = useState({
    title: job?.title ?? "",
    company: job?.company ?? "",
    country: job?.country_code ?? "",
    city: job?.city ?? "",
  });

  // Bring the error summary into view so the problem is never off-screen.
  useEffect(() => {
    if (state.message) alertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [state]);

  const err = (k: string) => fe[k];
  const inv = (k: string) => (fe[k]?.length ? true : undefined);
  const isLive = job?.status === "live";
  // Changing the key after each result remounts inputs so refilled defaults show.
  const formKey = sv ? JSON.stringify(sv).length + ":" + Object.keys(fe).join(",") : "initial";

  return (
    <div className="flex flex-wrap items-start gap-5">
      <form key={formKey} action={action} noValidate className="flex min-w-0 flex-[1.6_1_520px] flex-col gap-4 rounded-2xl border border-line bg-white p-6">
        {job ? <input type="hidden" name="id" value={job.id} /> : null}
        {state.message ? <div ref={alertRef}><Alert>{state.message}</Alert></div> : null}

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Job title *" name="title" error={err("title")}>
            <input id="title" name="title" defaultValue={dv("title")} maxLength={200} required className={inputClass} aria-invalid={inv("title")}
              onChange={(e) => setPreview((p) => ({ ...p, title: e.target.value }))} />
          </Field>
          <Field label="Company *" name="company" error={err("company")}>
            <input id="company" name="company" defaultValue={dv("company")} maxLength={200} required className={inputClass} aria-invalid={inv("company")}
              onChange={(e) => setPreview((p) => ({ ...p, company: e.target.value }))} />
          </Field>
          <Field label="Country *" name="country_code" error={err("country_code")}>
            <select id="country_code" name="country_code" defaultValue={dv("country_code")} required className={inputClass} aria-invalid={inv("country_code")}
              onChange={(e) => setPreview((p) => ({ ...p, country: e.target.value }))}>
              <option value="" disabled>Choose a country</option>
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="City or region" name="city" error={err("city")} hint="Leave empty for fully remote roles.">
            <input id="city" name="city" defaultValue={dv("city")} maxLength={120} className={inputClass}
              onChange={(e) => setPreview((p) => ({ ...p, city: e.target.value }))} />
          </Field>
          <Field label="Employment type *" name="employment_type" error={err("employment_type")}>
            <select id="employment_type" name="employment_type" defaultValue={dv("employment_type") || "full-time"} className={inputClass}>
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
              <option value="temporary">Temporary</option>
            </select>
          </Field>
          <Field label="Work setting *" name="work_setting" error={err("work_setting")}>
            <select id="work_setting" name="work_setting" defaultValue={dv("work_setting") || "on-site"} className={inputClass}>
              <option value="on-site">On-site</option>
              <option value="hybrid">Hybrid</option>
              <option value="remote">Remote</option>
            </select>
          </Field>
        </div>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[13px] font-semibold">Salary range <span className="font-normal text-muted">(optional)</span></legend>
          <div className="grid grid-cols-[110px_1fr_1fr] gap-2">
            <select name="salary_currency" aria-label="Currency" defaultValue={dv("salary_currency")} className={inputClass} aria-invalid={inv("salary_currency")}>
              <option value="">Currency</option>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input name="salary_min" aria-label="Minimum yearly salary" inputMode="numeric" placeholder="Minimum" defaultValue={dv("salary_min")} className={inputClass} aria-invalid={inv("salary_min")} />
            <input name="salary_max" aria-label="Maximum yearly salary" inputMode="numeric" placeholder="Maximum" defaultValue={dv("salary_max")} className={inputClass} aria-invalid={inv("salary_max")} />
          </div>
          {(err("salary_currency") ?? err("salary_min") ?? err("salary_max"))?.length ? (
            <p className="text-xs font-medium text-bad">{(err("salary_currency") ?? err("salary_min") ?? err("salary_max"))![0]}</p>
          ) : <p className="text-xs text-muted">Yearly amounts.</p>}
        </fieldset>

        <Field label="Description *" name="description" error={err("description")} hint="At least 50 characters: what the role involves and what applicants need. Line breaks are kept.">
          <textarea id="description" name="description" defaultValue={dv("description")} rows={9} maxLength={20000} required className={cn(inputClass, "resize-y leading-6")} aria-invalid={inv("description")} />
        </Field>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="How to apply *" name="apply_method" error={err("apply_method")}>
            <select id="apply_method" name="apply_method" value={method} onChange={(e) => setMethod(e.target.value as "url" | "email")} className={inputClass}>
              <option value="url">Link to application page</option>
              <option value="email">Email address</option>
            </select>
          </Field>
          {method === "url" ? (
            <Field label="Application link *" name="apply_url" error={err("apply_url")} hint="Must start with https://">
              <input id="apply_url" name="apply_url" type="url" defaultValue={dv("apply_url")} placeholder="https://" className={inputClass} aria-invalid={inv("apply_url")} />
            </Field>
          ) : (
            <Field label="Application email *" name="apply_email" error={err("apply_email")}>
              <input id="apply_email" name="apply_email" type="email" defaultValue={dv("apply_email")} className={inputClass} aria-invalid={inv("apply_email")} />
            </Field>
          )}
          <Field label="Closing date" name="closes_on" error={err("closes_on")} hint="The post comes down automatically after this date.">
            <input id="closes_on" name="closes_on" type="date" defaultValue={dv("closes_on")} className={inputClass} aria-invalid={inv("closes_on")} />
          </Field>
        </div>

        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-center gap-2.5 text-sm">
            <input type="checkbox" name="employer_verified" defaultChecked={verifiedDefault} className="h-[18px] w-[18px] accent-brand" />
            I&apos;ve confirmed this employer and role are genuine
          </label>
          {err("employer_verified")?.length ? <p className="text-xs font-medium text-bad">{err("employer_verified")![0]}</p> : null}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-[#eef0f6] pt-4">
          <Link href="/admin/jobs" className={buttonClass("secondary")}>Cancel</Link>
          <SubmitButton name="intent" value="draft" variant="secondary" pendingText="Saving…">
            {job ? "Save changes" : "Save as draft"}
          </SubmitButton>
          {!isLive ? <SubmitButton name="intent" value="publish" pendingText="Publishing…">Publish job</SubmitButton> : null}
        </div>
      </form>

      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-3" aria-label="Preview">
        <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">Preview on Find jobs</p>
        <div className="flex flex-col gap-1.5 rounded-[14px] border-[1.5px] border-line bg-white p-4">
          <span className="text-[15px] font-semibold">{preview.title || "Job title"}</span>
          <span className="text-[13px] text-muted">
            {preview.company || "Company"} · {preview.city ? `${preview.city}, ` : ""}{preview.country ? countryName(preview.country) : "Country"}
          </span>
          <span className="pt-0.5"><Badge tone="brand">Posted on JobPilot</Badge></span>
        </div>
        <p className="text-[13px] leading-6 text-muted">
          Publishing makes the job visible to every user straight away. Applicants use your link or email; JobPilot doesn&apos;t collect applications.
        </p>
      </aside>
    </div>
  );
}
