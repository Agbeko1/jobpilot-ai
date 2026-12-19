import type { ComponentProps, ReactNode } from "react";

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

const BUTTON = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "bg-white text-ink border border-line-strong hover:border-brand",
  danger: "bg-[#b42318] text-white hover:bg-[#912018]",
  ghost: "text-brand-dark hover:bg-brand-soft",
} as const;

export function buttonClass(variant: keyof typeof BUTTON = "primary", extra?: string) {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-[18px] text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    BUTTON[variant],
    extra,
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(15,27,61,.04),0_6px_20px_rgba(15,27,61,.04)]", className)}
      {...props}
    />
  );
}

export function Badge({ tone = "brand", children }: { tone?: "brand" | "good" | "warn" | "bad" | "neutral"; children: ReactNode }) {
  const tones = {
    brand: "bg-brand-soft text-brand-ink",
    good: "bg-good-soft text-good",
    warn: "bg-warn-soft text-warn",
    bad: "bg-bad-soft text-bad",
    neutral: "bg-[#f2f4f9] text-ink-soft",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", tones[tone])}>{children}</span>;
}

export function Alert({ tone = "bad", children }: { tone?: "bad" | "good" | "warn"; children: ReactNode }) {
  const tones = {
    bad: "border-[#f3c2c4] bg-bad-soft text-bad",
    good: "border-[#bfe3cf] bg-good-soft text-good",
    warn: "border-[#f5d9a8] bg-warn-soft text-warn",
  };
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}

export function Field({
  label,
  name,
  error,
  hint,
  children,
}: {
  label: string;
  name: string;
  error?: string[] | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-[13px] font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && !error?.length ? <p className="text-xs text-muted">{hint}</p> : null}
      {error?.length ? (
        <p id={`${name}-error`} className="text-xs font-medium text-bad">
          {error[0]}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "w-full min-h-11 rounded-[10px] border border-line-strong bg-white px-3 py-2.5 text-sm text-ink placeholder:text-[#8a93a8] focus:border-brand focus:outline-none aria-[invalid=true]:border-bad";

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong bg-white px-6 py-10 text-center">
      <p className="font-semibold text-ink">{title}</p>
      <p className="max-w-md text-sm text-muted">{body}</p>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-brand">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />
        </svg>
      </span>
      <span className="font-display text-[17px] font-bold text-ink">JobPilot AI</span>
    </span>
  );
}
