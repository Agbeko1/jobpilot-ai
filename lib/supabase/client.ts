import { createBrowserClient } from "@supabase/ssr";

// Browser client. Uses only the publishable key; Row Level Security protects data.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
