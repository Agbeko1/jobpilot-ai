"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo, cn } from "@/components/ui";
import { signOut } from "@/app/(auth)/actions";

type Item = { href: string; label: string; icon: string };

const ICONS = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
  shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z",
  briefcase: "M4 7h16v12H4zM9 7V5h6v2",
};

// Only pages that exist in this build are listed. Later stages add CV tools,
// applications, credits, billing and settings here.
const MAIN: Item[] = [
  { href: "/dashboard", label: "Dashboard", icon: ICONS.home },
  { href: "/jobs", label: "Find jobs", icon: ICONS.globe },
];

export function AppSidebar({ firstName, credits, isAdmin }: { firstName: string; credits: number; isAdmin: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const groups: Array<{ name: string; items: Item[] }> = [{ name: "Overview", items: MAIN }];
  if (isAdmin) groups.push({ name: "Admin", items: [{ href: "/admin/jobs", label: "Job posts", icon: ICONS.briefcase }] });

  const nav = (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {groups.map((g) => (
        <div key={g.name} className="flex flex-col gap-0.5">
          <p className="mx-2.5 mb-1.5 mt-3.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{g.name}</p>
          {g.items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-2.5 rounded-[10px] px-2.5 text-sm",
                  active ? "bg-brand-soft font-semibold text-brand-dark" : "font-medium text-ink-soft hover:bg-canvas",
                )}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={item.icon} />
                </svg>
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="mt-auto flex flex-col gap-3 pt-6">
      <div className="flex flex-col gap-1 rounded-xl bg-brand-soft p-3.5">
        <p className="text-[13px] font-semibold text-ink">{credits} credits available</p>
        <p className="text-xs text-ink-soft">Used by the AI tools as they launch</p>
      </div>
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="truncate text-sm font-medium text-ink-soft">{firstName}</span>
        <form action={signOut}>
          <button type="submit" className="min-h-10 rounded-lg px-2 text-sm font-semibold text-brand-dark hover:bg-brand-soft">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
        <Link href="/dashboard" aria-label="Dashboard"><Logo /></Link>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="min-h-11 rounded-[10px] border border-line-strong px-4 text-sm font-semibold"
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? (
        <div id="mobile-nav" className="flex flex-col border-b border-line bg-white px-3 pb-4 lg:hidden">
          {nav}
          {footer}
        </div>
      ) : null}

      {/* Desktop sidebar */}
      <aside className="hidden w-[248px] shrink-0 flex-col border-r border-line bg-white px-3.5 pb-6 pt-5 lg:flex">
        <Link href="/dashboard" className="px-2.5 pb-3" aria-label="Dashboard"><Logo /></Link>
        {nav}
        {footer}
      </aside>
    </>
  );
}
