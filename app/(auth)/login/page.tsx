import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";
import { safeNextPath } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

const NOTICES: Record<string, string> = {
  confirmed: "If you've just confirmed your email, sign in to continue. If the link had expired, signing in will tell you.",
  "signed-out": "You've been signed out.",
};
const ERRORS: Record<string, string> = {
  link: "That link has expired or was already used. Request a new one.",
  profile: "We couldn't load your account. Please sign in again.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const notice = (sp.notice && NOTICES[sp.notice]) || (sp.error && ERRORS[sp.error]) || undefined;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[26px] font-bold">Welcome back</h1>
        <p className="text-sm text-muted">
          New to JobPilot? <Link href="/register" className="font-semibold text-brand-dark">Create an account</Link>
        </p>
      </div>
      <LoginForm next={safeNextPath(sp.next)} notice={notice} />
    </div>
  );
}
