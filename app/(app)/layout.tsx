import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { isAdmin, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireUser();
  if (!profile.onboarding_completed_at) redirect("/onboarding");

  const supabase = await createClient();
  const [{ data: balance }, admin] = await Promise.all([
    supabase.from("credit_balances").select("balance").eq("user_id", user.id).maybeSingle(),
    isAdmin(),
  ]);

  return (
    <div className="min-h-screen lg:flex">
      <AppSidebar firstName={profile.first_name ?? "Your account"} credits={balance?.balance ?? 0} isAdmin={admin} />
      <main className="min-w-0 flex-1 px-5 pb-14 pt-8 sm:px-10">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}
