import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COUNTRIES, COUNTRY_CODES, countryName } from "@/lib/countries";
import { formatJobType, formatPlace, formatSalary, timeAgo, formatDate } from "@/lib/format";
import { Badge, Card, EmptyState, buttonClass, cn, inputClass } from "@/components/ui";
import { ApplyByEmail } from "@/components/apply-by-email";
import { isoDaysAgo, todayIso } from "@/lib/time";
import type { JobPost } from "@/lib/types";

export const metadata: Metadata = { title: "Find jobs" };

const QUICK = ["REMOTE", "US", "GB", "CA", "DE", "GH", "NG", "IN"] as const;

const paramsSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  country: z.enum(COUNTRY_CODES).optional().catch(undefined),
  posted: z.enum(["1", "7", "30"]).optional().catch(undefined),
  id: z.uuid().optional().catch(undefined),
});

function href(params: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && sp.set(k, v));
  const s = sp.toString();
  return s ? `/jobs?${s}` : "/jobs";
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("/jobs");
  const raw = await searchParams;
  const flat = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const { q, country, posted, id } = paramsSchema.parse(flat);

  const supabase = await createClient();
  let query = supabase
    .from("job_posts")
    .select("*")
    .eq("status", "live")
    // Admins can read every post through RLS, so filter expired ones explicitly.
    .or(`closes_on.is.null,closes_on.gte.${todayIso()}`)
    .order("published_at", { ascending: false })
    .limit(50);
  if (country) query = query.eq("country_code", country);
  if (posted) query = query.gte("published_at", isoDaysAgo(Number(posted)));
  if (q) query = query.textSearch("search", q, { type: "websearch", config: "simple" });

  const { data, error } = await query;
  const jobs = (data ?? []) as JobPost[];
  const selected = jobs.find((j) => j.id === id) ?? jobs[0];
  const base = { q, country, posted };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1.5 text-sm text-muted">Jobs posted by the JobPilot team. Listings from partner job boards are coming next.</p>
          <h1 className="text-[28px] font-bold">Find jobs</h1>
        </div>
      </div>

      <form role="search" action="/jobs" className="grid gap-3 rounded-2xl border border-line bg-white p-[18px] sm:grid-cols-2 lg:grid-cols-[2fr_1.3fr_1fr_auto] lg:items-end">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q" className="text-[13px] font-semibold">Job title or keyword</label>
          <input id="q" name="q" defaultValue={q} maxLength={100} placeholder="For example: product designer" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="country" className="text-[13px] font-semibold">Country</label>
          <select id="country" name="country" defaultValue={country ?? ""} className={inputClass}>
            <option value="">All countries</option>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="posted" className="text-[13px] font-semibold">Posted</label>
          <select id="posted" name="posted" defaultValue={posted ?? ""} className={inputClass}>
            <option value="">Any time</option>
            <option value="1">Last 24 hours</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </div>
        <button type="submit" className={buttonClass("primary")}>Search jobs</button>
      </form>

      <nav aria-label="Quick country filter" className="flex flex-wrap gap-2">
        <Link href={href({ ...base, country: undefined })} aria-current={!country ? "page" : undefined} className={chip(!country)}>All countries</Link>
        {QUICK.map((c) => (
          <Link key={c} href={href({ ...base, country: c })} aria-current={country === c ? "page" : undefined} className={chip(country === c)}>
            {c === "REMOTE" ? "Remote" : countryName(c)}
          </Link>
        ))}
      </nav>

      {error ? (
        <EmptyState title="Jobs couldn't load" body="Please refresh the page. If it keeps happening, try again in a few minutes." />
      ) : jobs.length === 0 ? (
        <EmptyState
          title={country || q || posted ? "No jobs match these filters" : "No jobs posted yet"}
          body={country || q || posted ? "Try another country or a broader keyword." : "New jobs will appear here as soon as they're posted."}
          action={country || q || posted ? <Link href="/jobs" className={buttonClass("secondary")}>Clear filters</Link> : undefined}
        />
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <section aria-label="Results" className="flex min-w-0 flex-[1_1_380px] flex-col gap-2.5">
            <p className="text-[13px] text-muted">{jobs.length} {jobs.length === 1 ? "job" : "jobs"} · newest first</p>
            {jobs.map((j) => {
              const active = j.id === selected?.id;
              return (
                <Link
                  key={j.id}
                  href={href({ ...base, id: j.id })}
                  scroll={false}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "flex flex-col gap-1.5 rounded-[14px] border-[1.5px] bg-white p-4",
                    active ? "border-brand bg-[#f7f4ff]" : "border-line hover:border-line-strong",
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2.5">
                    <span className="text-[15px] font-semibold">{j.title}</span>
                    <span className="shrink-0 text-xs text-muted">{timeAgo(j.published_at)}</span>
                  </span>
                  <span className="text-[13px] text-muted">{j.company} · {formatPlace(j)}</span>
                  <span className="flex flex-wrap gap-1.5 pt-0.5">
                    <Badge tone="brand">Posted on JobPilot</Badge>
                    <Badge tone="neutral">{formatSalary(j)}</Badge>
                  </span>
                </Link>
              );
            })}
          </section>

          {selected ? (
            <Card className="flex min-w-0 flex-[1.4_1_480px] flex-col gap-4 p-7">
              <article aria-labelledby="job-title" className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <h2 id="job-title" className="text-[22px] font-bold">{selected.title}</h2>
                  <p className="text-sm text-muted">
                    {selected.company} · {formatPlace(selected)} · posted {timeAgo(selected.published_at)}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Badge tone="neutral">{formatSalary(selected)}</Badge>
                    <Badge tone="neutral">{formatJobType(selected)}</Badge>
                    {selected.closes_on ? <Badge tone="warn">Closes {formatDate(selected.closes_on)}</Badge> : null}
                  </div>
                </div>
                <div className="whitespace-pre-line text-[15px] leading-7 text-ink-soft">{selected.description}</div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef0f6] pt-4">
                  <p className="max-w-[420px] text-[13px] text-muted">
                    You apply directly with the employer. JobPilot never applies for you or shares your details.
                  </p>
                  {selected.apply_method === "url" && selected.apply_url ? (
                    <a href={selected.apply_url} target="_blank" rel="noopener noreferrer nofollow" className={buttonClass("primary")}>
                      Apply on employer&apos;s site<span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : selected.apply_email ? (
                    <ApplyByEmail email={selected.apply_email} jobTitle={selected.title} company={selected.company} />
                  ) : null}
                </div>
              </article>
            </Card>
          ) : null}
        </div>
      )}
    </>
  );
}

function chip(active: boolean) {
  return cn(
    "inline-flex min-h-[38px] items-center rounded-full border-[1.5px] px-3.5 text-[13px] font-semibold",
    active ? "border-brand bg-brand-soft text-brand-ink" : "border-line-strong bg-white text-ink hover:border-brand",
  );
}
