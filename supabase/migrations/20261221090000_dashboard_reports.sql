-- Phase 6: dashboard and reports.
--
-- Every function here runs as the caller (security invoker), so the existing row level security
-- decides what each person counts: admin = whole workspace, manager = own + team + unassigned,
-- executive = own data only. Nothing here can show more than the person could already open.
-- Periods are passed in by the app (start inclusive, end exclusive). "Today" and "this month"
-- are worked out in the workspace's timezone.

-- Small helper: start of today and of this month in the workspace's timezone.
create or replace function public.org_day_bounds(p_org uuid)
returns table (today_start timestamptz, today_end timestamptz, month_start timestamptz, month_end timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (date_trunc('day', now() at time zone o.timezone)) at time zone o.timezone,
    (date_trunc('day', now() at time zone o.timezone) + interval '1 day') at time zone o.timezone,
    (date_trunc('month', now() at time zone o.timezone)) at time zone o.timezone,
    (date_trunc('month', now() at time zone o.timezone) + interval '1 month') at time zone o.timezone
  from public.organizations o
  where o.id = p_org;
$$;

create or replace function public.assert_report_access(p_org uuid, p_from timestamptz, p_to timestamptz)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not public.is_org_member(p_org) then
    raise exception 'You are not a member of this workspace.' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to <= p_from then
    raise exception 'Pick a valid date range.' using errcode = '22023';
  end if;
  if p_to - p_from > interval '400 days' then
    raise exception 'Pick a date range of one year or less.' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Dashboard: one call returns the cards, target progress, stage breakdown and team activity.
-- ---------------------------------------------------------------------------
create or replace function public.dashboard_summary(p_org uuid, p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  b record;
  v_cards jsonb;
  v_stages jsonb;
  v_team jsonb;
begin
  perform public.assert_report_access(p_org, p_from, p_to);
  select * into b from public.org_day_bounds(p_org);

  select jsonb_build_object(
    'total_leads',  (select count(*) from public.leads l where l.org_id = p_org and l.status <> 'prospect'),
    'new_today',    (select count(*) from public.leads l where l.org_id = p_org and l.status <> 'prospect'
                       and l.created_at >= b.today_start and l.created_at < b.today_end),
    'new_in_period',(select count(*) from public.leads l where l.org_id = p_org and l.status <> 'prospect'
                       and l.created_at >= p_from and l.created_at < p_to),
    'active_deals', (select count(*) from public.deals d where d.org_id = p_org and d.won_at is null and d.lost_at is null),
    'active_value', (select coalesce(sum(d.value), 0) from public.deals d
                       where d.org_id = p_org and d.won_at is null and d.lost_at is null),
    'won_count',    (select count(*) from public.deals d where d.org_id = p_org and d.won_at >= p_from and d.won_at < p_to),
    'won_value',    (select coalesce(sum(d.value), 0) from public.deals d
                       where d.org_id = p_org and d.won_at >= p_from and d.won_at < p_to),
    'overdue_activities', (select count(*) from public.activities a
                       where a.org_id = p_org and a.completed_at is null and a.due_at < now())
  ) into v_cards;

  -- Open stages: deals sitting there now. Won / Lost stages: deals won / lost in the period.
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', s.id, 'name', s.name, 'is_won', s.is_won, 'is_lost', s.is_lost,
           'count', coalesce(x.n, 0), 'value', coalesce(x.v, 0)) order by s.position, s.name), '[]')
  into v_stages
  from public.pipeline_stages s
  left join lateral (
    select count(*) as n, sum(d.value) as v
    from public.deals d
    where d.org_id = p_org and d.stage_id = s.id
      and case
            when s.is_won then d.won_at >= p_from and d.won_at < p_to
            when s.is_lost then d.lost_at >= p_from and d.lost_at < p_to
            else d.won_at is null and d.lost_at is null
          end
  ) x on true
  where s.org_id = p_org and (s.is_active or coalesce(x.n, 0) > 0);

  -- Team: every active person whose work the caller can see.
  select coalesce(jsonb_agg(t order by t->>'full_name'), '[]') into v_team
  from (
    select jsonb_build_object(
      'user_id', m.user_id,
      'full_name', coalesce(nullif(p.full_name, ''), 'Unnamed'),
      'role', m.role,
      'monthly_target', m.monthly_target,
      -- A manager's target is for their team, so it counts their own wins plus their reports' wins.
      'won_this_month', (select coalesce(sum(d.value), 0) from public.deals d where d.org_id = p_org
                           and d.won_at >= b.month_start and d.won_at < b.month_end
                           and (d.owner_id = m.user_id or (m.role = 'manager' and d.owner_id in (
                             select r.user_id from public.memberships r
                             where r.org_id = p_org and r.manager_id = m.user_id)))),
      'activities_done', (select count(*) from public.activities a where a.org_id = p_org
                           and a.owner_id = m.user_id and a.completed_at >= p_from and a.completed_at < p_to),
      'visits_done', (select count(*) from public.field_visits v where v.org_id = p_org
                           and v.owner_id = m.user_id and v.check_in_at >= p_from and v.check_in_at < p_to),
      'deals_won', (select count(*) from public.deals d where d.org_id = p_org
                           and d.owner_id = m.user_id and d.won_at >= p_from and d.won_at < p_to),
      'won_value', (select coalesce(sum(d.value), 0) from public.deals d where d.org_id = p_org
                           and d.owner_id = m.user_id and d.won_at >= p_from and d.won_at < p_to),
      'overdue', (select count(*) from public.activities a where a.org_id = p_org
                           and a.owner_id = m.user_id and a.completed_at is null and a.due_at < now())
    ) as t
    from public.memberships m
    join public.profiles p on p.id = m.user_id
    where m.org_id = p_org and m.is_active and public.can_see_owner(p_org, m.user_id)
  ) team;

  return jsonb_build_object(
    'cards', v_cards,
    'stages', v_stages,
    'team', v_team,
    'month_start', b.month_start,
    'month_end', b.month_end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Report 1: leads by source and status (leads created in the period), with conversion %.
-- ---------------------------------------------------------------------------
create or replace function public.report_leads_by_source(
  p_org uuid, p_from timestamptz, p_to timestamptz, p_owner uuid default null)
returns table (
  source_id uuid, source_name text, total bigint, prospects bigint, new_leads bigint, contacted bigint,
  qualified bigint, not_interested bigint, converted bigint, conversion_pct numeric)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  perform public.assert_report_access(p_org, p_from, p_to);
  return query
  select l.source_id,
         coalesce(s.name, 'No source'),
         count(*),
         count(*) filter (where l.status = 'prospect'),
         count(*) filter (where l.status = 'new'),
         count(*) filter (where l.status = 'contacted'),
         count(*) filter (where l.status = 'qualified'),
         count(*) filter (where l.status = 'not_interested'),
         count(*) filter (where l.status = 'converted'),
         round(100.0 * count(*) filter (where l.status = 'converted') / count(*), 1)
  from public.leads l
  left join public.lead_sources s on s.id = l.source_id
  where l.org_id = p_org and l.created_at >= p_from and l.created_at < p_to
    and (p_owner is null or l.owner_id = p_owner)
  group by l.source_id, s.name
  order by count(*) desc, coalesce(s.name, 'No source');
end;
$$;

-- ---------------------------------------------------------------------------
-- Report 2a: won and lost deals per person (closed in the period).
-- ---------------------------------------------------------------------------
create or replace function public.report_deals_by_owner(
  p_org uuid, p_from timestamptz, p_to timestamptz, p_owner uuid default null)
returns table (
  owner_id uuid, owner_name text, won_count bigint, won_value numeric, lost_count bigint,
  lost_value numeric, win_rate_pct numeric)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  perform public.assert_report_access(p_org, p_from, p_to);
  return query
  with closed as (
    select d.owner_id, d.value,
           (d.won_at >= p_from and d.won_at < p_to) as is_won,
           (d.lost_at >= p_from and d.lost_at < p_to) as is_lost
    from public.deals d
    where d.org_id = p_org
      and ((d.won_at >= p_from and d.won_at < p_to) or (d.lost_at >= p_from and d.lost_at < p_to))
      and (p_owner is null or d.owner_id = p_owner)
  )
  select c.owner_id,
         coalesce(nullif(p.full_name, ''), case when c.owner_id is null then 'Unassigned' else 'Unnamed' end),
         count(*) filter (where c.is_won),
         coalesce(sum(c.value) filter (where c.is_won), 0),
         count(*) filter (where c.is_lost),
         coalesce(sum(c.value) filter (where c.is_lost), 0),
         round(100.0 * count(*) filter (where c.is_won) / count(*), 1)
  from closed c
  left join public.profiles p on p.id = c.owner_id
  group by c.owner_id, p.full_name
  order by coalesce(sum(c.value) filter (where c.is_won), 0) desc, 2;
end;
$$;

-- Report 2b: why deals were lost (lost in the period).
create or replace function public.report_lost_reasons(
  p_org uuid, p_from timestamptz, p_to timestamptz, p_owner uuid default null)
returns table (reason_id uuid, reason_name text, lost_count bigint, lost_value numeric)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  perform public.assert_report_access(p_org, p_from, p_to);
  return query
  select d.lost_reason_id, coalesce(r.name, 'No reason'), count(*), coalesce(sum(d.value), 0)
  from public.deals d
  left join public.lost_reasons r on r.id = d.lost_reason_id
  where d.org_id = p_org and d.lost_at >= p_from and d.lost_at < p_to
    and (p_owner is null or d.owner_id = p_owner)
  group by d.lost_reason_id, r.name
  order by count(*) desc, 2;
end;
$$;

-- ---------------------------------------------------------------------------
-- Report 3: activities per person. Done = completed in the period (by type);
-- pending = due in the period and not done; overdue = not done and due before now.
-- ---------------------------------------------------------------------------
create or replace function public.report_activities_by_owner(
  p_org uuid, p_from timestamptz, p_to timestamptz, p_owner uuid default null)
returns table (
  owner_id uuid, owner_name text, calls bigint, whatsapp bigint, emails bigint, meetings bigint,
  demos bigint, tasks bigint, completed bigint, pending bigint, overdue bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  perform public.assert_report_access(p_org, p_from, p_to);
  return query
  with a as (
    select x.owner_id, x.type,
           (x.completed_at >= p_from and x.completed_at < p_to) as done,
           (x.completed_at is null and x.due_at >= p_from and x.due_at < p_to) as is_pending,
           (x.completed_at is null and x.due_at < now()) as is_overdue
    from public.activities x
    where x.org_id = p_org and (p_owner is null or x.owner_id = p_owner)
  )
  select a.owner_id,
         coalesce(nullif(p.full_name, ''), case when a.owner_id is null then 'Unassigned' else 'Unnamed' end),
         count(*) filter (where a.done and a.type = 'call'),
         count(*) filter (where a.done and a.type = 'whatsapp'),
         count(*) filter (where a.done and a.type = 'email'),
         count(*) filter (where a.done and a.type = 'meeting'),
         count(*) filter (where a.done and a.type = 'demo'),
         count(*) filter (where a.done and a.type = 'task'),
         count(*) filter (where a.done),
         count(*) filter (where a.is_pending),
         count(*) filter (where a.is_overdue)
  from a
  left join public.profiles p on p.id = a.owner_id
  where a.done or a.is_pending or a.is_overdue
  group by a.owner_id, p.full_name
  order by count(*) filter (where a.done) desc, 2;
end;
$$;

-- ---------------------------------------------------------------------------
-- Report 4: field visits per person (visits planned in the period).
-- Done = checked in; missed = planned before today and never checked in.
-- ---------------------------------------------------------------------------
create or replace function public.report_visits_by_owner(
  p_org uuid, p_from timestamptz, p_to timestamptz, p_owner uuid default null)
returns table (
  owner_id uuid, owner_name text, planned bigint, done bigint, missed bigint,
  upcoming bigint, expenses numeric)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  b record;
begin
  perform public.assert_report_access(p_org, p_from, p_to);
  select * into b from public.org_day_bounds(p_org);
  return query
  select v.owner_id,
         coalesce(nullif(p.full_name, ''), case when v.owner_id is null then 'Unassigned' else 'Unnamed' end),
         count(*),
         count(*) filter (where v.check_in_at is not null),
         count(*) filter (where v.check_in_at is null and v.planned_at < b.today_start),
         count(*) filter (where v.check_in_at is null and v.planned_at >= b.today_start),
         coalesce(sum(v.expense_amount), 0)
  from public.field_visits v
  left join public.profiles p on p.id = v.owner_id
  where v.org_id = p_org and v.planned_at >= p_from and v.planned_at < p_to
    and (p_owner is null or v.owner_id = p_owner)
  group by v.owner_id, p.full_name
  order by count(*) desc, 2;
end;
$$;

revoke execute on function
  public.org_day_bounds(uuid),
  public.assert_report_access(uuid, timestamptz, timestamptz),
  public.dashboard_summary(uuid, timestamptz, timestamptz),
  public.report_leads_by_source(uuid, timestamptz, timestamptz, uuid),
  public.report_deals_by_owner(uuid, timestamptz, timestamptz, uuid),
  public.report_lost_reasons(uuid, timestamptz, timestamptz, uuid),
  public.report_activities_by_owner(uuid, timestamptz, timestamptz, uuid),
  public.report_visits_by_owner(uuid, timestamptz, timestamptz, uuid)
from public, anon;

grant execute on function
  public.org_day_bounds(uuid),
  public.assert_report_access(uuid, timestamptz, timestamptz),
  public.dashboard_summary(uuid, timestamptz, timestamptz),
  public.report_leads_by_source(uuid, timestamptz, timestamptz, uuid),
  public.report_deals_by_owner(uuid, timestamptz, timestamptz, uuid),
  public.report_lost_reasons(uuid, timestamptz, timestamptz, uuid),
  public.report_activities_by_owner(uuid, timestamptz, timestamptz, uuid),
  public.report_visits_by_owner(uuid, timestamptz, timestamptz, uuid)
to authenticated;
