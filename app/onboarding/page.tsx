import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your profile", robots: { index: false } };

export default async function OnboardingPage() {
  const { profile } = await requireUser("/onboarding");
  if (profile.onboarding_completed_at) redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col items-center gap-7 px-5 pb-14 pt-8">
      <div className="flex w-full max-w-[680px] items-center">
        <Logo />
      </div>
      <OnboardingForm initialFirstName={profile.first_name ?? ""} />
      <p className="text-[13px] text-muted">You can change these answers later.</p>
    </div>
  );
}
