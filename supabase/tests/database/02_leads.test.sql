-- Phase 2 tests: masters, lead visibility by role, duplicates, round-robin, import, assignment, status.
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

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
insert into ids values ('org', public.create_organization('Lead Test Co'));
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
insert into ids values ('other', public.create_organization('Other Co'));

select pg_temp.act_as_postgres();
insert into public.memberships (org_id, user_id, role, manager_id, in_round_robin, joined_at)
select (select id from ids where name = 'org'), u, r, m::uuid, rr, now() + (n || ' seconds')::interval
from (values
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'manager',   null, false, 1),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'executive', 'a0000000-0000-4000-8000-000000000002', true, 2),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'executive', 'a0000000-0000-4000-8000-000000000002', true, 3),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'executive', null, true, 4)
) as v(u, r, m, rr, n);
-- Admin is not in the round-robin pool.
update public.memberships set in_round_robin = false where user_id = 'a0000000-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------
-- Masters
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.pipeline_stages where org_id = (select id from ids where name = 'org')), 6,
  'new workspace gets 6 default pipeline stages');
select is((select string_agg(name, ',' order by position) from public.pipeline_stages where org_id = (select id from ids where name = 'org')),
  'New Opportunity,Contacted,Proposal Sent,Negotiation,Won,Lost', 'stages are in the brief''s order');
select ok((select count(*) from public.lead_sources where org_id = (select id from ids where name = 'org')) >= 5,
  'new workspace gets default lead sources');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select lives_ok(format('insert into public.products (org_id, name, position) values (%L, ''Pumps'', 1)', (select id from ids where name = 'org')),
  'admin can add a product');
select throws_ok(format('insert into public.products (org_id, name, position) values (%L, ''pumps'', 2)', (select id from ids where name = 'org')),
  '23505', null, 'duplicate master names are refused (ignoring case)');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select throws_ok(format('insert into public.products (org_id, name) values (%L, ''Valves'')', (select id from ids where name = 'org')),
  '42501', null, 'managers cannot add masters');
update public.lead_sources set name = 'Hacked' where org_id = (select id from ids where name = 'org');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
select is((select count(*)::int from public.lead_sources where org_id = (select id from ids where name = 'org')), 0,
  'outsiders cannot see another workspace''s masters');
select pg_temp.act_as_postgres();
select is((select count(*)::int from public.lead_sources where name = 'Hacked'), 0, 'managers cannot rename masters');

-- ---------------------------------------------------------------------------
-- Creating leads: owners and round-robin
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
insert into ids values ('l1', public.create_lead((select id from ids where name = 'org'), '{"name":"RR One","phone":"+91 90000 00001"}'));
insert into ids values ('l2', public.create_lead((select id from ids where name = 'org'), '{"name":"RR Two","phone":"9000000002"}'));
insert into ids values ('l3', public.create_lead((select id from ids where name = 'org'), '{"name":"RR Three","phone":"9000000003"}'));
insert into ids values ('l4', public.create_lead((select id from ids where name = 'org'), '{"name":"RR Four","phone":"9000000004"}'));
select pg_temp.act_as_postgres();
select results_eq(
  format('select owner_id from public.leads where id in (select id from ids where name in (''l1'',''l2'',''l3'',''l4'')) order by phone'),
  $$values ('a0000000-0000-4000-8000-000000000003'::uuid), ('a0000000-0000-4000-8000-000000000004'::uuid),
           ('a0000000-0000-4000-8000-000000000005'::uuid), ('a0000000-0000-4000-8000-000000000003'::uuid)$$,
  'round-robin gives leads in turn to E1, E2, E3, then E1 again');
select is((select event_type from public.lead_events where lead_id = (select id from ids where name = 'l1')), 'created',
  'creating a lead writes a timeline event');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select throws_ok(format('select public.create_lead(%L, ''{"name":"Dup","phone":"090000-00001"}'')', (select id from ids where name = 'org')),
  '23505', 'A lead with this phone already exists: RR One', 'duplicate phone is blocked (last 10 digits compared)');
select throws_ok(format('select public.create_lead(%L, ''{"name":"Dup","email":"X@Y.com"}'')', (select id from ids where name = 'org'))
  || '; ' || format('select public.create_lead(%L, ''{"name":"Dup2","email":"x@y.com "}'')', (select id from ids where name = 'org')),
  '23505', null, 'duplicate email is blocked (case and spaces ignored)');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
insert into ids values ('e1own', public.create_lead((select id from ids where name = 'org'),
  '{"name":"Exec Own","phone":"9000000010","owner_id":"a0000000-0000-4000-8000-000000000004"}'));
select pg_temp.act_as_postgres();
select is((select owner_id from public.leads where id = (select id from ids where name = 'e1own')),
  'a0000000-0000-4000-8000-000000000003'::uuid, 'an executive always owns the leads they create');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select throws_ok(format('select public.create_lead(%L, ''{"name":"Mgr to E3","phone":"9000000011","owner_id":"a0000000-0000-4000-8000-000000000005"}'')',
  (select id from ids where name = 'org')), '42501', null, 'a manager cannot assign to someone outside their team');
select lives_ok(format('select public.create_lead(%L, ''{"name":"Mgr to E2","phone":"9000000012","owner_id":"a0000000-0000-4000-8000-000000000004","status":"prospect"}'')',
  (select id from ids where name = 'org')), 'a manager can assign to their own executive');
select pg_temp.act_as_postgres();
insert into ids select 'other_source', id from public.lead_sources where org_id = (select id from ids where name = 'other') limit 1;
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select throws_ok(format('select public.create_lead(%L, ''{"name":"Bad source","phone":"9000000013","source_id":"%s"}'')',
  (select id from ids where name = 'org'), (select id from ids where name = 'other_source')),
  '22023', 'Unknown lead source.', 'a lead cannot use another workspace''s source');

-- ---------------------------------------------------------------------------
-- Visibility by role
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select ok((select bool_and(owner_id = 'a0000000-0000-4000-8000-000000000003') from public.leads), 'E1 sees only their own leads');
select is((select count(*)::int from public.leads), 3, 'E1 sees exactly their 3 leads');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.leads where owner_id = 'a0000000-0000-4000-8000-000000000005'), 0,
  'manager does not see leads of executives outside their team');
select is((select count(*)::int from public.leads), 5, 'manager sees their team''s 5 leads');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.leads), 6, 'admin sees all 6 leads');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
select is((select count(*)::int from public.leads), 0, 'outsider sees no leads');
select is((select count(*)::int from public.lead_events), 0, 'outsider sees no timeline events');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000005');
select is((select count(*)::int from public.lead_events where lead_id = (select id from ids where name = 'l1')), 0,
  'E3 cannot read the timeline of E1''s lead');

-- ---------------------------------------------------------------------------
-- Editing and status
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000005');
update public.leads set notes = 'sneaky' where id = (select id from ids where name = 'l1');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select throws_ok(format('update public.leads set owner_id = %L where id = %L', 'a0000000-0000-4000-8000-000000000003',
  (select id from ids where name = 'l1')), '42501', null, 'owner cannot be changed by a plain update');
update public.leads set notes = 'Called, wants a demo', city = 'Pune' where id = (select id from ids where name = 'l1');
select pg_temp.act_as_postgres();
select is((select notes from public.leads where id = (select id from ids where name = 'l1')), 'Called, wants a demo',
  'owner can edit their lead, and others cannot (sneaky edit ignored)');
select is((select string_agg(event_type, ',' order by event_type) from public.lead_events where lead_id = (select id from ids where name = 'l1')),
  'created,notes_updated,updated', 'edits write timeline events');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select throws_ok(format('select public.set_lead_status(%L, ''not_interested'')', (select id from ids where name = 'l1')),
  '22023', 'Please choose a reason.', 'not interested needs a reason');
select lives_ok(format('select public.set_lead_status(%L, ''not_interested'', %L, ''Budget frozen'')', (select id from ids where name = 'l1'),
  (select id from public.lost_reasons where org_id = (select id from ids where name = 'org') order by position limit 1)),
  'owner marks the lead not interested with a reason');
select throws_ok(format('select public.set_lead_status(%L, ''converted'')', (select id from ids where name = 'l4')),
  '22023', null, 'converted cannot be set by hand');
select pg_temp.act_as_postgres();
select is((select data ->> 'note' from public.lead_events where lead_id = (select id from ids where name = 'l1') and event_type = 'status_changed'),
  'Budget frozen', 'status change is on the timeline with the note');

-- ---------------------------------------------------------------------------
-- Assignment
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select throws_ok(format('select public.assign_leads(array[%L]::uuid[], %L)', (select id from ids where name = 'l4'),
  'a0000000-0000-4000-8000-000000000004'), '42501', null, 'executives cannot reassign');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select is(public.assign_leads(array[(select id from ids where name = 'l4')], 'a0000000-0000-4000-8000-000000000004'), 1,
  'manager reassigns E1''s lead to E2');
select throws_ok(format('select public.assign_leads(array[%L]::uuid[], %L)', (select id from ids where name = 'l3'),
  'a0000000-0000-4000-8000-000000000004'), '42501', null, 'manager cannot reassign leads outside their team');
select pg_temp.act_as_postgres();
select is((select data ->> 'to' from public.lead_events where lead_id = (select id from ids where name = 'l4') and event_type = 'assigned'),
  'a0000000-0000-4000-8000-000000000004', 'reassignment is on the timeline');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
select throws_ok(format('select public.assign_leads(array[%L]::uuid[], %L)', (select id from ids where name = 'l2'),
  'a0000000-0000-4000-8000-000000000009'), '42501', null, 'outsiders cannot take leads from another workspace');

-- ---------------------------------------------------------------------------
-- CSV import
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
insert into ids select 'import', null;
create temp table import_result on commit drop as
select public.import_leads((select id from ids where name = 'org'), $$[
  {"name":"Imp A","phone":"8000000001","source":"website","estimated_value":"₹1,50,000"},
  {"name":"","phone":"8000000002"},
  {"name":"Imp C","phone":"9000000002"},
  {"name":"Imp D","email":"not-an-email"},
  {"name":"Imp E","email":"e@imp.com","source":"Newspaper"},
  {"name":"Imp F","email":"E@imp.com"},
  {"name":"Imp G"}
]$$::jsonb) as r;
grant select on import_result to authenticated;
select is((select (r ->> 'inserted')::int from import_result), 2, 'import inserts the 2 good rows');
select is((select jsonb_array_length(r -> 'skipped')::int from import_result), 5,
  'import skips empty name, duplicate, bad email, duplicate in file, missing contact');
select is((select r -> 'warnings' -> 0 ->> 'reason' from import_result), 'Unknown source "Newspaper" left empty',
  'unknown source is a warning, not an error');
select pg_temp.act_as_postgres();
select is((select estimated_value from public.leads where name = 'Imp A'), 150000.00::numeric(14,2), 'money like ₹1,50,000 is read correctly');
select is((select status from public.leads where name = 'Imp A'), 'prospect', 'imported rows are prospects by default');

-- ---------------------------------------------------------------------------
-- Read-only after trial
-- ---------------------------------------------------------------------------
update public.organizations set trial_ends_at = now() - interval '1 minute' where id = (select id from ids where name = 'org');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select throws_ok(format('select public.create_lead(%L, ''{"name":"Late","phone":"7000000001"}'')', (select id from ids where name = 'org')),
  '42501', 'This workspace is read-only because the trial has ended.', 'no new leads after the trial ends');

select * from finish();
rollback;
