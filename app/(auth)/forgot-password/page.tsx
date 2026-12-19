import type { Metadata } from "next";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset your password" };

const NOTICES: Record<string, string> = {
  device: "Reset links only work in the browser where you asked for them. Request a new link here, then open the email on this device.",
};

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <ForgotForm notice={error ? NOTICES[error] : undefined} />;
}
