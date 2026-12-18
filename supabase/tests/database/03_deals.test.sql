-- Phase 3 tests: convert to opportunity, deal visibility by role, stage moves, won/lost, reassign, read-only.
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

-- Leads owned by E1, E2, E3 and one closed as not interested.
insert into public.leads (id, org_id, owner_id, status, name, company, estimated_value, lost_reason_id) values
  ('b0000000-0000-4000-8000-000000000001', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'qualified', 'Lead One', 'One Traders', 50000, null),
  ('b0000000-0000-4000-8000-000000000002', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000004', 'new', 'Lead Two', null, null, null),
  ('b0000000-0000-4000-8000-000000000003', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000005', 'new', 'Lead Three', null, 10000, null),
  ('b0000000-0000-4000-8000-000000000004', (select id from ids where name = 'org'), 'a0000000-0000-4000-8000-000000000003', 'not_interested', 'Lead Four', null, null,
   (select id from public.lost_reasons where org_id = (select id from ids where name = 'org') order by position limit 1));

insert into ids
select 'stage_' || lower(replace(name, ' ', '_')), id from public.pipeline_stages where org_id = (select id from ids where name = 'org');
insert into ids values
  ('reason', (select id from public.lost_reasons where org_id = (select id from ids where name = 'org') order by position limit 1)),
  ('other_stage', (select id from public.pipeline_stages where org_id = (select id from ids where name = 'other') order by position limit 1));

-- ---------------------------------------------------------------------------
-- Convert to opportunity
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
insert into ids values ('d1', public.convert_lead('b0000000-0000-4000-8000-000000000001'));
select isnt((select id from ids where name = 'd1'), null, 'executive converts their own lead');
select is((select status from public.leads where id = 'b0000000-0000-4000-8000-000000000001'), 'converted', 'lead becomes converted');
select is((select stage_id from public.deals where id = (select id from ids where name = 'd1')),
  (select id from ids where name = 'stage_new_opportunity'), 'deal starts in the first stage');
select is((select (value, title, owner_id)::text from public.deals where id = (select id from ids where name = 'd1')),
  '(50000.00,"One Traders",a0000000-0000-4000-8000-000000000003)', 'deal gets the lead''s value, company and owner');
select is((select count(*)::int from public.lead_events where lead_id = 'b0000000-0000-4000-8000-000000000001' and event_type = 'deal_created'), 1,
  'the lead timeline shows the new deal');
select throws_ok($$select public.convert_lead('b0000000-0000-4000-8000-000000000002')$$, 'P0002', null,
  'an executive cannot convert someone else''s lead');
select throws_ok($$select public.convert_lead('b0000000-0000-4000-8000-000000000004')$$, '22023', null,
  'a lead closed as not interested cannot be converted');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
insert into ids values ('d2', public.convert_lead('b0000000-0000-4000-8000-000000000002', 'Big order', 75000, current_date + 30));
select is((select (title, value, owner_id)::text from public.deals where id = (select id from ids where name = 'd2')),
  '("Big order",75000.00,a0000000-0000-4000-8000-000000000004)', 'manager converts a team lead with their own title and value; owner stays');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
insert into ids values ('d3', public.convert_lead('b0000000-0000-4000-8000-000000000003'));

-- ---------------------------------------------------------------------------
-- Visibility
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.deals), 3, 'admin sees every deal');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.deals), 2, 'manager sees their team''s deals only');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.deals), 1, 'executive sees only their own deal');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
select is((select count(*)::int from public.deals), 0, 'outsiders see no deals');
select throws_ok(format('select public.move_deal_stage(%L, %L)', (select id from ids where name = 'd1'), (select id from ids where name = 'stage_contacted')),
  'P0002', null, 'outsiders cannot move a deal');

-- ---------------------------------------------------------------------------
-- Stage moves, won and lost
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select throws_ok(format('select public.move_deal_stage(%L, %L)', (select id from ids where name = 'd1'), (select id from ids where name = 'stage_lost')),
  '22023', null, 'moving to Lost needs a reason');
select lives_ok(format('select public.move_deal_stage(%L, %L, %L, ''Budget cut'')', (select id from ids where name = 'd1'),
  (select id from ids where name = 'stage_lost'), (select id from ids where name = 'reason')), 'executive marks their deal lost with a reason');
select ok((select lost_at is not null and won_at is null and lost_reason_id is not null from public.deals where id = (select id from ids where name = 'd1')),
  'lost deal records the date and reason');
select lives_ok(format('select public.move_deal_stage(%L, %L)', (select id from ids where name = 'd1'), (select id from ids where name = 'stage_won')),
  'a lost deal can be moved to Won');
select ok((select won_at is not null and lost_at is null and lost_reason_id is null from public.deals where id = (select id from ids where name = 'd1')),
  'won deal records the date and clears the lost reason');
select lives_ok(format('select public.move_deal_stage(%L, %L)', (select id from ids where name = 'd1'), (select id from ids where name = 'stage_negotiation')),
  'a won deal can be reopened');
select ok((select won_at is null and lost_at is null from public.deals where id = (select id from ids where name = 'd1')),
  'reopened deal is neither won nor lost');
select is((select count(*)::int from public.lead_events where lead_id = 'b0000000-0000-4000-8000-000000000001' and event_type = 'deal_stage_changed'), 3,
  'every stage change is on the timeline');
select throws_ok(format('select public.move_deal_stage(%L, %L)', (select id from ids where name = 'd1'), (select id from ids where name = 'other_stage')),
  '22023', null, 'a stage from another workspace is refused');
select throws_ok(format('update public.deals set stage_id = %L where id = %L', (select id from ids where name = 'stage_won'), (select id from ids where name = 'd1')),
  '42501', null, 'stage cannot be changed directly, only through the function');
update public.deals set title = 'Renamed deal', value = 60000 where id = (select id from ids where name = 'd1');
select is((select (title, value)::text from public.deals where id = (select id from ids where name = 'd1')), '("Renamed deal",60000.00)',
  'executive edits title and value of their deal');

-- ---------------------------------------------------------------------------
-- Reassign
-- ---------------------------------------------------------------------------
select throws_ok(format('select public.assign_deal(%L, %L)', (select id from ids where name = 'd1'), 'a0000000-0000-4000-8000-000000000004'),
  '42501', null, 'executives cannot reassign deals');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select throws_ok(format('select public.assign_deal(%L, %L)', (select id from ids where name = 'd1'), 'a0000000-0000-4000-8000-000000000005'),
  '42501', null, 'managers cannot give deals to people outside their team');
select lives_ok(format('select public.assign_deal(%L, %L)', (select id from ids where name = 'd1'), 'a0000000-0000-4000-8000-000000000004'),
  'manager reassigns a deal within the team');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.deals), 0, 'the previous owner no longer sees the deal');

-- ---------------------------------------------------------------------------
-- More deals on a converted lead; read-only after the trial
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
insert into ids values ('d4', public.convert_lead('b0000000-0000-4000-8000-000000000001', 'Second order'));
select is((select count(*)::int from public.deals where lead_id = 'b0000000-0000-4000-8000-000000000001'), 2,
  'a converted lead can get another deal');

select pg_temp.act_as_postgres();
update public.organizations set trial_ends_at = now() - interval '1 day' where id = (select id from ids where name = 'org');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select throws_ok(format('select public.move_deal_stage(%L, %L)', (select id from ids where name = 'd2'), (select id from ids where name = 'stage_contacted')),
  '42501', null, 'deals cannot move after the trial ends');
select throws_ok($$select public.convert_lead('b0000000-0000-4000-8000-000000000003')$$, '42501', null,
  'leads cannot be converted after the trial ends');

select * from finish();
rollback;
