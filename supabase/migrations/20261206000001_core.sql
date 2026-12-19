-- JobPilot AI · migration 1 · core schema
-- Profiles, admin roles, CV and job-search data, notifications, support, audit.
-- Every table has RLS on. Users can only reach rows they own.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles and roles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text check (char_length(first_name) <= 80),
  career_field text check (char_length(career_field) <= 120),
  employment_status text check (employment_status in ('employed', 'looking', 'student', 'changing', 'freelance')),
  country text check (country in ('US', 'UK', 'Other')),
  years_experience text check (years_experience in ('lt1', '1-3', '3-5', '5-10', '10+')),
  career_goals text check (char_length(career_goals) <= 2000),
  preferred_job_type text check (preferred_job_type in ('full-time', 'part-time', 'contract', 'remote', 'hybrid')),
  onboarding_step smallint not null default 0 check (onboarding_step between 0 and 8),
  onboarding_completed_at timestamptz,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.admin_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'support')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- True when the signed-in user is an administrator. SECURITY DEFINER so it can
-- read admin_roles, which no client can read directly.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_roles r
    where r.user_id = auth.uid() and r.role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- CVs and generated content
-- ---------------------------------------------------------------------------
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  source text not null check (source in ('built', 'uploaded')),
  storage_path text,
  extracted_text text check (char_length(extracted_text) <= 60000),
  current_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resumes_user_idx on public.resumes (user_id, updated_at desc);
create trigger resumes_updated_at before update on public.resumes
  for each row execute function public.set_updated_at();

create table public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  version_no integer not null check (version_no > 0),
  content jsonb not null default '{}'::jsonb,
  template_id text not null default 'classic',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (resume_id, version_no)
);
create index resume_versions_user_idx on public.resume_versions (user_id);
create trigger resume_versions_updated_at before update on public.resume_versions
  for each row execute function public.set_updated_at();

alter table public.resumes
  add constraint resumes_current_version_fk
  foreign key (current_version_id) references public.resume_versions (id) on delete set null;

create table public.job_descriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  raw_text text not null check (char_length(raw_text) between 20 and 30000),
  title text,
  employer text,
  analysis jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_descriptions_user_idx on public.job_descriptions (user_id, created_at desc);
create trigger job_descriptions_updated_at before update on public.job_descriptions
  for each row execute function public.set_updated_at();

create table public.cover_letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  resume_version_id uuid references public.resume_versions (id) on delete set null,
  job_description_id uuid references public.job_descriptions (id) on delete set null,
  tone text not null default 'professional' check (tone in ('professional', 'warm', 'confident', 'concise')),
  body text not null check (char_length(body) <= 12000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cover_letters_user_idx on public.cover_letters (user_id, created_at desc);
create trigger cover_letters_updated_at before update on public.cover_letters
  for each row execute function public.set_updated_at();

create table public.generated_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('cv_analysis', 'tailored_cv', 'ats_check', 'follow_up_email', 'cv_generation')),
  title text not null check (char_length(title) <= 200),
  input_refs jsonb not null default '{}'::jsonb,
  output jsonb not null,
  ai_usage_log_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index generated_documents_user_idx on public.generated_documents (user_id, created_at desc);
create trigger generated_documents_updated_at before update on public.generated_documents
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Job search tracking
-- ---------------------------------------------------------------------------
create table public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  company text not null check (char_length(company) between 1 and 200),
  job_title text not null check (char_length(job_title) between 1 and 200),
  location text check (char_length(location) <= 200),
  country text check (char_length(country) <= 80),
  job_description text check (char_length(job_description) <= 30000),
  application_url text check (application_url ~* '^https?://' and char_length(application_url) <= 2000),
  salary_range text check (char_length(salary_range) <= 120),
  employment_type text check (employment_type in ('full-time', 'part-time', 'contract', 'internship', 'temporary')),
  status text not null default 'interested' check (status in ('interested', 'preparing', 'applied', 'interview', 'assessment', 'offer', 'rejected', 'withdrawn')),
  applied_on date,
  deadline date,
  recruiter_name text check (char_length(recruiter_name) <= 120),
  recruiter_email text check (recruiter_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  notes text check (char_length(notes) <= 10000),
  resume_version_id uuid references public.resume_versions (id) on delete set null,
  cover_letter_id uuid references public.cover_letters (id) on delete set null,
  job_post_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_applications_user_status_idx on public.job_applications (user_id, status);
create index job_applications_user_deadline_idx on public.job_applications (user_id, deadline);
create trigger job_applications_updated_at before update on public.job_applications
  for each row execute function public.set_updated_at();

create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.job_applications (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('interview', 'note', 'follow_up', 'assessment')),
  happens_at timestamptz,
  details text check (char_length(details) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index application_events_user_time_idx on public.application_events (user_id, happens_at);
create trigger application_events_updated_at before update on public.application_events
  for each row execute function public.set_updated_at();

create table public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_description_id uuid references public.job_descriptions (id) on delete set null,
  questions jsonb not null default '[]'::jsonb,
  answers jsonb not null default '[]'::jsonb,
  feedback jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index interview_sessions_user_idx on public.interview_sessions (user_id, created_at desc);
create trigger interview_sessions_updated_at before update on public.interview_sessions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Notifications, support, audit, config
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create trigger notifications_updated_at before update on public.notifications
  for each row execute function public.set_updated_at();

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  topic text not null check (topic in ('billing', 'credits', 'document', 'account', 'other')),
  subject text not null check (char_length(subject) between 3 and 200),
  body text not null check (char_length(body) between 10 and 5000),
  status text not null default 'open' check (status in ('open', 'pending', 'resolved')),
  admin_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_table text,
  target_id uuid,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_logs_time_idx on public.audit_logs (created_at desc);

create table public.system_config (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger system_config_updated_at before update on public.system_config
  for each row execute function public.set_updated_at();

insert into public.system_config (key, value) values
  ('free_signup_credits', '10'),
  ('subscriber_monthly_credits', '100'),
  ('ai_max_output_tokens', '2500'),
  ('ai_rate_limit_per_minute', '10'),
  ('ai_daily_limit', '60');

-- ---------------------------------------------------------------------------
-- Table privileges (explicit, so nothing depends on project defaults).
-- RLS policies below decide which rows each privilege reaches.
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.resumes, public.resume_versions,
  public.job_descriptions, public.cover_letters, public.job_applications,
  public.application_events, public.interview_sessions, public.system_config to authenticated;
grant select on public.profiles, public.generated_documents, public.notifications,
  public.support_tickets, public.audit_logs to authenticated;
grant delete on public.generated_documents to authenticated;
grant insert, update on public.support_tickets to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.resumes enable row level security;
alter table public.resume_versions enable row level security;
alter table public.job_descriptions enable row level security;
alter table public.cover_letters enable row level security;
alter table public.generated_documents enable row level security;
alter table public.job_applications enable row level security;
alter table public.application_events enable row level security;
alter table public.interview_sessions enable row level security;
alter table public.notifications enable row level security;
alter table public.support_tickets enable row level security;
alter table public.audit_logs enable row level security;
alter table public.system_config enable row level security;

-- Profiles: read and edit your own; admins can read all. Users may only change
-- the onboarding columns (see column grants below), never `status`.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (first_name, career_field, employment_status, country, years_experience,
  career_goals, preferred_job_type, onboarding_step, onboarding_completed_at)
  on public.profiles to authenticated;

-- admin_roles: no client access at all (is_admin() reads it as definer).
revoke all on public.admin_roles from anon, authenticated;

-- Simple owner-only tables.
create policy resumes_owner on public.resumes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy job_descriptions_owner on public.job_descriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy interview_sessions_owner on public.interview_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Child rows must point at a parent the user owns.
create policy resume_versions_owner on public.resume_versions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.resumes r where r.id = resume_id and r.user_id = (select auth.uid()))
  );

create policy cover_letters_owner on public.cover_letters for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (resume_version_id is null or exists (select 1 from public.resume_versions v where v.id = resume_version_id and v.user_id = (select auth.uid())))
    and (job_description_id is null or exists (select 1 from public.job_descriptions d where d.id = job_description_id and d.user_id = (select auth.uid())))
  );

create policy job_applications_owner on public.job_applications for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (resume_version_id is null or exists (select 1 from public.resume_versions v where v.id = resume_version_id and v.user_id = (select auth.uid())))
    and (cover_letter_id is null or exists (select 1 from public.cover_letters c where c.id = cover_letter_id and c.user_id = (select auth.uid())))
  );

create policy application_events_owner on public.application_events for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.job_applications a where a.id = application_id and a.user_id = (select auth.uid()))
  );

-- Generated documents are written by the server after a successful AI call.
-- Users can read and delete their own; they cannot insert or edit them.
create policy generated_documents_select on public.generated_documents for select to authenticated
  using (user_id = (select auth.uid()));
create policy generated_documents_delete on public.generated_documents for delete to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update on public.generated_documents from anon, authenticated;

-- Notifications: read your own, mark them read.
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke insert, delete, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Support tickets: users open and read their own; admins read and reply to all.
create policy support_tickets_select on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy support_tickets_insert on public.support_tickets for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open' and admin_reply is null);
create policy support_tickets_admin_update on public.support_tickets for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke delete on public.support_tickets from anon, authenticated;

-- Audit logs: admins read; only definer functions and triggers write.
create policy audit_logs_admin_select on public.audit_logs for select to authenticated
  using (public.is_admin());
revoke insert, update, delete on public.audit_logs from anon, authenticated;

-- System config: admins only.
create policy system_config_admin on public.system_config for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Nothing in this migration is readable by signed-out visitors.
revoke all on public.profiles, public.resumes, public.resume_versions, public.job_descriptions,
  public.cover_letters, public.generated_documents, public.job_applications,
  public.application_events, public.interview_sessions, public.notifications,
  public.support_tickets, public.audit_logs, public.system_config from anon;
