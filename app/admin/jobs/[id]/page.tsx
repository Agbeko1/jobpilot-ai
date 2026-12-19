import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { JobForm } from "../job-form";
import type { JobPost } from "@/lib/types";

export const metadata: Metadata = { title: "Admin · Edit job" };

export default async function EditJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from("job_posts").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const job = data as JobPost;

  return (
    <>
      <div>
        <p className="mb-1.5 text-sm"><Link href="/admin/jobs" className="font-semibold text-brand-dark">Job posts</Link> <span className="text-muted">/ Edit</span></p>
        <h1 className="text-[28px] font-bold">{job.title}</h1>
      </div>
      <JobForm job={job} />
    </>
  );
}
