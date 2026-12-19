import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { setJobStatus } from "../actions";
import { countryName } from "@/lib/countries";
import { formatDate } from "@/lib/format";
import { Alert, Badge, EmptyState, buttonClass, cn } from "@/components/ui";
import type { JobPost } from "@/lib/types";
import { todayIso } from "@/lib/time";

export const metadata: Metadata = { title: "Admin · Job posts" };

type Shown = "Live" | "Draft" | "Expired" | "Unpublished";
const FILTERS: Array<"All" | Shown> = ["All", "Live", "Draft", "Expired", "Unpublished"];
const TONE = { Live: "good", Draft: "neutral", Expired: "warn", Unpublished: "bad" } as const;
const SAVED: Record<string, string> = {
  published: "The job is live on Find jobs.",
  draft: "Saved. The job isn't visible to users until you publish it.",
  unpublished: "The job has been taken down.",
};
const ERRORS: Record<string, string> = {
  verify: "Confirm the employer and role are genuine (edit the post) before publishing it.",
  save: "That change couldn't be saved. Please try again.",
  invalid: "That request wasn't valid.",
};

function shownStatus(j: Pick<JobPost, "status" | "closes_on">, today: string): Shown {
  if (j.status === "draft") return "Draft";
  if (j.status === "unpublished") return "Unpublished";
  return j.closes_on && j.closes_on < today ? "Expired" : "Live";
}

export default async function AdminJobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const filter = z.enum(FILTERS as [string, ...string[]]).catch("All").parse(sp.filter ?? "All");
  const today = todayIso();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_posts")
    .select("id, title, company, country_code, status, closes_on, published_at, updated_at, employer_verified")
    .order("updated_at", { ascending: false })
    .limit(200);

  const rows = ((data ?? []) as JobPost[])
    .map((j) => ({ ...j, shown: shownStatus(j, today) }))
    .filter((j) => filter === "All" || j.shown === filter);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1.5 text-sm text-muted">Live posts appear on Find jobs with a &ldquo;Posted on JobPilot&rdquo; label.</p>
          <h1 className="text-[28px] font-bold">Job posts</h1>
        </div>
        <Link href="/admin/jobs/new" className={buttonClass("primary")}>Post a job</Link>
      </div>

      {sp.saved && SAVED[sp.saved] ? <Alert tone="good">{SAVED[sp.saved]}</Alert> : null}
      {sp.error && ERRORS[sp.error] ? <Alert>{ERRORS[sp.error]}</Alert> : null}
      {error ? <Alert>Job posts couldn&apos;t load. Refresh the page to try again.</Alert> : null}

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "All" ? "/admin/jobs" : `/admin/jobs?filter=${f}`}
            aria-current={filter === f ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[38px] items-center rounded-full border-[1.5px] px-3.5 text-[13px] font-semibold",
              filter === f ? "border-brand bg-brand-soft text-brand-ink" : "border-line-strong bg-white hover:border-brand",
            )}
          >
            {f}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <EmptyState
          title={filter === "All" ? "No job posts yet" : `No ${filter.toLowerCase()} posts`}
          body="Jobs you post here appear on Find jobs for every user."
          action={<Link href="/admin/jobs/new" className={buttonClass("primary")}>Post a job</Link>}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-xs font-semibold text-muted">
                <th scope="col" className="px-4 py-3">Job</th>
                <th scope="col" className="px-4 py-3">Country</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Closes</th>
                <th scope="col" className="px-4 py-3">Last change</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((j) => (
                <tr key={j.id} className="border-b border-[#eef0f6] text-sm last:border-0">
                  <td className="px-4 py-3.5">
                    <span className="block font-semibold">{j.title}</span>
                    <span className="block text-[13px] text-muted">{j.company}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">{countryName(j.country_code)}</td>
                  <td className="px-4 py-3.5"><Badge tone={TONE[j.shown]}>{j.shown}</Badge></td>
                  <td className="whitespace-nowrap px-4 py-3.5">{formatDate(j.closes_on)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-muted">{formatDate(j.updated_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <div className="flex justify-end gap-2">
                      <Link href={`/admin/jobs/${j.id}`} className={buttonClass("secondary", "min-h-9 px-3 text-[13px]")}>Edit</Link>
                      {j.shown === "Live" || j.shown === "Expired" ? (
                        <form action={setJobStatus}>
                          <input type="hidden" name="id" value={j.id} />
                          <input type="hidden" name="status" value="unpublished" />
                          <button type="submit" className={buttonClass("secondary", "min-h-9 px-3 text-[13px] text-bad")}>Unpublish</button>
                        </form>
                      ) : (
                        <form action={setJobStatus}>
                          <input type="hidden" name="id" value={j.id} />
                          <input type="hidden" name="status" value="live" />
                          <button type="submit" className={buttonClass("secondary", "min-h-9 px-3 text-[13px]")}>
                            {j.shown === "Draft" ? "Publish" : "Republish"}
                          </button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[13px] text-muted">Every publish, edit and takedown is recorded in the audit log with the admin&apos;s account and time.</p>
    </>
  );
}
