-- Make an existing account an administrator.
-- Run in Supabase › SQL Editor after the person has signed up and confirmed
-- their email. Replace the address, then run. Every admin action is audited.

insert into public.admin_roles (user_id, role)
select id, 'admin' from auth.users where email = 'you@example.com'
on conflict (user_id) do update set role = 'admin', updated_at = now();

-- To remove admin access:
-- delete from public.admin_roles where user_id = (select id from auth.users where email = 'you@example.com');
