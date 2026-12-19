-- JobPilot AI · database security tests
-- Two users (A and B), an anonymous visitor and the server role.
-- Each check raises an exception on failure, so the run stops at the first problem.

\set ON_ERROR_STOP 1
set client_min_messages = notice;

create schema if not exists tst;
grant usage on schema tst to public;

-- Act as a signed-in user (or anon / service_role) for the rest of the transaction.
create or replace function tst.act_as(p_role text, p_user uuid default null) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when p_user is null then '{}' else json_build_object('sub', p_user, 'role', p_role)::text end, true);
  perform set_config('role', p_role, true);
end $$;

-- Run SQL that must fail. Passes only if it raises an error.
create or replace function tst.must_fail(p_label text, p_sql text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'PASS  %  (blocked: %)', p_label, sqlerrm;
    return;
  end;
  raise exception 'FAIL  %: statement succeeded but should have been blocked', p_label;
end $$;

create or replace function tst.check(p_label text, p_ok boolean) returns void
language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception 'FAIL  %', p_label; end if;
  raise notice 'PASS  %', p_label;
end $$;

grant execute on all functions in schema tst to public;

-- ---------------------------------------------------------------------------
-- Setup: two users sign up
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@example.com', '{"first_name":"Ama"}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@example.com', '{"first_name":"Ben"}');

select tst.check('signup creates a profile for each user', (select count(*) from public.profiles) = 2);
select tst.check('signup copies first name from metadata', (select first_name from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 'Ama');
select tst.check('signup grants 10 free credits', (select balance from public.credit_balances where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 10);
select tst.check('free grant is recorded in the ledger', (select count(*) from public.credit_transactions where kind = 'grant_free') = 2);

-- ---------------------------------------------------------------------------
-- User A creates private data
-- ---------------------------------------------------------------------------
begin;
select tst.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
insert into public.resumes (id, user_id, title, source) values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Ama CV', 'built');
insert into public.resume_versions (id, resume_id, user_id, version_no, content) values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 1, '{"summary":"x"}');
insert into public.job_applications (user_id, company, job_title, status) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Northwind Health', 'Product Designer', 'applied');
insert into public.support_tickets (user_id, topic, subject, body) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'credits', 'Missing credits', 'My credits did not come back after an error.');
select tst.check('A can read own resume', (select count(*) from public.resumes) = 1);
select tst.check('A sees only own profile', (select count(*) from public.profiles) = 1);
update public.profiles set first_name = 'Ama M' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select tst.check('A can update own first name', (select first_name from public.profiles) = 'Ama M');
select tst.must_fail('A cannot change own account status', $q$update public.profiles set status = 'active' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$);
select tst.must_fail('A cannot open a ticket already marked resolved', $q$insert into public.support_tickets (user_id, topic, subject, body, status) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'other', 'Hello there', 'Trying to skip the queue here.', 'resolved')$q$);
commit;

-- ---------------------------------------------------------------------------
-- User B cannot reach A's data
-- ---------------------------------------------------------------------------
begin;
select tst.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select tst.check('B cannot see A''s resumes', (select count(*) from public.resumes) = 0);
select tst.check('B cannot see A''s resume versions', (select count(*) from public.resume_versions) = 0);
select tst.check('B cannot see A''s applications', (select count(*) from public.job_applications) = 0);
select tst.check('B cannot see A''s support tickets', (select count(*) from public.support_tickets) = 0);
select tst.check('B cannot see A''s profile', (select count(*) from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 0);
select tst.check('B cannot see A''s credit balance', (select count(*) from public.credit_balances where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 0);
update public.resumes set title = 'hacked' where id = '11111111-1111-1111-1111-111111111111';
delete from public.job_applications;
commit;
select tst.check('B''s update to A''s resume changed nothing', (select title from public.resumes where id = '11111111-1111-1111-1111-111111111111') = 'Ama CV');
select tst.check('B''s delete of A''s applications removed nothing', (select count(*) from public.job_applications) = 1);

begin;
select tst.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select tst.must_fail('B cannot insert a resume owned by A', $q$insert into public.resumes (user_id, title, source) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'x', 'built')$q$);
select tst.must_fail('B cannot attach A''s CV version to own application', $q$insert into public.job_applications (user_id, company, job_title, resume_version_id) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'X', 'Y', '22222222-2222-2222-2222-222222222222')$q$);
select tst.must_fail('B cannot add a version to A''s resume', $q$insert into public.resume_versions (resume_id, user_id, version_no) values ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 2)$q$);
commit;

-- ---------------------------------------------------------------------------
-- Users cannot touch money, credits or roles
-- ---------------------------------------------------------------------------
begin;
select tst.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select tst.must_fail('A cannot raise own credit balance', $q$update public.credit_balances set balance = 9999$q$);
select tst.must_fail('A cannot write ledger rows', $q$insert into public.credit_transactions (user_id, delta, balance_after, kind, idempotency_key) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 500, 510, 'admin_adjust', 'hack-0001')$q$);
select tst.must_fail('A cannot call grant_credits', $q$select public.grant_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 500, 'admin_adjust', 'hack-0002')$q$);
select tst.must_fail('A cannot call release_credits', $q$select public.release_credits('signup:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$q$);
select tst.must_fail('A cannot give themselves a subscription', $q$insert into public.subscriptions (user_id, plan_id, status) select 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', id, 'active' from public.plans limit 1$q$);
select tst.must_fail('A cannot read admin_roles', $q$select * from public.admin_roles$q$);
select tst.must_fail('A cannot make themselves admin', $q$insert into public.admin_roles values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin')$q$);
select tst.must_fail('A cannot insert generated documents directly', $q$insert into public.generated_documents (user_id, kind, title, output) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'tailored_cv', 'x', '{}')$q$);
select tst.check('A is not an admin', not public.is_admin());
commit;

-- ---------------------------------------------------------------------------
-- Signed-out visitors
-- ---------------------------------------------------------------------------
begin;
select tst.act_as('anon');
select tst.must_fail('anon cannot read profiles', $q$select * from public.profiles$q$);
select tst.must_fail('anon cannot read credit balances', $q$select * from public.credit_balances$q$);
select tst.check('anon sees no inactive plans', (select count(*) from public.plans) = 0);
select tst.check('anon can read credit costs', (select count(*) from public.credit_settings) = 9);
commit;

-- ---------------------------------------------------------------------------
-- Credit ledger, run as the server
-- ---------------------------------------------------------------------------
begin;
select tst.act_as('service_role');
select tst.check('reserve 5 for CV tailoring', (select balance from public.reserve_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cv_tailoring', 'job-0000-0001')) = 5);
select tst.check('replaying the same reservation changes nothing', (select (not applied) and balance = 5 from public.reserve_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cv_tailoring', 'job-0000-0001')));
select tst.check('capture keeps the credits spent', public.capture_credits('job-0000-0001'));
select tst.must_fail('a captured reservation cannot be released', $q$select public.release_credits('job-0000-0001')$q$);
select tst.check('reserve 3 for a cover letter', (select balance from public.reserve_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cover_letter', 'job-0000-0002')) = 2);
select tst.check('failed generation releases the 3 credits', public.release_credits('job-0000-0002'));
select tst.check('balance is back to 5 after release', (select balance from public.credit_balances where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 5);
select tst.check('second release of the same reservation is a no-op', not public.release_credits('job-0000-0002'));
select tst.must_fail('a released reservation cannot be captured', $q$select public.capture_credits('job-0000-0002')$q$);
select tst.check('reserve the last 5 credits', (select balance from public.reserve_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cv_generation', 'job-0000-0003')) = 0);
select tst.must_fail('balance can never go below zero', $q$select public.reserve_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cv_analysis', 'job-0000-0004')$q$);
select tst.check('monthly grant applies once', (select applied from public.grant_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 100, 'grant_subscription', 'sub:SUB_x:period:2026-12-02')));
select tst.check('webhook retry of the same grant is ignored', (select (not applied) and balance = 100 from public.grant_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 100, 'grant_subscription', 'sub:SUB_x:period:2026-12-02')));
select tst.must_fail('negative subscription grant is rejected', $q$select public.grant_credits('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', -5, 'grant_subscription', 'sub:bad:00001')$q$);
commit;
select tst.check('ledger sums to the stored balance', (
  select sum(delta) from public.credit_transactions where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
) = (select balance from public.credit_balances where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'));

-- ---------------------------------------------------------------------------
-- Admin job posts
-- ---------------------------------------------------------------------------
begin;
select tst.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select tst.must_fail('a regular user cannot post a job', $q$insert into public.job_posts (title, company, country_code, employment_type, work_setting, description, apply_method, apply_url) values ('Designer', 'Acme', 'GH', 'full-time', 'remote', repeat('Real job description. ', 5), 'url', 'https://acme.example/jobs/1')$q$);
commit;

insert into public.admin_roles (user_id, role) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin');

begin;
select tst.act_as('authenticated', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select tst.check('A is now an admin', public.is_admin());
insert into public.job_posts (id, title, company, country_code, employment_type, work_setting, description, apply_method, apply_url)
values ('33333333-3333-3333-3333-333333333333', 'Content Designer', 'Harbourline Studio', 'REMOTE', 'contract', 'remote', repeat('Write clear copy for clinics. ', 5), 'url', 'https://harbourline.example/careers/1');
select tst.must_fail('a job cannot go live until the employer is verified', $q$update public.job_posts set status = 'live' where id = '33333333-3333-3333-3333-333333333333'$q$);
select tst.must_fail('salary max below min is rejected', $q$update public.job_posts set salary_currency = 'USD', salary_min = 90000, salary_max = 70000 where id = '33333333-3333-3333-3333-333333333333'$q$);
select tst.must_fail('an apply link must be https', $q$update public.job_posts set apply_url = 'javascript:alert(1)' where id = '33333333-3333-3333-3333-333333333333'$q$);
update public.job_posts set employer_verified = true, status = 'live', closes_on = current_date + 30 where id = '33333333-3333-3333-3333-333333333333';
select tst.check('publishing sets published_at', (select published_at is not null from public.job_posts where id = '33333333-3333-3333-3333-333333333333'));
select tst.check('admin can read the audit log of job changes', (select count(*) from public.audit_logs where target_id = '33333333-3333-3333-3333-333333333333') = 2);
commit;

begin;
select tst.act_as('anon');
select tst.check('visitors see the live job', (select count(*) from public.job_posts) = 1);
select tst.must_fail('visitors cannot edit a job', $q$update public.job_posts set title = 'x'$q$);
commit;

begin;
select tst.act_as('authenticated', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
update public.job_posts set title = 'Hacked';
select tst.check('regular users cannot change a job post', (select title from public.job_posts) = 'Content Designer');
select tst.check('regular users cannot read the audit log', (select count(*) from public.audit_logs) = 0);
commit;

update public.job_posts set closes_on = current_date - 1;
begin;
select tst.act_as('anon');
select tst.check('expired jobs disappear from the public board', (select count(*) from public.job_posts) = 0);
commit;

-- ---------------------------------------------------------------------------
-- Account deletion removes the user's data
-- ---------------------------------------------------------------------------
delete from auth.users where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select tst.check('deleting a user removes their profile and credits',
  not exists (select 1 from public.profiles where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
  and not exists (select 1 from public.credit_transactions where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'));

\echo 'ALL DATABASE TESTS PASSED'
