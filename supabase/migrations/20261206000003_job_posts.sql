-- JobPilot AI · migration 3 · jobs posted by JobPilot administrators
-- Anyone can read live, unexpired posts. Only admins can create or change them,
-- and every change is written to audit_logs by a trigger.

create table public.job_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 200),
  company text not null check (char_length(company) between 1 and 200),
  country_code text not null check (country_code ~ '^([A-Z]{2}|REMOTE)$'),
  city text check (char_length(city) <= 120),
  employment_type text not null check (employment_type in ('full-time', 'part-time', 'contract', 'internship', 'temporary')),
  work_setting text not null check (work_setting in ('remote', 'hybrid', 'on-site')),
  salary_currency text check (salary_currency ~ '^[A-Z]{3}$'),
  salary_min integer check (salary_min >= 0),
  salary_max integer check (salary_max >= 0),
  description text not null check (char_length(description) between 50 and 20000),
  apply_method text not null check (apply_method in ('url', 'email')),
  apply_url text check (apply_url ~* '^https://' and char_length(apply_url) <= 2000),
  apply_email text check (apply_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  closes_on date,
  status text not null default 'draft' check (status in ('draft', 'live', 'unpublished')),
  employer_verified boolean not null default false,
  published_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  search tsvector generated always as (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(company, '') || ' ' || coalesce(city, '') || ' ' || coalesce(description, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_posts_apply_target check (
    (apply_method = 'url' and apply_url is not null) or (apply_method = 'email' and apply_email is not null)
  ),
  constraint job_posts_salary_range check (
    (salary_min is null and salary_max is null)
    or (salary_currency is not null and (salary_min is null or salary_max is null or salary_max >= salary_min))
  ),
  constraint job_posts_live_needs_verification check (status <> 'live' or employer_verified)
);
create index job_posts_live_idx on public.job_posts (status, closes_on, published_at desc);
create index job_posts_country_idx on public.job_posts (country_code);
create index job_posts_search_idx on public.job_posts using gin (search);

create or replace function public.job_posts_before_write()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if new.status = 'live' and (tg_op = 'INSERT' or old.status is distinct from 'live') then
    new.published_at := now();
  end if;
  return new;
end;
$$;
create trigger job_posts_before_write before insert or update on public.job_posts
  for each row execute function public.job_posts_before_write();

create or replace function public.job_posts_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, target_table, target_id, before_data, after_data)
  values (
    auth.uid(),
    'job_post.' || lower(tg_op),
    'job_posts',
    coalesce(new.id, old.id),
    case when tg_op = 'INSERT' then null else to_jsonb(old) - 'search' end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) - 'search' end
  );
  return coalesce(new, old);
end;
$$;
create trigger job_posts_audit after insert or update or delete on public.job_posts
  for each row execute function public.job_posts_audit();

alter table public.job_applications
  add constraint job_applications_job_post_fk
  foreign key (job_post_id) references public.job_posts (id) on delete set null;

grant select on public.job_posts to anon, authenticated;
grant insert, update, delete on public.job_posts to authenticated;   -- admin policies below
grant all on public.job_posts to service_role;

alter table public.job_posts enable row level security;

create policy job_posts_public_read on public.job_posts for select to anon, authenticated
  using (
    (status = 'live' and (closes_on is null or closes_on >= current_date))
    or public.is_admin()
  );
create policy job_posts_admin_insert on public.job_posts for insert to authenticated
  with check (public.is_admin());
create policy job_posts_admin_update on public.job_posts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy job_posts_admin_delete on public.job_posts for delete to authenticated
  using (public.is_admin());
revoke insert, update, delete on public.job_posts from anon;
