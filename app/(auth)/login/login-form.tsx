"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login } from "../actions";
import { Alert, Field, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState } from "@/lib/types";

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [state, action] = useActionState<ActionState, FormData>(login, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {notice ? <Alert tone="good">{notice}</Alert> : null}
      {state.message ? <Alert>{state.message}</Alert> : null}
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" error={fe.email}>
        <input id="email" name="email" type="email" defaultValue={state.values?.email} autoComplete="email" required className={inputClass} aria-invalid={!!fe.email} />
      </Field>
      <Field label="Password" name="password" error={fe.password}>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} aria-invalid={!!fe.password} />
      </Field>
      <div className="-mt-1 text-right">
        <Link href="/forgot-password" className="text-sm font-semibold text-brand-dark">Forgot password?</Link>
      </div>
      <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
