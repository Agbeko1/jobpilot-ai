"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui";

// Many people have no desktop email app set up, so a plain mailto: link does
// nothing for them. Show the address, let them copy it, and offer webmail.
export function ApplyByEmail({ email, jobTitle, company }: { email: string; jobTitle: string; company: string }) {
  const [copied, setCopied] = useState(false);
  const subject = `Application: ${jobTitle} at ${company}`;
  const to = encodeURIComponent(email);
  const su = encodeURIComponent(subject);

  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}`;
  const outlook = `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${su}`;
  const mailto = `mailto:${email}?subject=${su}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-3 rounded-xl border border-line bg-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-muted">Apply by emailing</p>
          <p className="break-all text-[15px] font-semibold">{email}</p>
        </div>
        <button type="button" onClick={copy} className={buttonClass("primary")} aria-live="polite">
          {copied ? "Copied" : "Copy email address"}
        </button>
      </div>
      <p className="text-[13px] text-muted">
        Use the subject <span className="font-semibold text-ink-soft">&ldquo;{subject}&rdquo;</span> and attach your CV.
      </p>
      <div className="flex flex-wrap gap-2">
        <a href={gmail} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "min-h-10 text-[13px]")}>
          Open in Gmail<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <a href={outlook} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "min-h-10 text-[13px]")}>
          Open in Outlook<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <a href={mailto} className={buttonClass("secondary", "min-h-10 text-[13px]")}>
          Use my email app
        </a>
      </div>
    </div>
  );
}
