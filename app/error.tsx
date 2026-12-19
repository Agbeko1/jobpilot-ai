"use client";

import { useEffect } from "react";
import { buttonClass } from "@/components/ui";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-sm text-muted">Please try again. If it keeps happening, contact support{error.digest ? ` and quote ${error.digest}` : ""}.</p>
      <button type="button" onClick={reset} className={buttonClass("primary")}>Try again</button>
    </main>
  );
}
