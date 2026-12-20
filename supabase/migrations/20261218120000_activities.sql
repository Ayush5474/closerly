-- Phase 4: activities (calls, WhatsApp, email, meetings, demos, tasks) and in-app notifications.

create table public.activities (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references public.organizations (id) on delete cascade,
  type                text not null check (type in ('call', 'whatsapp', 'email', 'meeting', 'demo', 'task')),
  lead_id             uuid references public.leads (id) on delete cascade,
  deal_id             uuid references public.deals (id) on delete set null,
  owner_id            uuid references public.profiles (id) on delete set null,
  title               text not null check (char_length(trim(title)) between 1 and 160),
  due_at              timestamptz,
  completed_at        timestamptz,
  outcome_id          uuid references public.activity_outcomes (id),
  notes               text check (notes is null or char_length(notes) <= 2000),
  call_direction      text check (call_direction in ('incoming', 'outgoing')),
  call_duration_sec   integer check (call_duration_sec is null or call_duration_sec between 0 and 86400),
  created_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- When the "overdue" notification was sent (internal; not shown in the app).
  overdue_notified_at timestamptz,
  check (type = 'call' or (call_direction is null and call_duration_sec is null)),
  check (completed_at is not null or due_at is not null)
);

create index activities_org_owner_due_idx on public.activities (org_id, owner_id, due_at) where completed_at is null;
create index activities_org_completed_idx on public.activities (org_id, completed_at desc) where completed_at is not null;
create index activities_lead_idx on public.activities (lead_id, created_at desc);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, org_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id, org_id) where read_at is null;

alter table public.activities    enable row level security;
alter table public.notifications enable row level security;

revoke all on public.activities, public.notifications from anon;
revoke insert, update, delete on public.activities, public.notifications from authenticated;
grant select on public.activities, public.notifications to authenticated;
-- Owner, completion and links change only through RPC functions.
grant update (type, title, due_at, notes, call_direction, call_duration_sec) on public.activities to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "members see activities they are allowed to"
  on public.activities for select to authenticated
  using (public.is_org_member(org_id) and public.can_see_owner(org_id, owner_id));

create policy "members edit activities they can see in a writable workspace"
  on public.activities for update to authenticated
  using (public.can_write(org_id) and public.can_see_owner(org_id, owner_id))
  with check (public.can_write(org_id) and public.can_see_owner(org_id, owner_id));

create policy "people see their own notifications"
  on public.notifications for select to authenticated
  using (user_id = auth.uid() and public.is_org_member(org_id));

create policy "people mark their own notifications read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Integrity: lead, deal, outcome and owner must belong to the same workspace.
-- ---------------------------------------------------------------------------
create or replace function public.validate_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal_lead uuid;
begin
  new.title := trim(new.title);
  new.notes := nullif(trim(new.notes), '');
  if new.type <> 'call' then
    new.call_direction := null;
    new.call_duration_sec := null;
  end if;
  if new.deal_id is not null then
    select lead_id into v_deal_lead from public.deals where id = new.deal_id and org_id = new.org_id;
    if v_deal_lead is null then
      raise exception 'Unknown deal.' using errcode = '22023';
    end if;
    new.lead_id := coalesce(new.lead_id, v_deal_lead);
    if new.lead_id <> v_deal_lead then
      raise exception 'The deal belongs to another lead.' using errcode = '22023';
    end if;
  end if;
  if new.lead_id is not null and not exists (select 1 from public.leads where id = new.lead_id and org_id = new.org_id) then
    raise exception 'Unknown lead.' using errcode = '22023';
  end if;
  if new.owner_id is not null and not exists (
    select 1 from public.memberships where org_id = new.org_id and user_id = new.owner_id
  ) then
    raise exception 'The owner is not a member of this workspace.' using errcode = '22023';
  end if;
  if new.outcome_id is not null and not exists (
    select 1 from public.activity_outcomes where id = new.outcome_id and org_id = new.org_id
  ) then
    raise exception 'Unknown outcome.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    if new.org_id <> old.org_id then
      raise exception 'An activity cannot move to another workspace.' using errcode = '42501';
    end if;
    -- A new due time means a new overdue reminder.
    if new.due_at is distinct from old.due_at then
      new.overdue_notified_at := null;
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger activities_validate
  before insert or update on public.activities
  for each row execute function public.validate_activity();

-- ---------------------------------------------------------------------------
-- Timeline: activities on a lead show on its timeline.
-- ---------------------------------------------------------------------------
create or replace function public.log_activity_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.lead_id is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(),
            case when new.completed_at is not null then 'activity_logged' else 'activity_planned' end,
            jsonb_build_object('activity_id', new.id, 'type', new.type, 'title', new.title,
                               'due_at', new.due_at, 'owner_id', new.owner_id, 'outcome_id', new.outcome_id,
                               'call_direction', new.call_direction, 'call_duration_sec', new.call_duration_sec,
                               'notes', new.notes));
  elsif new.completed_at is not null and old.completed_at is null then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'activity_completed',
            jsonb_build_object('activity_id', new.id, 'type', new.type, 'title', new.title,
                               'outcome_id', new.outcome_id, 'notes', new.notes));
  elsif new.completed_at is null and old.completed_at is not null then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'activity_reopened',
            jsonb_build_object('activity_id', new.id, 'type', new.type, 'title', new.title));
  end if;
  return new;
end;
$$;

create trigger activities_log_event
  after insert or update on public.activities
  for each row execute function public.log_activity_event();

-- ---------------------------------------------------------------------------
-- Notifications when something is given to you by someone else.
-- (Nothing is sent for the demo data or for CSV imports, which would flood the bell.)
-- ---------------------------------------------------------------------------
create or replace function public.notify(p_org uuid, p_user uuid, p_type text, p_title text, p_body text, p_link text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (org_id, user_id, type, title, body, link)
  select p_org, p_user, p_type, p_title, p_body, p_link
  where p_user is not null and auth.uid() is not null and p_user <> auth.uid();
$$;

create or replace function public.notify_lead_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('closerly.lead_via', true), '') = 'import' then
    return new;
  end if;
  if tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id then
    perform public.notify(new.org_id, new.owner_id, 'lead_assigned',
      case when new.status = 'prospect' then 'New prospect for you' else 'New lead for you' end,
      new.name || coalesce(' · ' || new.company, ''), '/app/lead?id=' || new.id);
  end if;
  return new;
end;
$$;

create or replace function public.notify_deal_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id then
    perform public.notify(new.org_id, new.owner_id, 'deal_assigned', 'Deal assigned to you',
      new.title, '/app/pipeline?deal=' || new.id);
  end if;
  return new;
end;
$$;

create or replace function public.notify_activity_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.completed_at is null then
    perform public.notify(new.org_id, new.owner_id, 'activity_assigned', 'New ' ||
      case new.type when 'whatsapp' then 'WhatsApp' else new.type end || ' for you',
      new.title, case when new.lead_id is not null then '/app/lead?id=' || new.lead_id else '/app/activities' end);
  end if;
  return new;
end;
$$;

create trigger leads_notify_owner
  after insert or update of owner_id on public.leads
  for each row execute function public.notify_lead_owner();
create trigger deals_notify_owner
  after insert or update of owner_id on public.deals
  for each row execute function public.notify_deal_owner();
create trigger activities_notify_owner
  after insert on public.activities
  for each row execute function public.notify_activity_owner();

revoke execute on function
  public.validate_activity(), public.log_activity_event(),
  public.notify(uuid, uuid, text, text, text, text),
  public.notify_lead_owner(), public.notify_deal_owner(), public.notify_activity_owner()
from public, anon, authenticated;
