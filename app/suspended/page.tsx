import type { Metadata } from "next";
import { signOut } from "@/app/(auth)/actions";
import { Logo, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Account suspended", robots: { index: false } };

export default function SuspendedPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-5 px-5 text-center">
      <Logo />
      <h1 className="text-2xl font-bold">This account is suspended</h1>
      <p className="text-sm leading-6 text-muted">
        If you think this is a mistake, email support from the address you signed up with and we&apos;ll look into it.
      </p>
      <form action={signOut}>
        <button type="submit" className={buttonClass("secondary")}>Sign out</button>
      </form>
    </main>
  );
}
