import type { JobPost } from "@/lib/types";
import { countryName } from "@/lib/countries";

export function formatSalary(p: Pick<JobPost, "salary_currency" | "salary_min" | "salary_max">) {
  if (!p.salary_currency || (p.salary_min == null && p.salary_max == null)) return "Salary not listed";
  const fmt = new Intl.NumberFormat("en", { style: "currency", currency: p.salary_currency, maximumFractionDigits: 0 });
  if (p.salary_min != null && p.salary_max != null) return `${fmt.format(p.salary_min)}–${fmt.format(p.salary_max)}`;
  if (p.salary_min != null) return `From ${fmt.format(p.salary_min)}`;
  return `Up to ${fmt.format(p.salary_max as number)}`;
}

export function formatPlace(p: Pick<JobPost, "city" | "country_code">) {
  const country = countryName(p.country_code);
  return p.city ? `${p.city}, ${country}` : country;
}

const TYPE_LABEL: Record<JobPost["employment_type"], string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  contract: "Contract",
  internship: "Internship",
  temporary: "Temporary",
};
const SETTING_LABEL: Record<JobPost["work_setting"], string> = { remote: "remote", hybrid: "hybrid", "on-site": "on-site" };

export function formatJobType(p: Pick<JobPost, "employment_type" | "work_setting">) {
  return `${TYPE_LABEL[p.employment_type]} · ${SETTING_LABEL[p.work_setting]}`;
}

export function timeAgo(iso: string | null, now = Date.now()) {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}
