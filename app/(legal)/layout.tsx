import Link from "next/link";
import { Logo } from "@/components/ui";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto max-w-3xl px-5 py-6">
        <Link href="/" aria-label="JobPilot AI home"><Logo /></Link>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-5 pb-20 text-[15px] leading-7 text-ink-soft [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_ul]:list-disc [&_ul]:pl-6">
        <p className="rounded-xl border border-[#f5d9a8] bg-warn-soft px-4 py-3 text-sm text-warn">
          Draft for review. Have a qualified lawyer check this page for the US, the UK and Ghana before you take payments.
        </p>
        {children}
      </main>
    </div>
  );
}
