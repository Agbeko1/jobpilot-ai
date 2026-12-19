import Link from "next/link";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center px-5 py-10">
      <Link href="/" aria-label="JobPilot AI home" className="mb-10">
        <Logo />
      </Link>
      <main className="w-full max-w-[440px] rounded-[20px] border border-line bg-white p-8 shadow-[0_8px_30px_rgba(15,27,61,.06)] sm:p-10">
        {children}
      </main>
      <p className="mt-6 text-center text-xs text-muted">
        <Link href="/privacy" className="underline">Privacy</Link> · <Link href="/terms" className="underline">Terms</Link>
      </p>
    </div>
  );
}
