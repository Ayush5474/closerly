-- Phase 4: create / complete / reopen activities, overdue reminders, mark notifications read.

-- ---------------------------------------------------------------------------
-- create_activity: plan a follow-up or log something already done (p_activity.completed = true).
-- Executives create activities only for themselves; admins and managers may give them to their team.
-- ---------------------------------------------------------------------------
create or replace function public.create_activity(p_org uuid, p_activity jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role  text := public.my_role(p_org);
  v_owner uuid := coalesce(nullif(p_activity ->> 'owner_id', '')::uuid, auth.uid());
  v_lead  uuid := nullif(p_activity ->> 'lead_id', '')::uuid;
  v_deal  uuid := nullif(p_activity ->> 'deal_id', '')::uuid;
  v_done  boolean := coalesce((p_activity ->> 'completed')::boolean, false);
  v_l     public.leads%rowtype;
  v_d     public.deals%rowtype;
  v_id    uuid;
begin
  if v_role is null then
    raise exception 'Workspace not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(p_org) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if v_owner <> auth.uid() and not public.can_assign_to(p_org, v_owner) then
    raise exception 'You cannot give activities to this person.' using errcode = '42501';
  end if;
  if v_lead is not null then
    select * into v_l from public.leads where id = v_lead and org_id = p_org;
    if not found or not public.can_see_owner(p_org, v_l.owner_id) then
      raise exception 'Lead not found.' using errcode = 'P0002';
    end if;
  end if;
  if v_deal is not null then
    select * into v_d from public.deals where id = v_deal and org_id = p_org;
    if not found or not public.can_see_owner(p_org, v_d.owner_id) then
      raise exception 'Deal not found.' using errcode = 'P0002';
    end if;
  end if;
  if not v_done and nullif(p_activity ->> 'due_at', '') is null then
    raise exception 'Choose when this is due.' using errcode = '22023';
  end if;

  insert into public.activities (org_id, type, lead_id, deal_id, owner_id, title, due_at, completed_at,
                                 outcome_id, notes, call_direction, call_duration_sec, created_by)
  values (
    p_org,
    coalesce(p_activity ->> 'type', 'task'),
    v_lead, v_deal, v_owner,
    coalesce(nullif(trim(p_activity ->> 'title'), ''),
             initcap(replace(coalesce(p_activity ->> 'type', 'task'), 'whatsapp', 'WhatsApp'))),
    nullif(p_activity ->> 'due_at', '')::timestamptz,
    case when v_done then now() end,
    case when v_done then nullif(p_activity ->> 'outcome_id', '')::uuid end,
    p_activity ->> 'notes',
    nullif(p_activity ->> 'call_direction', ''),
    nullif(p_activity ->> 'call_duration_sec', '')::integer,
    auth.uid()
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- complete_activity / reopen_activity
-- ---------------------------------------------------------------------------
create or replace function public.complete_activity(p_id uuid, p_outcome_id uuid default null, p_notes text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities%rowtype;
begin
  select * into v from public.activities where id = p_id for update;
  if not found or not public.is_org_member(v.org_id) or not public.can_see_owner(v.org_id, v.owner_id) then
    raise exception 'Activity not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(v.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if v.completed_at is not null then
    raise exception 'This activity is already done.' using errcode = '22023';
  end if;
  update public.activities
  set completed_at = now(),
      outcome_id = p_outcome_id,
      notes = coalesce(nullif(trim(p_notes), ''), notes)
  where id = p_id;
end;
$$;

create or replace function public.reopen_activity(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities%rowtype;
begin
  select * into v from public.activities where id = p_id for update;
  if not found or not public.is_org_member(v.org_id) or not public.can_see_owner(v.org_id, v.owner_id) then
    raise exception 'Activity not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(v.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  update public.activities
  set completed_at = null, outcome_id = null, due_at = coalesce(due_at, now())
  where id = p_id and completed_at is not null;
end;
$$;

-- ---------------------------------------------------------------------------
-- sync_overdue_notifications: one reminder per overdue activity of the current user.
-- The app calls it when it refreshes the bell (every minute while open), so reminders are
-- waiting whenever the person opens Closerly. No background job is needed.
-- ---------------------------------------------------------------------------
create or replace function public.sync_overdue_notifications(p_org uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_org_member(p_org) then
    return 0;
  end if;
  with due as (
    update public.activities a
    set overdue_notified_at = now()
    where a.org_id = p_org and a.owner_id = auth.uid()
      and a.completed_at is null and a.due_at < now() and a.overdue_notified_at is null
    returning a.*
  )
  insert into public.notifications (org_id, user_id, type, title, body, link)
  select org_id, owner_id, 'activity_overdue', 'Overdue: ' || title,
         case type when 'whatsapp' then 'WhatsApp' else initcap(type) end || ' was due ' ||
           to_char(due_at at time zone coalesce((select timezone from public.organizations where id = p_org), 'Asia/Kolkata'),
                   'DD Mon, HH12:MI AM'),
         case when lead_id is not null then '/app/lead?id=' || lead_id else '/app/activities?tab=overdue' end
  from due;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.mark_all_notifications_read(p_org uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
  where org_id = p_org and user_id = auth.uid() and read_at is null;
$$;

revoke execute on function
  public.create_activity(uuid, jsonb),
  public.complete_activity(uuid, uuid, text),
  public.reopen_activity(uuid),
  public.sync_overdue_notifications(uuid),
  public.mark_all_notifications_read(uuid)
from public, anon;
grant execute on function
  public.create_activity(uuid, jsonb),
  public.complete_activity(uuid, uuid, text),
  public.reopen_activity(uuid),
  public.sync_overdue_notifications(uuid),
  public.mark_all_notifications_read(uuid)
to authenticated;
