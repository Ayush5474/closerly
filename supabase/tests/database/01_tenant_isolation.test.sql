-- Phase 1 security tests. Run with:  npx supabase test db
-- Proves: Org A can never see or change Org B, roles are enforced, and an expired trial is read-only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(34);

-- ---------------------------------------------------------------------------
-- Helpers: act as a user (or as anon) the same way the API does.
-- ---------------------------------------------------------------------------
create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function pg_temp.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
end $$;

create function pg_temp.act_as_postgres() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

grant execute on all functions in schema pg_temp to authenticated, anon;

-- Test users: A1 (will own Org A), A2 (will join Org A), B1 (owns Org B).
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('11111111-1111-4111-8111-111111111111', 'a1@test.local', '{"full_name":"Alice A1"}', 'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'a2@test.local', '{"full_name":"Arun A2"}',  'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'b1@test.local', '{"full_name":"Bina B1"}',  'authenticated', 'authenticated');

select is((select count(*)::int from public.profiles where id in (
  '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333')),
  3, 'sign-up trigger creates a profile for each new user');

-- ---------------------------------------------------------------------------
-- Create two workspaces
-- ---------------------------------------------------------------------------
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
create temp table ids (name text primary key, id uuid) on commit drop;
grant all on ids to authenticated, anon;
insert into ids values ('org_a', public.create_organization('Org A Pvt Ltd', 'Retail', '1-10'));

select pg_temp.act_as('33333333-3333-4333-8333-333333333333');
insert into ids values ('org_b', public.create_organization('Org B Traders'));

select pg_temp.act_as_postgres();
select is((select role from public.memberships where org_id = (select id from ids where name = 'org_a')
           and user_id = '11111111-1111-4111-8111-111111111111'),
  'admin', 'creator becomes admin of the new workspace');
select is((select status || '/' || plan from public.organizations where id = (select id from ids where name = 'org_a')),
  'trialing/trial', 'new workspace starts on trial');
select ok((select trial_ends_at between now() + interval '13 days 23 hours' and now() + interval '14 days 1 hour'
           from public.organizations where id = (select id from ids where name = 'org_a')),
  'trial ends 14 days after sign-up');

-- ---------------------------------------------------------------------------
-- Isolation: A1 can never see or touch Org B
-- ---------------------------------------------------------------------------
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');

select results_eq('select name from public.organizations', array['Org A Pvt Ltd'],
  'A1 sees only Org A in organizations');
select is((select count(*)::int from public.memberships where org_id = (select id from ids where name = 'org_b')),
  0, 'A1 sees no memberships of Org B');
select is((select count(*)::int from public.profiles where id = '33333333-3333-4333-8333-333333333333'),
  0, 'A1 cannot see the profile of a user who is only in Org B');
select throws_ok(format('select * from public.list_members(%L)', (select id from ids where name = 'org_b')),
  '42501', null, 'A1 cannot list members of Org B');
select throws_ok(format('select * from public.create_invitation(%L, ''admin'')', (select id from ids where name = 'org_b')),
  '42501', null, 'A1 cannot create an invite into Org B');

update public.organizations set name = 'Hacked' where id = (select id from ids where name = 'org_b');
select pg_temp.act_as_postgres();
select is((select name from public.organizations where id = (select id from ids where name = 'org_b')),
  'Org B Traders', 'A1 cannot rename Org B');

select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select throws_ok(format(
  'insert into public.memberships (org_id, user_id, role) values (%L, %L, ''admin'')',
  (select id from ids where name = 'org_b'), '11111111-1111-4111-8111-111111111111'),
  '42501', null, 'A1 cannot add themselves to Org B directly');
select throws_ok(format('update public.organizations set plan = ''pro'', status = ''active'' where id = %L',
  (select id from ids where name = 'org_a')),
  '42501', null, 'admins cannot change plan/status from the app');
select throws_ok(format('update public.organizations set trial_ends_at = now() + interval ''1 year'' where id = %L',
  (select id from ids where name = 'org_a')),
  '42501', null, 'admins cannot extend their own trial');

select pg_temp.act_as('33333333-3333-4333-8333-333333333333');
select results_eq('select name from public.organizations', array['Org B Traders'],
  'B1 sees only Org B in organizations');

-- ---------------------------------------------------------------------------
-- Invitations
-- ---------------------------------------------------------------------------
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
insert into ids select 'invite', id from public.create_invitation((select id from ids where name = 'org_a'), 'executive',
  '11111111-1111-4111-8111-111111111111');
create temp table tokens on commit drop as
  select token from public.invitations where id = (select id from ids where name = 'invite');
grant all on tokens to authenticated, anon;

select pg_temp.act_as('33333333-3333-4333-8333-333333333333');
select is((select count(*)::int from public.invitations), 0, 'B1 cannot see Org A invitations (tokens stay secret)');

select pg_temp.act_as_anon();
select is((select org_name from public.get_invitation((select token from tokens))), 'Org A Pvt Ltd',
  'invite preview works before login');
select is((select count(*)::int from public.get_invitation('not-a-real-token')), 0, 'unknown token shows nothing');
select throws_ok('select count(*) from public.organizations', '42501', null, 'anonymous visitors cannot read organizations');
select throws_ok(format('select public.accept_invitation(%L)', (select token from tokens)),
  '42501', null, 'anonymous visitors cannot accept an invite');

select pg_temp.act_as('22222222-2222-4222-8222-222222222222');
select is((select count(*)::int from public.organizations), 0, 'A2 sees nothing before joining');
select is(public.accept_invitation((select token from tokens)), (select id from ids where name = 'org_a'),
  'A2 accepts the invite and joins Org A');
select results_eq('select name from public.organizations', array['Org A Pvt Ltd'], 'A2 now sees Org A only');
select is(public.my_role((select id from ids where name = 'org_a')), 'executive', 'A2 got the invited role');

select pg_temp.act_as('33333333-3333-4333-8333-333333333333');
select throws_ok(format('select public.accept_invitation(%L)', (select token from tokens)),
  '22023', null, 'an invite link works only once');

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------
select pg_temp.act_as('22222222-2222-4222-8222-222222222222');
select throws_ok(format('select * from public.create_invitation(%L, ''admin'')', (select id from ids where name = 'org_a')),
  '42501', null, 'executives cannot invite');
select is((select count(*)::int from public.invitations), 0, 'executives cannot see invitations');
update public.organizations set name = 'Exec rename' where id = (select id from ids where name = 'org_a');
select pg_temp.act_as_postgres();
select is((select name from public.organizations where id = (select id from ids where name = 'org_a')),
  'Org A Pvt Ltd', 'executives cannot edit workspace settings');

select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select throws_ok(format('select public.update_member(id, ''executive'', null, true, true, 0) from public.memberships where org_id = %L and user_id = %L',
  (select id from ids where name = 'org_a'), '11111111-1111-4111-8111-111111111111'),
  '42501', null, 'admins cannot demote themselves');

-- Admin deactivates A2: A2 loses all access.
select lives_ok(format('select public.update_member(id, ''executive'', null, false, true, 0) from public.memberships where org_id = %L and user_id = %L',
  (select id from ids where name = 'org_a'), '22222222-2222-4222-8222-222222222222'),
  'admin can deactivate a member');
select pg_temp.act_as('22222222-2222-4222-8222-222222222222');
select is((select count(*)::int from public.organizations), 0, 'a deactivated member sees nothing');

-- ---------------------------------------------------------------------------
-- Trial expiry: workspace becomes read-only in the database
-- ---------------------------------------------------------------------------
select pg_temp.act_as_postgres();
update public.organizations set trial_ends_at = now() - interval '1 minute' where id = (select id from ids where name = 'org_a');

select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select is(public.can_write((select id from ids where name = 'org_a')), false, 'can_write is false after the trial ends');
select results_eq('select name from public.organizations', array['Org A Pvt Ltd'], 'data is still readable after expiry');
update public.organizations set name = 'Renamed after expiry' where id = (select id from ids where name = 'org_a');
select pg_temp.act_as_postgres();
select is((select name from public.organizations where id = (select id from ids where name = 'org_a')),
  'Org A Pvt Ltd', 'expired workspace cannot be edited');

select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select throws_ok(format('select * from public.create_invitation(%L, ''executive'')', (select id from ids where name = 'org_a')),
  '42501', 'This workspace is read-only because the trial has ended.', 'expired workspace cannot invite');

select * from finish();
rollback;
