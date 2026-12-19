// Current-time helpers for Server Components. Keeping clock reads in plain
// functions (outside components) satisfies React's purity rules; these pages
// render per request, so "now" is the request time.

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function isoDaysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export function currentYear() {
  return new Date().getUTCFullYear();
}

export function longDateToday() {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
}

export function greetingNow() {
  const h = new Date().getUTCHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
