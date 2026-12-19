import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card, EmptyState, buttonClass } from "@/components/ui";
import { formatPlace, formatDate, timeAgo } from "@/lib/format";
import type { JobPost } from "@/lib/types";
import { greetingNow, longDateToday, todayIso } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard" };

const ACTIVE = ["interested", "preparing", "applied", "interview", "assessment"];

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { user, profile } = await requireUser("/dashboard");
  const { notice } = await searchParams;
  const supabase = await createClient();
  const today = todayIso();

  const [balanceRes, subRes, appsRes, deadlinesRes, jobsRes] = await Promise.all([
    supabase.from("credit_balances").select("balance").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("subscriptions")
      .select("status, current_period_end, plans(name)")
      .eq("user_id", user.id)
      .in("status", ["active", "non_renewing", "attention"])
      .maybeSingle(),
    supabase.from("job_applications").select("status"),
    supabase
      .from("job_applications")
      .select("id, company, job_title, deadline")
      .gte("deadline", today)
      .in("status", ACTIVE)
      .order("deadline", { ascending: true })
      .limit(3),
    supabase
      .from("job_posts")
      .select("id, title, company, city, country_code, published_at")
      .eq("status", "live")
      .or(`closes_on.is.null,closes_on.gte.${today}`)
      .order("published_at", { ascending: false })
      .limit(4),
  ]);

  const statuses = (appsRes.data ?? []).map((a) => a.status as string);
  const count = (s: string[]) => statuses.filter((x) => s.includes(x)).length;
  const stats = [
    { label: "Active applications", value: count(ACTIVE) },
    { label: "Interviews", value: count(["interview"]) },
    { label: "Offers", value: count(["offer"]) },
    { label: "Rejections", value: count(["rejected"]) },
  ];

  const sub = subRes.data as { status: string; current_period_end: string | null; plans: { name: string } | null } | null;
  const credits = balanceRes.data?.balance ?? 0;
  const jobs = (jobsRes.data ?? []) as Pick<JobPost, "id" | "title" | "company" | "city" | "country_code" | "published_at">[];
  const deadlines = deadlinesRes.data ?? [];
  const loadFailed = [balanceRes, appsRes, jobsRes].some((r) => r.error);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1.5 text-sm text-muted">
            {longDateToday()}
          </p>
          <h1 className="text-[30px] font-bold leading-tight">
            {greetingNow()}
            {profile.first_name ? `, ${profile.first_name}` : ""}
          </h1>
        </div>
        <Link href="/jobs" className={buttonClass("primary")}>Find jobs</Link>
      </div>

      {notice === "password-updated" ? <Alert tone="good">Your password has been updated.</Alert> : null}
      {loadFailed ? <Alert>Some of your dashboard couldn&apos;t load. Refresh the page to try again.</Alert> : null}

      <section aria-label="Account summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex flex-col gap-1.5 p-5">
          <span className="text-[13px] text-muted">Credits available</span>
          <span className="font-display text-3xl font-bold">{credits}</span>
          <span className="text-[13px] text-muted">{sub ? "Monthly allowance" : "Free starter credits"}</span>
        </Card>
        <Card className="flex flex-col gap-1.5 p-5">
          <span className="text-[13px] text-muted">Plan</span>
          <span className="font-display text-xl font-bold">{sub?.plans?.name ?? "Free"}</span>
          <span className="text-[13px] text-muted">
            {sub?.current_period_end ? `Renews ${formatDate(sub.current_period_end)}` : "Paid plans launch soon"}
          </span>
        </Card>
        {stats.slice(0, 2).map((s) => (
          <Card key={s.label} className="flex flex-col gap-1.5 p-5">
            <span className="text-[13px] text-muted">{s.label}</span>
            <span className="font-display text-3xl font-bold">{s.value}</span>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold">Upcoming deadlines</h2>
          </div>
          {deadlines.length ? (
            <ul className="flex flex-col gap-2">
              {deadlines.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl bg-canvas p-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{d.job_title}</span>
                    <span className="block text-[13px] text-muted">{d.company}</span>
                  </span>
                  <Badge tone="warn">{formatDate(d.deadline)}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No deadlines yet"
              body="Once the application tracker launches, deadlines for jobs you save will show here."
            />
          )}
        </Card>

        <Card className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold">New on JobPilot</h2>
            <Link href="/jobs" className="text-[13px] font-semibold text-brand-dark">All jobs</Link>
          </div>
          {jobs.length ? (
            <ul className="flex flex-col">
              {jobs.map((j) => (
                <li key={j.id} className="border-b border-[#eef0f6] last:border-0">
                  <Link href={`/jobs?id=${j.id}`} className="flex justify-between gap-3 py-3 hover:text-brand-dark">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{j.title}</span>
                      <span className="block text-[13px] text-muted">{j.company} · {formatPlace(j)}</span>
                    </span>
                    <span className="shrink-0 text-[13px] text-muted">{timeAgo(j.published_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No jobs posted yet" body="Jobs posted by the JobPilot team will appear here first." />
          )}
        </Card>
      </div>
    </>
  );
}
