import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

// Service client. It BYPASSES Row Level Security, so use it only on the server,
// only after checking who the user is, and only for work users must not do
// themselves (credit ledger, payments, webhooks).
export function createAdminClient() {
  const e = env();
  return createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
