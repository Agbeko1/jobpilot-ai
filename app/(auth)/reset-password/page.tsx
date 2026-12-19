"use client";

import { useActionState } from "react";
import { resetPassword } from "../actions";
import { Alert, Field, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState } from "@/lib/types";

export default function ResetPasswordPage() {
  const [state, action] = useActionState<ActionState, FormData>(resetPassword, {});
  const fe = state.fieldErrors ?? {};
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[26px] font-bold">Choose a new password</h1>
        <p className="text-sm text-muted">You&apos;ll stay signed in on this device after saving.</p>
      </div>
      <form action={action} className="flex flex-col gap-4" noValidate>
        {state.message ? <Alert>{state.message}</Alert> : null}
        <Field label="New password" name="password" error={fe.password} hint="At least 10 characters, with a letter and a number.">
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={72} className={inputClass} aria-invalid={!!fe.password} />
        </Field>
        <Field label="Confirm new password" name="confirm" error={fe.confirm}>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={inputClass} aria-invalid={!!fe.confirm} />
        </Field>
        <SubmitButton pendingText="Saving…">Save password</SubmitButton>
      </form>
    </div>
  );
}
