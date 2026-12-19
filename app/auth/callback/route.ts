import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth";

// Return address for Supabase's default email links (sign-up confirmation and
// password reset) and for OAuth sign-in later. Supabase verifies the link,
// then sends the browser here with a one-time `code`.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }

  // The code can only be exchanged in the browser that started the request.
  // If someone opens the email on another device, their email is still
  // confirmed, so ask them to sign in (or to restart a password reset).
  if (next === "/reset-password") {
    return NextResponse.redirect(new URL("/forgot-password?error=device", origin));
  }
  if (searchParams.get("error_code") === "otp_expired") {
    return NextResponse.redirect(new URL("/login?error=link", origin));
  }
  return NextResponse.redirect(new URL("/login?notice=confirmed", origin));
}
