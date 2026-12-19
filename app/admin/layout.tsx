import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export const metadata = { robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 bg-navy px-5 text-white sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex h-[30px] w-[30px] items-center justify-center rounded-lg bg-brand">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />
            </svg>
          </span>
          <span className="font-display text-base font-bold text-white">JobPilot Admin</span>
          <nav aria-label="Admin" className="ml-4 flex gap-1">
            <Link href="/admin/jobs" className="rounded-lg px-3 py-2 text-sm font-semibold text-white hover:bg-white/10">Job posts</Link>
          </nav>
        </div>
        <Link href="/dashboard" className="text-sm font-semibold text-[#d6dbea] hover:text-white">Back to the app</Link>
      </header>
      <main className="px-5 pb-14 pt-8 sm:px-10">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-5">{children}</div>
      </main>
    </div>
  );
}
