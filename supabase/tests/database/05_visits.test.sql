-- Phase 5 tests: field visits (plan, check in/out, who can see and edit), timeline, photo storage access.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.act_as_postgres() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- People: admin (AD), manager (MG), exec E1 + E2 report to MG, exec E3 reports to nobody; outsider X in Org Y.
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('a0000000-0000-4000-8000-000000000001', 'ad@t.local', '{"full_name":"Ad Admin"}', 'authenticated', 'authenticated'),
  ('a0000000-0000-4000-8000-000000000002', 'mg@t.local', '{"full_name":"Mg Manager"}', 'authenticated', 'authenticated'),
  ('a0000000-0000-4000-8000-000000000003', 'e1@t.local', '{"full_name":"E1 Exec"}', 'authenticated', 'authenticated'),
  ('a0000000-0000-4000-8000-000000000004', 'e2@t.local', '{"full_name":"E2 Exec"}', 'authenticated', 'authenticated'),
  ('a0000000-0000-4000-8000-000000000005', 'e3@t.local', '{"full_name":"E3 Exec"}', 'authenticated', 'authenticated'),
  ('a0000000-0000-4000-8000-000000000009', 'x@t.local',  '{"full_name":"X Outsider"}', 'authenticated', 'authenticated');

create temp table ids (name text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
insert into ids values ('org', public.create_organization('Deal Test Co'));
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
insert into ids values ('other', public.create_organization('Other Co'));

select pg_temp.act_as_postgres();
insert into public.memberships (org_id, user_id, role, manager_id)
select (select id from ids where name = 'org'), u, r, m::uuid
from (values
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'manager',   null),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'executive', 'a0000000-0000-4000-8000-000000000002'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'executive', 'a0000000-0000-4000-8000-000000000002'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'executive', null)
) as v(u, r, m);

insert into public.leads (id, org_id, owner_id, status, name) values
  ('b0000000-0000-4000-8000-000000000001', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'new', 'E1 Lead'),
  ('b0000000-0000-4000-8000-000000000002', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000004', 'new', 'E2 Lead');

create function pg_temp.visit(p_name text) returns public.field_visits language sql as $$
  select * from public.field_visits where id = (select id from ids where name = p_name)
$$;
grant execute on function pg_temp.visit(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Planning
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
insert into ids values ('v1', public.plan_visit((select id from ids where name = 'org'),
  jsonb_build_object('lead_id', 'b0000000-0000-4000-8000-000000000001', 'planned_at', now() + interval '1 hour', 'purpose', 'Show samples')));
select is((pg_temp.visit('v1')).owner_id, 'a0000000-0000-4000-8000-000000000003'::uuid, 'executive plans a visit for themselves');
select is((select count(*)::int from public.lead_events where lead_id = 'b0000000-0000-4000-8000-000000000001' and event_type = 'visit_planned'), 1,
  'planned visit is on the lead timeline');
select throws_ok(format('select public.plan_visit(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('lead_id', 'b0000000-0000-4000-8000-000000000002', 'planned_at', now())), 'P0002', null,
  'executives cannot plan visits on someone else''s lead');
select throws_ok(format('select public.plan_visit(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('planned_at', now())), 'P0002', null, 'a visit needs a lead');
select throws_ok(format('select public.plan_visit(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('lead_id', 'b0000000-0000-4000-8000-000000000001')), '22023', null, 'a visit needs a date and time');
select throws_ok(format('select public.plan_visit(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('lead_id', 'b0000000-0000-4000-8000-000000000001', 'planned_at', now(), 'owner_id', 'a0000000-0000-4000-8000-000000000004')),
  '42501', null, 'executives cannot plan visits for others');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
insert into ids values ('v2', public.plan_visit((select id from ids where name = 'org'),
  jsonb_build_object('lead_id', 'b0000000-0000-4000-8000-000000000002', 'planned_at', now() + interval '1 day',
                     'owner_id', 'a0000000-0000-4000-8000-000000000004')));
select pg_temp.act_as_postgres();
select is((select count(*)::int from public.notifications where user_id = 'a0000000-0000-4000-8000-000000000004' and type = 'visit_assigned'), 1,
  'manager plans a visit for a team member, who is notified');

-- ---------------------------------------------------------------------------
-- Visibility
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.field_visits), 2, 'manager sees the team''s visits');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000004');
select is((select count(*)::int from public.field_visits), 1, 'executive sees only their own visits');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
select is((select count(*)::int from public.field_visits), 0, 'outsiders see no visits');

-- ---------------------------------------------------------------------------
-- Check in / check out
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select throws_ok(format('select public.check_in_visit(%L, 18.5, 73.8, 10, ''ok'')', (select id from ids where name = 'v2')),
  '42501', null, 'only the person doing the visit can check in');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select throws_ok(format('select public.check_out_visit(%L, %L)', (select id from ids where name = 'v1'), '{"outcome":"x"}'),
  '22023', null, 'cannot check out before checking in');
select lives_ok(format('select public.check_in_visit(%L, 18.5204, 73.8567, 14.5, ''ok'')', (select id from ids where name = 'v1')),
  'executive checks in with GPS');
select ok((select check_in_at is not null and check_in_location_status = 'ok' and check_in_lat = 18.5204 and check_in_accuracy_m = 14.5
           from public.field_visits where id = (select id from ids where name = 'v1')), 'check-in stores time, location and accuracy');
select throws_ok(format('select public.check_in_visit(%L)', (select id from ids where name = 'v1')), '22023', null,
  'cannot check in twice');
select throws_ok(format('update public.field_visits set check_in_at = now() - interval ''2 hours'' where id = %L', (select id from ids where name = 'v1')),
  '42501', null, 'check-in time cannot be edited');
select throws_ok(format('update public.field_visits set check_in_lat = 10 where id = %L', (select id from ids where name = 'v1')),
  '42501', null, 'check-in location cannot be edited');
select throws_ok(format('update public.field_visits set planned_at = now() + interval ''1 day'' where id = %L', (select id from ids where name = 'v1')),
  '22023', null, 'a started visit cannot be rescheduled');
select throws_ok(format('select public.check_out_visit(%L, %L)', (select id from ids where name = 'v1'), '{"outcome":"  "}'),
  '22023', null, 'check-out needs an outcome');
select lives_ok(format('select public.check_out_visit(%L, %L)', (select id from ids where name = 'v1'),
  jsonb_build_object('outcome', 'Agreed on price', 'mom', 'Discussed discount', 'next_step', 'Send PO',
                     'expense_amount', '250.50', 'expense_note', 'Auto')), 'executive checks out with outcome, MOM and expense');
select ok((select check_out_at is not null and expense_amount = 250.50 and mom = 'Discussed discount'
           from public.field_visits where id = (select id from ids where name = 'v1')), 'check-out details are saved');
select is((select count(*)::int from public.lead_events where lead_id = 'b0000000-0000-4000-8000-000000000001'
           and event_type in ('visit_checked_in', 'visit_checked_out')), 2, 'check-in and check-out are on the timeline');
update public.field_visits set mom = 'Discussed 5% discount' where id = (select id from ids where name = 'v1');
select is((pg_temp.visit('v1')).mom, 'Discussed 5% discount', 'notes can be corrected after the visit');

-- No location: check-in still works and says why
select pg_temp.act_as('a0000000-0000-4000-8000-000000000004');
select lives_ok(format('select public.check_in_visit(%L, null, null, null, ''denied'')', (select id from ids where name = 'v2')),
  'check-in works when location is blocked');
select ok((select check_in_location_status = 'denied' and check_in_lat is null from public.field_visits where id = (select id from ids where name = 'v2')),
  'the visit records that location was blocked');

-- ---------------------------------------------------------------------------
-- Photos
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select ok(public.visit_photo_access((select id from ids where name = 'org') || '/' || (select id from ids where name = 'v1') || '/p.jpg', true),
  'the visit owner may upload a photo');
select lives_ok(format('insert into storage.objects (bucket_id, name, owner_id) values (''visit-photos'', %L, %L)',
  (select id from ids where name = 'org') || '/' || (select id from ids where name = 'v1') || '/p.jpg', 'a0000000-0000-4000-8000-000000000003'),
  'the visit owner uploads to the private bucket');
update public.field_visits set photo_url = (select id from ids where name = 'org') || '/' || (select id from ids where name = 'v1') || '/p.jpg'
where id = (select id from ids where name = 'v1');
select throws_ok(format('update public.field_visits set photo_url = %L where id = %L', 'someone-else/x.jpg', (select id from ids where name = 'v1')),
  '22023', null, 'a photo path from another visit is refused');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000004');
select throws_ok(format('insert into storage.objects (bucket_id, name, owner_id) values (''visit-photos'', %L, %L)',
  (select id from ids where name = 'org') || '/' || (select id from ids where name = 'v1') || '/q.jpg', 'a0000000-0000-4000-8000-000000000004'),
  '42501', null, 'others cannot upload photos to your visit');
select is((select count(*)::int from storage.objects where bucket_id = 'visit-photos'), 0, 'others cannot see your visit photo');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select is((select count(*)::int from storage.objects where bucket_id = 'visit-photos'), 1, 'the manager can see the team member''s visit photo');

-- ---------------------------------------------------------------------------
-- Read-only after the trial
-- ---------------------------------------------------------------------------
select pg_temp.act_as_postgres();
update public.organizations set trial_ends_at = now() - interval '1 day' where id = (select id from ids where name = 'org');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select throws_ok(format('select public.plan_visit(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('lead_id', 'b0000000-0000-4000-8000-000000000001', 'planned_at', now())), '42501', null,
  'no new visits after the trial ends');

select * from finish();
rollback;
