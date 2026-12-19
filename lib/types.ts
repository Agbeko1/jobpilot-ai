export type Profile = {
  id: string;
  first_name: string | null;
  career_field: string | null;
  employment_status: "employed" | "looking" | "student" | "changing" | "freelance" | null;
  country: "US" | "UK" | "Other" | null;
  years_experience: "lt1" | "1-3" | "3-5" | "5-10" | "10+" | null;
  career_goals: string | null;
  preferred_job_type: "full-time" | "part-time" | "contract" | "remote" | "hybrid" | null;
  onboarding_step: number;
  onboarding_completed_at: string | null;
  status: "active" | "suspended";
  created_at: string;
};

export type JobPost = {
  id: string;
  title: string;
  company: string;
  country_code: string;
  city: string | null;
  employment_type: "full-time" | "part-time" | "contract" | "internship" | "temporary";
  work_setting: "remote" | "hybrid" | "on-site";
  salary_currency: string | null;
  salary_min: number | null;
  salary_max: number | null;
  description: string;
  apply_method: "url" | "email";
  apply_url: string | null;
  apply_email: string | null;
  closes_on: string | null;
  status: "draft" | "live" | "unpublished";
  employer_verified: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ActionState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Submitted text values, returned on error so forms can be refilled. */
  values?: Record<string, string>;
};
