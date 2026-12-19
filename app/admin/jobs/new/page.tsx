import type { Metadata } from "next";
import Link from "next/link";
import { JobForm } from "../job-form";

export const metadata: Metadata = { title: "Admin · Post a job" };

export default function NewJobPage() {
  return (
    <>
      <div>
        <p className="mb-1.5 text-sm"><Link href="/admin/jobs" className="font-semibold text-brand-dark">Job posts</Link> <span className="text-muted">/ New</span></p>
        <h1 className="text-[28px] font-bold">Post a job</h1>
      </div>
      <JobForm />
    </>
  );
}
