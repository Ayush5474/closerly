-- Phase 4 tests: activities (who can create/see/complete), timeline, notifications, overdue reminders.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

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
insert into ids values
  ('outcome', (select id from public.activity_outcomes where org_id = (select id from ids where name = 'org') order by position limit 1));

-- Shortcut: E1's user id, E2's user id
create function pg_temp.n(p_user uuid, p_type text) returns int language sql as $$
  select count(*)::int from public.notifications where user_id = p_user and type = p_type
$$;
grant execute on function pg_temp.n(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Creating activities
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
insert into ids values ('a1', public.create_activity((select id from ids where name = 'org'),
  jsonb_build_object('type', 'call', 'title', 'Call E1 lead', 'lead_id', 'b0000000-0000-4000-8000-000000000001',
                     'due_at', now() + interval '2 hours')));
select is((select owner_id from public.activities where id = (select id from ids where name = 'a1')),
  'a0000000-0000-4000-8000-000000000003'::uuid, 'executive plans a follow-up for themselves');
select is((select count(*)::int from public.lead_events where lead_id = 'b0000000-0000-4000-8000-000000000001' and event_type = 'activity_planned'), 1,
  'a planned activity shows on the lead timeline');
select is(pg_temp.n('a0000000-0000-4000-8000-000000000003', 'activity_assigned'), 0, 'no notification for your own activity');
select throws_ok(format('select public.create_activity(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('type', 'task', 'title', 'x', 'due_at', now(), 'owner_id', 'a0000000-0000-4000-8000-000000000004')),
  '42501', null, 'executives cannot give activities to others');
select throws_ok(format('select public.create_activity(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('type', 'task', 'title', 'x', 'due_at', now(), 'lead_id', 'b0000000-0000-4000-8000-000000000002')),
  'P0002', null, 'executives cannot add activities to someone else''s lead');
select throws_ok(format('select public.create_activity(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('type', 'task', 'title', 'No date')), '22023', null, 'a planned activity needs a due time');

insert into ids values ('call', public.create_activity((select id from ids where name = 'org'),
  jsonb_build_object('type', 'call', 'lead_id', 'b0000000-0000-4000-8000-000000000001', 'completed', true,
                     'outcome_id', (select id from ids where name = 'outcome'), 'call_direction', 'incoming',
                     'call_duration_sec', 125, 'notes', 'Asked for price list')));
select ok((select completed_at is not null and outcome_id is not null and call_direction = 'incoming' and call_duration_sec = 125
           from public.activities where id = (select id from ids where name = 'call')), 'executive logs a finished call with outcome, direction and duration');
select is((select title from public.activities where id = (select id from ids where name = 'call')), 'Call', 'title defaults to the type');
select is((select count(*)::int from public.lead_events where lead_id = 'b0000000-0000-4000-8000-000000000001' and event_type = 'activity_logged'), 1,
  'a logged call shows on the lead timeline');
insert into ids values ('mail', public.create_activity((select id from ids where name = 'org'),
  jsonb_build_object('type', 'email', 'title', 'Mail', 'due_at', now() + interval '1 day', 'call_direction', 'outgoing', 'call_duration_sec', 10)));
select ok((select call_direction is null and call_duration_sec is null from public.activities where id = (select id from ids where name = 'mail')),
  'call details are dropped for non-call activities');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
insert into ids values ('a2', public.create_activity((select id from ids where name = 'org'),
  jsonb_build_object('type', 'meeting', 'title', 'Meet E2 lead', 'lead_id', 'b0000000-0000-4000-8000-000000000002',
                     'owner_id', 'a0000000-0000-4000-8000-000000000004', 'due_at', now() + interval '1 day')));
select is((select owner_id from public.activities where id = (select id from ids where name = 'a2')),
  'a0000000-0000-4000-8000-000000000004'::uuid, 'manager gives an activity to a team member');
select pg_temp.act_as_postgres();
select is(pg_temp.n('a0000000-0000-4000-8000-000000000004', 'activity_assigned'), 1, 'the team member gets a notification');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select throws_ok(format('select public.create_activity(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('type', 'task', 'title', 'x', 'due_at', now(), 'owner_id', 'a0000000-0000-4000-8000-000000000005')),
  '42501', null, 'managers cannot give activities outside their team');

-- ---------------------------------------------------------------------------
-- Visibility
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.activities), 4, 'manager sees the team''s activities');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000004');
select is((select count(*)::int from public.activities), 1, 'executive sees only their own activities');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000005');
select is((select count(*)::int from public.activities), 0, 'an executive outside the team sees none');
select throws_ok(format('select public.complete_activity(%L)', (select id from ids where name = 'a1')), 'P0002', null,
  'others cannot complete your activity');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000009');
select is((select count(*)::int from public.activities), 0, 'outsiders see no activities');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.activities), 4, 'admin sees all activities');

-- ---------------------------------------------------------------------------
-- Complete, reopen, edit
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select lives_ok(format('select public.complete_activity(%L, %L, ''Spoke to owner'')', (select id from ids where name = 'a1'),
  (select id from ids where name = 'outcome')), 'executive marks their activity done with an outcome');
select ok((select completed_at is not null and notes = 'Spoke to owner' from public.activities where id = (select id from ids where name = 'a1')),
  'done activity records time and notes');
select throws_ok(format('select public.complete_activity(%L)', (select id from ids where name = 'a1')), '22023', null,
  'an activity cannot be completed twice');
select lives_ok(format('select public.reopen_activity(%L)', (select id from ids where name = 'a1')), 'a done activity can be reopened');
select is((select count(*)::int from public.lead_events where lead_id = 'b0000000-0000-4000-8000-000000000001'
           and event_type in ('activity_completed', 'activity_reopened')), 2, 'done and reopened show on the timeline');
select throws_ok(format('update public.activities set owner_id = %L where id = %L', 'a0000000-0000-4000-8000-000000000004', (select id from ids where name = 'a1')),
  '42501', null, 'owner cannot be changed directly');
update public.activities set title = 'Call back E1 lead' where id = (select id from ids where name = 'a1');
select is((select title from public.activities where id = (select id from ids where name = 'a1')), 'Call back E1 lead', 'executive edits their activity');

-- ---------------------------------------------------------------------------
-- Overdue reminders
-- ---------------------------------------------------------------------------
select pg_temp.act_as_postgres();
update public.activities set due_at = now() - interval '1 hour' where id = (select id from ids where name = 'a1');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select is(public.sync_overdue_notifications((select id from ids where name = 'org')), 1, 'an overdue activity creates one reminder');
select is(public.sync_overdue_notifications((select id from ids where name = 'org')), 0, 'the reminder is not repeated');
update public.activities set due_at = now() - interval '5 minutes' where id = (select id from ids where name = 'a1');
select is(public.sync_overdue_notifications((select id from ids where name = 'org')), 1, 'a new due time gives a new reminder');

-- ---------------------------------------------------------------------------
-- Notifications: private, mark read; lead assignment notifies, imports don't
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.notifications), 2, 'executive sees their own notifications');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000004');
select is((select count(*)::int from public.notifications where user_id = 'a0000000-0000-4000-8000-000000000003'), 0,
  'nobody sees someone else''s notifications');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select throws_ok($$update public.notifications set title = 'x'$$, '42501', null, 'notification text cannot be changed');
select lives_ok(format('select public.mark_all_notifications_read(%L)', (select id from ids where name = 'org')), 'mark all as read');
select is((select count(*)::int from public.notifications where read_at is null), 0, 'all notifications are read');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
insert into ids values ('given', public.create_lead((select id from ids where name = 'org'),
  jsonb_build_object('name', 'Given lead', 'phone', '9111111111', 'owner_id', 'a0000000-0000-4000-8000-000000000004')));
do $$ begin perform public.import_leads((select id from ids where name = 'org'),
  '[{"name":"Imp One","phone":"9222222221"},{"name":"Imp Two","phone":"9222222222"}]'::jsonb, 'new', 'a0000000-0000-4000-8000-000000000004'); end $$;
select pg_temp.act_as_postgres();
select is(pg_temp.n('a0000000-0000-4000-8000-000000000004', 'lead_assigned'), 1, 'a lead given by someone else notifies the owner; CSV imports do not');

-- ---------------------------------------------------------------------------
-- Read-only after the trial
-- ---------------------------------------------------------------------------
update public.organizations set trial_ends_at = now() - interval '1 day' where id = (select id from ids where name = 'org');
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select throws_ok(format('select public.create_activity(%L, %L)', (select id from ids where name = 'org'),
  jsonb_build_object('type', 'task', 'title', 'x', 'due_at', now())), '42501', null, 'no new activities after the trial ends');

select * from finish();
rollback;
