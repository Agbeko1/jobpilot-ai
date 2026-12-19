"use client";

import { useActionState, useState } from "react";
import { completeOnboarding } from "./actions";
import { Alert, buttonClass, cn, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState } from "@/lib/types";

type Option = { value: string; label: string };
type Step =
  | { key: string; title: string; help: string; kind: "text" | "textarea"; optional?: boolean; placeholder?: string }
  | { key: string; title: string; help: string; kind: "choice"; options: Option[]; optional?: boolean }
  | { key: string; title: string; help: string; kind: "field"; suggestions: string[]; optional?: boolean };

const STEPS: Step[] = [
  { key: "first_name", title: "What should we call you?", help: "We use your first name on your dashboard and in drafted emails.", kind: "text" },
  {
    key: "career_field",
    title: "Which field do you work in?",
    help: "This shapes the interview questions and keywords we suggest. Pick one or type your own.",
    kind: "field",
    suggestions: ["Design and UX", "Software engineering", "Data and analytics", "Marketing", "Sales", "Finance and accounting", "Healthcare", "Education", "Operations", "Customer service"],
  },
  {
    key: "employment_status",
    title: "What is your current situation?",
    help: "Pick the closest match.",
    kind: "choice",
    options: [
      { value: "employed", label: "Employed" },
      { value: "looking", label: "Looking for work" },
      { value: "student", label: "Student or graduate" },
      { value: "changing", label: "Changing careers" },
      { value: "freelance", label: "Freelance" },
    ],
  },
  {
    key: "country",
    title: "Where are you job hunting?",
    help: "We adjust spelling, CV or résumé wording and date formats to match.",
    kind: "choice",
    options: [
      { value: "US", label: "United States" },
      { value: "UK", label: "United Kingdom" },
      { value: "Other", label: "Somewhere else" },
    ],
  },
  {
    key: "years_experience",
    title: "How many years of experience do you have?",
    help: "Count paid work in your current field.",
    kind: "choice",
    options: [
      { value: "lt1", label: "Under 1 year" },
      { value: "1-3", label: "1–3 years" },
      { value: "3-5", label: "3–5 years" },
      { value: "5-10", label: "5–10 years" },
      { value: "10+", label: "10+ years" },
    ],
  },
  {
    key: "career_goals",
    title: "What are your career goals?",
    help: "Optional. A sentence or two is plenty.",
    kind: "textarea",
    optional: true,
    placeholder: "For example: move into a senior role at a health-tech company within a year.",
  },
  {
    key: "preferred_job_type",
    title: "What kind of role are you after?",
    help: "Optional. Used to sort job recommendations.",
    kind: "choice",
    optional: true,
    options: [
      { value: "full-time", label: "Full-time" },
      { value: "part-time", label: "Part-time" },
      { value: "contract", label: "Contract" },
      { value: "remote", label: "Remote" },
      { value: "hybrid", label: "Hybrid" },
    ],
  },
];

export function OnboardingForm({ initialFirstName }: { initialFirstName: string }) {
  const [state, action] = useActionState<ActionState, FormData>(completeOnboarding, {});
  const [i, setI] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({ first_name: initialFirstName });
  const [localError, setLocalError] = useState<string | null>(null);

  const step = STEPS[i]!;
  const last = i === STEPS.length - 1;
  const value = values[step.key] ?? "";
  const set = (v: string) => {
    setValues((prev) => ({ ...prev, [step.key]: v }));
    setLocalError(null);
  };

  const next = () => {
    if (!step.optional && !value.trim()) {
      setLocalError("Please answer this one to continue.");
      return;
    }
    setI((n) => Math.min(STEPS.length - 1, n + 1));
  };
  const skip = () => {
    setValues((prev) => ({ ...prev, [step.key]: "" }));
    setLocalError(null);
    setI((n) => Math.min(STEPS.length - 1, n + 1));
  };

  const serverErrors = state.fieldErrors ?? {};
  const firstErrorKey = STEPS.find((s) => serverErrors[s.key]?.length)?.key;

  return (
    <div className="flex w-full max-w-[680px] flex-col gap-6">
      <div className="flex flex-col gap-2.5">
        <div className="flex justify-between text-[13px] text-muted">
          <span>Step {i + 1} of {STEPS.length}</span>
          <span>{step.optional ? "Optional" : "Required"}</span>
        </div>
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))` }} aria-hidden="true">
          {STEPS.map((s, k) => (
            <div key={s.key} className={cn("h-1.5 rounded-full", k <= i ? "bg-brand" : "bg-[#e1e4ee]")} />
          ))}
        </div>
      </div>

      <form
        action={action}
        onKeyDown={(e) => {
          // Enter moves to the next question instead of submitting early.
          if (e.key === "Enter" && !last && !(e.target instanceof HTMLTextAreaElement)) {
            e.preventDefault();
            next();
          }
        }}
        className="flex flex-col gap-6 rounded-[20px] border border-line bg-white p-7 shadow-[0_8px_30px_rgba(15,27,61,.06)] sm:p-10">
        {STEPS.map((s) => (
          <input key={s.key} type="hidden" name={s.key} value={values[s.key] ?? ""} />
        ))}

        {state.message ? (
          <Alert>
            {state.message}
            {firstErrorKey ? (
              <button type="button" className="ml-2 font-semibold underline" onClick={() => setI(STEPS.findIndex((s) => s.key === firstErrorKey))}>
                Go to that question
              </button>
            ) : null}
          </Alert>
        ) : null}

        <div className="flex flex-col gap-2">
          <h1 className="text-[26px] font-bold leading-tight" id="step-title">{step.title}</h1>
          <p className="text-[15px] leading-6 text-muted">{step.help}</p>
        </div>

        {step.kind === "text" ? (
          <input aria-labelledby="step-title" value={value} onChange={(e) => set(e.target.value)} maxLength={80} autoComplete="given-name" className={inputClass} />
        ) : null}

        {step.kind === "textarea" ? (
          <textarea aria-labelledby="step-title" value={value} onChange={(e) => set(e.target.value)} maxLength={2000} rows={5} placeholder={step.placeholder} className={cn(inputClass, "resize-y")} />
        ) : null}

        {step.kind === "field" ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {step.suggestions.map((s) => (
                <ChoiceButton key={s} selected={value === s} onClick={() => set(s)}>{s}</ChoiceButton>
              ))}
            </div>
            <input aria-labelledby="step-title" value={value} onChange={(e) => set(e.target.value)} maxLength={120} placeholder="Or type your field" className={inputClass} />
          </div>
        ) : null}

        {step.kind === "choice" ? (
          <div role="radiogroup" aria-labelledby="step-title" className="flex flex-wrap gap-2.5">
            {step.options.map((o) => (
              <ChoiceButton key={o.value} role="radio" selected={value === o.value} onClick={() => set(o.value)}>{o.label}</ChoiceButton>
            ))}
          </div>
        ) : null}

        {localError || serverErrors[step.key]?.length ? (
          <p className="text-sm font-medium text-bad" role="alert">{localError ?? serverErrors[step.key]![0]}</p>
        ) : null}

        <div className="flex flex-wrap justify-between gap-3 border-t border-[#eef0f6] pt-5">
          <button type="button" onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0} className={buttonClass("secondary")}>
            Back
          </button>
          <div className="flex flex-wrap gap-2.5">
            {step.optional && !last ? (
              <button type="button" onClick={skip} className={buttonClass("secondary")}>Skip</button>
            ) : null}
            {last ? (
              <SubmitButton pendingText="Saving…">Go to my dashboard</SubmitButton>
            ) : (
              <button type="button" onClick={next} className={buttonClass("primary")}>Continue</button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

function ChoiceButton({ selected, onClick, children, role }: { selected: boolean; onClick: () => void; children: React.ReactNode; role?: "radio" }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role ? selected : undefined}
      aria-pressed={role ? undefined : selected}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-full border-[1.5px] px-[18px] text-sm font-semibold transition-colors",
        selected ? "border-brand bg-brand-soft text-brand-ink" : "border-line-strong bg-white text-ink hover:border-brand",
      )}
    >
      {children}
    </button>
  );
}
