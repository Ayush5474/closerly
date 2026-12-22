-- Phase 6 tests: dashboard and reports count only what each person is allowed to see.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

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
insert into ids values ('org', public.create_organization('Report Test Co'));
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
insert into ids values ('other', public.create_organization('Other Co'));

select pg_temp.act_as_postgres();
insert into public.memberships (org_id, user_id, role, manager_id, monthly_target)
select (select id from ids where name = 'org'), u, r, m::uuid, t
from (values
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'manager',   null, 0),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'executive', 'a0000000-0000-4000-8000-000000000002', 100000),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'executive', 'a0000000-0000-4000-8000-000000000002', 200000),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'executive', null, 300000)
) as v(u, r, m, t);

insert into ids
select 'stage_' || lower(replace(name, ' ', '_')), id from public.pipeline_stages where org_id = (select id from ids where name = 'org');
insert into ids values
  ('reason', (select id from public.lost_reasons where org_id = (select id from ids where name = 'org') order by position limit 1)),
  ('source', (select id from public.lead_sources where org_id = (select id from ids where name = 'org') order by position limit 1));

-- Leads: E1 has 2 (one converted, from a source), E2 has 1, E3 has 1, one unassigned, one prospect of E1.
insert into public.leads (id, org_id, owner_id, status, name, source_id) values
  ('b0000000-0000-4000-8000-000000000001', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'converted', 'E1 Lead A', (select id from ids where name = 'source')),
  ('b0000000-0000-4000-8000-000000000002', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'new', 'E1 Lead B', (select id from ids where name = 'source')),
  ('b0000000-0000-4000-8000-000000000003', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000004', 'contacted', 'E2 Lead', null),
  ('b0000000-0000-4000-8000-000000000004', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000005', 'new', 'E3 Lead', null),
  ('b0000000-0000-4000-8000-000000000005', (select id from ids where name = 'org'), null, 'new', 'Unassigned Lead', null),
  ('b0000000-0000-4000-8000-000000000006', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'prospect', 'E1 Prospect', null);

-- Deals: E1 won 50k today and has 1 open 10k; E2 lost 20k today; E3 won 70k today; an old win (60 days ago) for E1.
insert into public.deals (org_id, lead_id, owner_id, title, value, stage_id, won_at, lost_at, lost_reason_id) values
  ((select id from ids where name = 'org'), 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'E1 won', 50000, (select id from ids where name = 'stage_won'), now(), null, null),
  ((select id from ids where name = 'org'), 'b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', 'E1 open', 10000, (select id from ids where name = 'stage_new_opportunity'), null, null, null),
  ((select id from ids where name = 'org'), 'b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004', 'E2 lost', 20000, (select id from ids where name = 'stage_lost'), null, now(), (select id from ids where name = 'reason')),
  ((select id from ids where name = 'org'), 'b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000005', 'E3 won', 70000, (select id from ids where name = 'stage_won'), now(), null, null),
  ((select id from ids where name = 'org'), 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'E1 old win', 99000, (select id from ids where name = 'stage_won'), now() - interval '60 days', null, null);

-- Activities: E1 did a call and a meeting today, has one overdue task; E2 has one pending call later today; E3 did a call.
insert into public.activities (org_id, owner_id, type, title, due_at, completed_at) values
  ((select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'call', 'E1 call', null, now()),
  ((select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'meeting', 'E1 meeting', null, now()),
  ((select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'task', 'E1 overdue', now() - interval '2 days', null),
  ((select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000004', 'call', 'E2 later', now() + interval '1 minute', null),
  ((select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000005', 'call', 'E3 call', null, now());

-- Visits: E1 one done with 300 expense, one missed (planned 3 days ago); E2 one upcoming.
insert into public.field_visits (org_id, lead_id, owner_id, planned_at, check_in_at, check_in_location_status, check_out_at, outcome, expense_amount) values
  ((select id from ids where name = 'org'), 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', now() - interval '1 hour', now() - interval '1 hour', 'denied', now(), 'Met', 300),
  ((select id from ids where name = 'org'), 'b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', now() - interval '3 days', null, null, null, null, null),
  ((select id from ids where name = 'org'), 'b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004', now() + interval '2 days', null, null, null, null, null);

-- Period used below: the last 30 days up to tomorrow.
create function pg_temp.dash() returns jsonb language sql as $$
  select public.dashboard_summary((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day')
$$;
create function pg_temp.member(p_dash jsonb, p_user uuid) returns jsonb language sql as $$
  select t from jsonb_array_elements(p_dash->'team') t where (t->>'user_id')::uuid = p_user
$$;
create function pg_temp.stage(p_dash jsonb, p_name text) returns jsonb language sql as $$
  select s from jsonb_array_elements(p_dash->'stages') s where s->>'name' = p_name
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ---------------------------------------------------------------------------
-- Dashboard: admin sees the whole workspace
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select is((pg_temp.dash()->'cards'->>'total_leads')::int, 5, 'admin: total leads counts everyone and skips prospects');
select is((pg_temp.dash()->'cards'->>'active_deals')::int, 1, 'admin: one open deal');
select is((pg_temp.dash()->'cards'->>'won_value')::numeric, 120000::numeric, 'admin: won revenue in the period leaves out the old win');
select is((pg_temp.dash()->'cards'->>'overdue_activities')::int, 1, 'admin: one overdue activity');
select is(jsonb_array_length(pg_temp.dash()->'team'), 5, 'admin: team table lists all 5 active members');
select is((pg_temp.stage(pg_temp.dash(), 'Won')->>'count')::int, 2, 'admin: Won stage counts only wins in the period');
select is((pg_temp.stage(pg_temp.dash(), 'Lost')->>'value')::numeric, 20000::numeric, 'admin: Lost stage shows value lost in the period');
select is((pg_temp.member(pg_temp.dash(), 'a0000000-0000-4000-8000-000000000003')->>'activities_done')::int, 2, 'admin: E1 did 2 activities');
select is((pg_temp.member(pg_temp.dash(), 'a0000000-0000-4000-8000-000000000003')->>'visits_done')::int, 1, 'admin: E1 did 1 visit');
select is((pg_temp.member(pg_temp.dash(), 'a0000000-0000-4000-8000-000000000005')->>'monthly_target')::numeric, 300000::numeric, 'admin: E3 target is shown');
select is((pg_temp.member(pg_temp.dash(), 'a0000000-0000-4000-8000-000000000002')->>'won_this_month')::numeric, 50000::numeric, 'admin: manager''s target progress counts the team''s wins');

-- ---------------------------------------------------------------------------
-- Dashboard: manager sees own team, executive sees only themselves
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select is((pg_temp.dash()->'cards'->>'total_leads')::int, 4, 'manager: E1, E2 and unassigned leads only');
select is((pg_temp.dash()->'cards'->>'won_value')::numeric, 50000::numeric, 'manager: E3''s win is not counted');
select is(jsonb_array_length(pg_temp.dash()->'team'), 3, 'manager: team table is self + 2 reports');
select ok(pg_temp.member(pg_temp.dash(), 'a0000000-0000-4000-8000-000000000005') is null, 'manager: E3 is not in the team table');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000004');
select is((pg_temp.dash()->'cards'->>'total_leads')::int, 1, 'executive: only own leads');
select is((pg_temp.dash()->'cards'->>'won_value')::numeric, 0::numeric, 'executive: only own wins');
select is(jsonb_array_length(pg_temp.dash()->'team'), 1, 'executive: team table is just themselves');

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select is((select converted::int from public.report_leads_by_source((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day')
           where source_id = (select id from ids where name = 'source')), 1, 'leads report: 1 converted from the source');
select is((select conversion_pct from public.report_leads_by_source((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day')
           where source_id = (select id from ids where name = 'source')), 50.0, 'leads report: 50% conversion for the source');
select is((select sum(total)::int from public.report_leads_by_source((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day',
           'a0000000-0000-4000-8000-000000000003')), 3, 'leads report: person filter (E1 has 3 incl. the prospect)');
select is((select won_value from public.report_deals_by_owner((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day')
           where owner_id = 'a0000000-0000-4000-8000-000000000003'), 50000::numeric, 'deals report: E1 won 50k in the period');
select is((select win_rate_pct from public.report_deals_by_owner((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day')
           where owner_id = 'a0000000-0000-4000-8000-000000000004'), 0.0, 'deals report: E2 win rate is 0%');
select is((select lost_count::int from public.report_lost_reasons((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day')), 1,
  'lost reasons report: one lost deal with its reason');
select results_eq(
  format('select calls::int, meetings::int, completed::int, overdue::int from public.report_activities_by_owner(%L, now() - interval ''30 days'', now() + interval ''1 day'') where owner_id = %L',
         (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003'),
  $$ values (1, 1, 2, 1) $$, 'activities report: E1 did 1 call + 1 meeting, 1 overdue');
select results_eq(
  format('select planned::int, done::int, missed::int, expenses from public.report_visits_by_owner(%L, now() - interval ''30 days'', now() + interval ''30 days'') where owner_id = %L',
         (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003'),
  $$ values (2, 1, 1, 300::numeric) $$, 'visits report: E1 planned 2, did 1, missed 1, spent 300');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.report_deals_by_owner((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day')), 1,
  'executive: deals report shows only their own row');
select is((select count(*)::int from public.report_activities_by_owner((select id from ids where name = 'org'), now() - interval '30 days', now() + interval '1 day',
           'a0000000-0000-4000-8000-000000000005')), 0, 'executive: filtering by someone else returns nothing');

-- ---------------------------------------------------------------------------
-- Access and input checks
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
select throws_ok(format('select public.dashboard_summary(%L, now() - interval ''1 day'', now())', (select id from ids where name = 'org')),
  '42501', null, 'outsiders cannot open another workspace''s dashboard');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select throws_ok(format('select * from public.report_visits_by_owner(%L, now(), now() - interval ''1 day'')', (select id from ids where name = 'org')),
  '22023', null, 'end date must be after start date');
select pg_temp.act_as_postgres();
select ok(not has_function_privilege('anon', 'public.dashboard_summary(uuid, timestamptz, timestamptz)', 'execute'),
  'logged-out visitors cannot call the dashboard');

select * from finish();
rollback;
