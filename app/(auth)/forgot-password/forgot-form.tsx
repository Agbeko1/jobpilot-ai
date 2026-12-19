"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "../actions";
import { Alert, Field, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState } from "@/lib/types";

export function ForgotForm({ notice }: { notice?: string }) {
  const [state, action] = useActionState<ActionState, FormData>(requestPasswordReset, {});
  const fe = state.fieldErrors ?? {};
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[26px] font-bold">Reset your password</h1>
        <p className="text-sm text-muted">Enter your email and we&apos;ll send you a link to choose a new password.</p>
      </div>
      {notice && !state.ok ? <Alert tone="warn">{notice}</Alert> : null}
      {state.ok ? (
        <Alert tone="good">{state.message}</Alert>
      ) : (
        <form action={action} className="flex flex-col gap-4" noValidate>
          {state.message ? <Alert>{state.message}</Alert> : null}
          <Field label="Email" name="email" error={fe.email}>
            <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} aria-invalid={!!fe.email} />
          </Field>
          <SubmitButton pendingText="Sending…">Send reset link</SubmitButton>
        </form>
      )}
      <Link href="/login" className="text-sm font-semibold text-brand-dark">Back to sign in</Link>
    </div>
  );
}
