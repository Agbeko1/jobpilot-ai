"use client";

import { useActionState } from "react";
import Link from "next/link";
import { register } from "../actions";
import { Alert, Field, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState } from "@/lib/types";

export default function RegisterPage() {
  const [state, action] = useActionState<ActionState, FormData>(register, {});
  const fe = state.fieldErrors ?? {};

  if (state.ok) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-[26px] font-bold">Check your email</h1>
        <p className="text-sm leading-6 text-muted">{state.message}</p>
        <Link href="/login" className="text-sm font-semibold text-brand-dark">Back to sign in</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[26px] font-bold">Create your account</h1>
        <p className="text-sm text-muted">
          Already have one? <Link href="/login" className="font-semibold text-brand-dark">Sign in</Link>
        </p>
      </div>
      <form action={action} className="flex flex-col gap-4" noValidate>
        {state.message ? <Alert>{state.message}</Alert> : null}
        <Field label="First name" name="first_name" error={fe.first_name}>
          <input id="first_name" name="first_name" defaultValue={state.values?.first_name} autoComplete="given-name" required maxLength={80} className={inputClass} aria-invalid={!!fe.first_name} />
        </Field>
        <Field label="Email" name="email" error={fe.email}>
          <input id="email" name="email" type="email" defaultValue={state.values?.email} autoComplete="email" required className={inputClass} aria-invalid={!!fe.email} />
        </Field>
        <Field label="Password" name="password" error={fe.password} hint="At least 10 characters, with a letter and a number.">
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={72} className={inputClass} aria-invalid={!!fe.password} />
        </Field>
        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-start gap-3 text-sm text-ink-soft">
            <input type="checkbox" name="terms" className="mt-1 h-[18px] w-[18px] accent-brand" />
            <span>
              I agree to the <Link href="/terms" className="font-semibold text-brand-dark">Terms</Link> and{" "}
              <Link href="/privacy" className="font-semibold text-brand-dark">Privacy policy</Link>.
            </span>
          </label>
          {fe.terms?.length ? <p className="text-xs font-medium text-bad">{fe.terms[0]}</p> : null}
        </div>
        <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
        <p className="text-center text-xs text-muted">You&apos;ll get 10 free credits to try the AI tools.</p>
      </form>
    </div>
  );
}
