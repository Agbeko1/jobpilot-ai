-- JobPilot AI · migration 2 · plans, subscriptions, payments and the credit ledger
-- Clients can read their own billing and credit rows but never write them.
-- Every balance change goes through a SECURITY DEFINER function that only the
-- server (service_role) may call, and every change is a ledger row.

-- ---------------------------------------------------------------------------
-- Plans and subscriptions
-- ---------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_]+$'),
  name text not null,
  interval text not null check (interval in ('monthly', 'quarterly', 'annually')),
  amount_minor bigint not null default 0 check (amount_minor >= 0),   -- pesewas for GHS
  currency text not null default 'GHS' check (currency = upper(currency) and char_length(currency) = 3),
  display_usd numeric(10, 2),
  display_gbp numeric(10, 2),
  monthly_credits integer not null check (monthly_credits >= 0),
  paystack_plan_code text unique,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plans_active_needs_price check (not active or (amount_minor > 0 and paystack_plan_code is not null))
);
create trigger plans_updated_at before update on public.plans
  for each row execute function public.set_updated_at();

-- Plans start inactive: set the GHS amount and Paystack plan code before launch.
insert into public.plans (code, name, interval, display_usd, monthly_credits) values
  ('pro_monthly', 'Pro · Monthly', 'monthly', 12.99, 100),
  ('pro_quarterly', 'Pro · Quarterly', 'quarterly', 29.99, 100);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.plans (id),
  status text not null check (status in ('active', 'non_renewing', 'attention', 'cancelled', 'expired')),
  paystack_subscription_code text unique,
  paystack_email_token text,
  paystack_customer_code text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index subscriptions_one_live_per_user on public.subscriptions (user_id)
  where status in ('active', 'non_renewing', 'attention');
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  reference text not null unique,
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null,
  status text not null check (status in ('pending', 'success', 'failed', 'refunded', 'partially_refunded')),
  paystack_transaction_id bigint unique,
  paid_at timestamptz,
  raw_verify jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payment_transactions_user_idx on public.payment_transactions (user_id, created_at desc);
create trigger payment_transactions_updated_at before update on public.payment_transactions
  for each row execute function public.set_updated_at();

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  event_type text not null,
  payload jsonb not null,
  signature_ok boolean not null,
  processed_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Credits
-- ---------------------------------------------------------------------------
create table public.credit_settings (
  feature text primary key check (feature ~ '^[a-z_]+$'),
  label text not null,
  cost integer not null check (cost >= 0 and cost <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger credit_settings_updated_at before update on public.credit_settings
  for each row execute function public.set_updated_at();

insert into public.credit_settings (feature, label, cost) values
  ('cv_analysis', 'CV analysis', 2),
  ('cv_generation', 'CV generation', 5),
  ('cv_tailoring', 'CV tailoring', 5),
  ('cover_letter', 'Cover letter', 3),
  ('ats_check', 'ATS check', 3),
  ('interview_questions', 'Interview questions', 2),
  ('interview_feedback', 'Interview feedback', 3),
  ('follow_up_email', 'Follow-up email', 1),
  ('job_analysis', 'Job description analysis', 0);

create table public.credit_balances (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger credit_balances_updated_at before update on public.credit_balances
  for each row execute function public.set_updated_at();

create table public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  delta integer not null,
  balance_after integer not null check (balance_after >= 0),
  kind text not null check (kind in ('grant_free', 'grant_subscription', 'reserve', 'capture', 'release', 'admin_adjust', 'refund_clawback')),
  feature text references public.credit_settings (feature),
  idempotency_key text not null unique,
  ref_id uuid,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index credit_transactions_user_idx on public.credit_transactions (user_id, created_at desc);

create table public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  feature text not null,
  model text,
  input_tokens integer,
  output_tokens integer,
  cost_usd_estimate numeric(10, 5),
  status text not null check (status in ('success', 'failed', 'rejected')),
  latency_ms integer,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_usage_logs_user_idx on public.ai_usage_logs (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Ledger functions (server only)
-- ---------------------------------------------------------------------------

-- Internal: apply one ledger entry. Locks the balance row, refuses to go
-- negative, and is idempotent on the key: replaying a key returns the first
-- result and changes nothing.
create or replace function public._ledger_apply(
  p_user uuid, p_delta integer, p_kind text, p_key text,
  p_feature text default null, p_ref uuid default null, p_note text default null
)
returns table (applied boolean, balance integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance integer;
  v_existing public.credit_transactions%rowtype;
begin
  if p_key is null or char_length(p_key) < 8 then
    raise exception 'idempotency key required' using errcode = '22023';
  end if;

  insert into public.credit_balances (user_id) values (p_user) on conflict (user_id) do nothing;
  select b.balance into v_balance from public.credit_balances b where b.user_id = p_user for update;

  select * into v_existing from public.credit_transactions t where t.idempotency_key = p_key;
  if found then
    return query select false, v_balance;
    return;
  end if;

  if v_balance + p_delta < 0 then
    raise exception 'insufficient credits' using errcode = 'P0001', detail = 'INSUFFICIENT_CREDITS';
  end if;

  update public.credit_balances b set balance = b.balance + p_delta where b.user_id = p_user
    returning b.balance into v_balance;

  insert into public.credit_transactions (user_id, delta, balance_after, kind, feature, idempotency_key, ref_id, note)
  values (p_user, p_delta, v_balance, p_kind, p_feature, p_key, p_ref, p_note);

  return query select true, v_balance;
end;
$$;

-- Grant credits: free signup credits, subscription allocations, admin adjustments.
create or replace function public.grant_credits(
  p_user uuid, p_amount integer, p_kind text, p_key text, p_ref uuid default null, p_note text default null
)
returns table (applied boolean, balance integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_kind not in ('grant_free', 'grant_subscription', 'admin_adjust', 'refund_clawback') then
    raise exception 'invalid grant kind %', p_kind using errcode = '22023';
  end if;
  if p_kind in ('grant_free', 'grant_subscription') and p_amount <= 0 then
    raise exception 'grant must be positive' using errcode = '22023';
  end if;
  return query select * from public._ledger_apply(p_user, p_amount, p_kind, p_key, null, p_ref, p_note);
end;
$$;

-- Reserve the cost of a feature before an AI call. Returns the cost reserved.
create or replace function public.reserve_credits(p_user uuid, p_feature text, p_key text)
returns table (applied boolean, balance integer, cost integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cost integer;
begin
  select s.cost into v_cost from public.credit_settings s where s.feature = p_feature;
  if v_cost is null then
    raise exception 'unknown feature %', p_feature using errcode = '22023';
  end if;
  return query
    select a.applied, a.balance, v_cost
    from public._ledger_apply(p_user, -v_cost, 'reserve', p_key, p_feature) a;
end;
$$;

-- Keep a reservation after the AI result has been validated and saved.
create or replace function public.capture_credits(p_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_res public.credit_transactions%rowtype;
begin
  select * into v_res from public.credit_transactions t where t.idempotency_key = p_key and t.kind = 'reserve';
  if not found then
    raise exception 'reservation not found' using errcode = '22023';
  end if;
  if exists (select 1 from public.credit_transactions t where t.idempotency_key = p_key || ':release') then
    raise exception 'reservation already released' using errcode = '22023';
  end if;
  return (select a.applied from public._ledger_apply(v_res.user_id, 0, 'capture', p_key || ':capture', v_res.feature, v_res.id) a);
end;
$$;

-- Return a reservation's credits after a failed AI call.
create or replace function public.release_credits(p_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_res public.credit_transactions%rowtype;
begin
  select * into v_res from public.credit_transactions t where t.idempotency_key = p_key and t.kind = 'reserve';
  if not found then
    raise exception 'reservation not found' using errcode = '22023';
  end if;
  if exists (select 1 from public.credit_transactions t where t.idempotency_key = p_key || ':capture') then
    raise exception 'reservation already captured' using errcode = '22023';
  end if;
  return (select a.applied from public._ledger_apply(v_res.user_id, -v_res.delta, 'release', p_key || ':release', v_res.feature, v_res.id) a);
end;
$$;

-- Only the server may move credits.
revoke all on function public._ledger_apply(uuid, integer, text, text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.grant_credits(uuid, integer, text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.reserve_credits(uuid, text, text) from public, anon, authenticated;
revoke all on function public.capture_credits(text) from public, anon, authenticated;
revoke all on function public.release_credits(text) from public, anon, authenticated;
grant execute on function public.grant_credits(uuid, integer, text, text, uuid, text) to service_role;
grant execute on function public.reserve_credits(uuid, text, text) to service_role;
grant execute on function public.capture_credits(text) to service_role;
grant execute on function public.release_credits(text) to service_role;

-- ---------------------------------------------------------------------------
-- New users: profile, balance and free credits, created atomically at signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_free integer;
begin
  insert into public.profiles (id, first_name)
  values (new.id, nullif(left(coalesce(new.raw_user_meta_data ->> 'first_name', ''), 80), ''));

  select (c.value #>> '{}')::integer into v_free from public.system_config c where c.key = 'free_signup_credits';
  if coalesce(v_free, 0) > 0 then
    perform public._ledger_apply(new.id, v_free, 'grant_free', 'signup:' || new.id::text, null, null, 'Welcome credits');
  else
    insert into public.credit_balances (user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Table privileges (explicit). Clients only ever read billing and credit data.
-- ---------------------------------------------------------------------------
grant select on public.plans, public.credit_settings to anon, authenticated;
grant insert, update, delete on public.plans to authenticated;   -- admin policy below
grant update on public.credit_settings to authenticated;          -- admin policy below
grant select on public.subscriptions, public.payment_transactions, public.webhook_events,
  public.credit_balances, public.credit_transactions, public.ai_usage_logs to authenticated;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.webhook_events enable row level security;
alter table public.credit_settings enable row level security;
alter table public.credit_balances enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.ai_usage_logs enable row level security;

create policy plans_public_read on public.plans for select to anon, authenticated
  using (active or public.is_admin());
create policy plans_admin_write on public.plans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy credit_settings_read on public.credit_settings for select to anon, authenticated
  using (true);
create policy credit_settings_admin_write on public.credit_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy subscriptions_own on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy payments_own on public.payment_transactions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy balances_own on public.credit_balances for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy credit_tx_own on public.credit_transactions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy ai_usage_own on public.ai_usage_logs for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy webhook_events_admin on public.webhook_events for select to authenticated
  using (public.is_admin());

-- Belt and braces: no client writes to money or credit tables.
revoke insert, update, delete on public.subscriptions, public.payment_transactions,
  public.webhook_events, public.credit_balances, public.credit_transactions,
  public.ai_usage_logs from anon, authenticated;
revoke insert, delete on public.credit_settings from anon, authenticated;
revoke all on public.subscriptions, public.payment_transactions, public.webhook_events,
  public.credit_balances, public.credit_transactions, public.ai_usage_logs from anon;
