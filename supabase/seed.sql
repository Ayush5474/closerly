-- Demo data. Runs on `npx supabase db reset` (local) and `supabase db push --include-seed` (online).
-- Safe to run more than once: fixed ids + ON CONFLICT DO NOTHING.
--
-- Demo logins (password for all: Closerly@123)
--   admin@closerly.test     Asha Admin      admin of "Demo Traders" and of "Expired Co" (trial ended)
--   manager@closerly.test   Manoj Manager   manager in "Demo Traders"
--   esha@closerly.test      Esha Executive  executive, reports to Manoj
--   eric@closerly.test      Eric Executive  executive, reports to Manoj
--   ekta@closerly.test      Ekta Executive  executive, reports to Manoj

-- ---------------------------------------------------------------------------
-- Users (auth.users + auth.identities). The profile is created by the sign-up trigger.
-- ---------------------------------------------------------------------------
with demo_users (id, email, full_name) as (
  values
    ('00000000-0000-4000-a000-000000000001'::uuid, 'admin@closerly.test',   'Asha Admin'),
    ('00000000-0000-4000-a000-000000000002'::uuid, 'manager@closerly.test', 'Manoj Manager'),
    ('00000000-0000-4000-a000-000000000003'::uuid, 'esha@closerly.test',    'Esha Executive'),
    ('00000000-0000-4000-a000-000000000004'::uuid, 'eric@closerly.test',    'Eric Executive'),
    ('00000000-0000-4000-a000-000000000005'::uuid, 'ekta@closerly.test',    'Ekta Executive')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('Closerly@123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', full_name),
  now(), now(), '', '', '', ''
from demo_users
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id::text like '00000000-0000-4000-a000-%'
on conflict (provider_id, provider) do nothing;

-- Make sure profiles exist even if the trigger was added after the users.
insert into public.profiles (id, full_name)
select u.id, u.raw_user_meta_data ->> 'full_name'
from auth.users u
where u.id::text like '00000000-0000-4000-a000-%'
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Workspaces
-- ---------------------------------------------------------------------------
insert into public.organizations (id, name, slug, industry, team_size, plan, status, trial_ends_at)
values
  ('00000000-0000-4000-b000-000000000001', 'Demo Traders', 'demo-traders', 'Distribution', '11-50',
   'trial', 'trialing', now() + interval '10 days'),
  ('00000000-0000-4000-b000-000000000002', 'Expired Co', 'expired-co', 'Manufacturing', '1-10',
   'trial', 'trialing', now() - interval '1 day')
on conflict (id) do nothing;

insert into public.memberships (org_id, user_id, role, manager_id, in_round_robin, monthly_target)
values
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000001', 'admin',     null, false, 0),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002', 'manager',   '00000000-0000-4000-a000-000000000001', false, 1500000),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000003', 'executive', '00000000-0000-4000-a000-000000000002', true,  500000),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000004', 'executive', '00000000-0000-4000-a000-000000000002', true,  500000),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000005', 'executive', '00000000-0000-4000-a000-000000000002', true,  500000),
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000001', 'admin',     null, false, 0)
on conflict (org_id, user_id) do nothing;
