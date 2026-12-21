-- Phase 5: field visits (plan, check in with GPS, check out with outcome, MOM, expense, photo).

create table public.field_visits (
  id                       uuid primary key default gen_random_uuid(),
  org_id                   uuid not null references public.organizations (id) on delete cascade,
  lead_id                  uuid not null references public.leads (id) on delete cascade,
  deal_id                  uuid references public.deals (id) on delete set null,
  owner_id                 uuid references public.profiles (id) on delete set null,
  planned_at               timestamptz not null,
  purpose                  text check (purpose is null or char_length(purpose) <= 500),
  check_in_at              timestamptz,
  check_in_lat             double precision check (check_in_lat between -90 and 90),
  check_in_lng             double precision check (check_in_lng between -180 and 180),
  check_in_accuracy_m      double precision check (check_in_accuracy_m >= 0),
  -- 'ok' when GPS worked, otherwise why not: 'denied', 'unavailable', 'timeout', 'unsupported'.
  check_in_location_status text check (check_in_location_status in ('ok', 'denied', 'unavailable', 'timeout', 'unsupported')),
  check_out_at             timestamptz,
  outcome                  text check (outcome is null or char_length(outcome) <= 500),
  mom                      text check (mom is null or char_length(mom) <= 5000),
  next_step                text check (next_step is null or char_length(next_step) <= 500),
  expense_amount           numeric(12, 2) check (expense_amount is null or expense_amount >= 0),
  expense_note             text check (expense_note is null or char_length(expense_note) <= 500),
  -- Path of the photo in the private "visit-photos" storage bucket: <org_id>/<visit_id>/<file>.
  photo_url                text,
  created_by               uuid references public.profiles (id) on delete set null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  check (check_out_at is null or check_in_at is not null),
  check (check_in_at is null or check_in_location_status is not null),
  check ((check_in_location_status = 'ok') = (check_in_lat is not null and check_in_lng is not null))
);

create index field_visits_org_owner_planned_idx on public.field_visits (org_id, owner_id, planned_at);
create index field_visits_lead_idx on public.field_visits (lead_id, planned_at desc);

alter table public.field_visits enable row level security;

revoke all on public.field_visits from anon;
revoke insert, update, delete on public.field_visits from authenticated;
grant select on public.field_visits to authenticated;
-- Check-in time and GPS are never editable; they are set only by check_in_visit().
grant update (planned_at, purpose, outcome, mom, next_step, expense_amount, expense_note, photo_url)
  on public.field_visits to authenticated;

create policy "members see visits they are allowed to"
  on public.field_visits for select to authenticated
  using (public.is_org_member(org_id) and public.can_see_owner(org_id, owner_id));

create policy "members edit visits they can see in a writable workspace"
  on public.field_visits for update to authenticated
  using (public.can_write(org_id) and public.can_see_owner(org_id, owner_id))
  with check (public.can_write(org_id) and public.can_see_owner(org_id, owner_id));

-- ---------------------------------------------------------------------------
-- Integrity
-- ---------------------------------------------------------------------------
create or replace function public.validate_field_visit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal_lead uuid;
begin
  new.purpose := nullif(trim(new.purpose), '');
  new.outcome := nullif(trim(new.outcome), '');
  new.mom := nullif(trim(new.mom), '');
  new.next_step := nullif(trim(new.next_step), '');
  new.expense_note := nullif(trim(new.expense_note), '');
  new.photo_url := nullif(trim(new.photo_url), '');

  if not exists (select 1 from public.leads where id = new.lead_id and org_id = new.org_id) then
    raise exception 'Unknown lead.' using errcode = '22023';
  end if;
  if new.deal_id is not null then
    select lead_id into v_deal_lead from public.deals where id = new.deal_id and org_id = new.org_id;
    if v_deal_lead is distinct from new.lead_id then
      raise exception 'The deal belongs to another lead.' using errcode = '22023';
    end if;
  end if;
  if new.owner_id is not null and not exists (
    select 1 from public.memberships where org_id = new.org_id and user_id = new.owner_id
  ) then
    raise exception 'The owner is not a member of this workspace.' using errcode = '22023';
  end if;
  if new.photo_url is not null and new.photo_url not like new.org_id || '/' || new.id || '/%' then
    raise exception 'The photo does not belong to this visit.' using errcode = '22023';
  end if;

  if tg_op = 'UPDATE' then
    if new.org_id <> old.org_id or new.lead_id <> old.lead_id then
      raise exception 'A visit cannot move to another workspace or lead.' using errcode = '42501';
    end if;
    if old.check_in_at is not null and (new.planned_at is distinct from old.planned_at or new.purpose is distinct from old.purpose) then
      raise exception 'The visit has started, so its plan can no longer change.' using errcode = '22023';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger field_visits_validate
  before insert or update on public.field_visits
  for each row execute function public.validate_field_visit();

-- ---------------------------------------------------------------------------
-- Timeline and notifications
-- ---------------------------------------------------------------------------
create or replace function public.log_field_visit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'visit_planned',
            jsonb_build_object('visit_id', new.id, 'planned_at', new.planned_at, 'purpose', new.purpose,
                               'owner_id', new.owner_id));
    perform public.notify(new.org_id, new.owner_id, 'visit_assigned', 'New visit for you',
      coalesce(new.purpose, 'Field visit'), '/app/visits?tab=upcoming');
    return new;
  end if;
  if new.planned_at is distinct from old.planned_at then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'visit_rescheduled',
            jsonb_build_object('visit_id', new.id, 'from', old.planned_at, 'to', new.planned_at));
  end if;
  if new.check_in_at is not null and old.check_in_at is null then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'visit_checked_in',
            jsonb_build_object('visit_id', new.id, 'location', new.check_in_location_status,
                               'accuracy_m', round(new.check_in_accuracy_m::numeric)));
  end if;
  if new.check_out_at is not null and old.check_out_at is null then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'visit_checked_out',
            jsonb_build_object('visit_id', new.id, 'outcome', new.outcome, 'next_step', new.next_step,
                               'expense_amount', new.expense_amount,
                               'minutes', round(extract(epoch from new.check_out_at - new.check_in_at) / 60)));
  end if;
  return new;
end;
$$;

create trigger field_visits_log_event
  after insert or update on public.field_visits
  for each row execute function public.log_field_visit_event();

revoke execute on function public.validate_field_visit(), public.log_field_visit_event()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
create or replace function public.plan_visit(p_org uuid, p_visit jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := coalesce(nullif(p_visit ->> 'owner_id', '')::uuid, auth.uid());
  v_lead  uuid := nullif(p_visit ->> 'lead_id', '')::uuid;
  v_deal  uuid := nullif(p_visit ->> 'deal_id', '')::uuid;
  v_l     public.leads%rowtype;
  v_d     public.deals%rowtype;
  v_id    uuid;
begin
  if public.my_role(p_org) is null then
    raise exception 'Workspace not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(p_org) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if v_owner <> auth.uid() and not public.can_assign_to(p_org, v_owner) then
    raise exception 'You cannot plan visits for this person.' using errcode = '42501';
  end if;
  select * into v_l from public.leads where id = v_lead and org_id = p_org;
  if not found or not public.can_see_owner(p_org, v_l.owner_id) then
    raise exception 'Choose a lead for the visit.' using errcode = 'P0002';
  end if;
  if v_deal is not null then
    select * into v_d from public.deals where id = v_deal and org_id = p_org;
    if not found or not public.can_see_owner(p_org, v_d.owner_id) then
      raise exception 'Deal not found.' using errcode = 'P0002';
    end if;
  end if;
  if nullif(p_visit ->> 'planned_at', '') is null then
    raise exception 'Choose when the visit is.' using errcode = '22023';
  end if;

  insert into public.field_visits (org_id, lead_id, deal_id, owner_id, planned_at, purpose, created_by)
  values (p_org, v_lead, v_deal, v_owner, (p_visit ->> 'planned_at')::timestamptz, p_visit ->> 'purpose', auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- Only the person doing the visit checks in. The time comes from the server, not the phone.
create or replace function public.check_in_visit(
  p_id uuid,
  p_lat double precision default null,
  p_lng double precision default null,
  p_accuracy_m double precision default null,
  p_location_status text default 'unavailable'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.field_visits%rowtype;
  v_ok boolean := p_location_status = 'ok' and p_lat is not null and p_lng is not null;
begin
  select * into v from public.field_visits where id = p_id for update;
  if not found or not public.is_org_member(v.org_id) or not public.can_see_owner(v.org_id, v.owner_id) then
    raise exception 'Visit not found.' using errcode = 'P0002';
  end if;
  if v.owner_id is distinct from auth.uid() then
    raise exception 'Only the person doing the visit can check in.' using errcode = '42501';
  end if;
  if not public.org_is_writable(v.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if v.check_in_at is not null then
    raise exception 'You have already checked in to this visit.' using errcode = '22023';
  end if;
  if p_location_status not in ('ok', 'denied', 'unavailable', 'timeout', 'unsupported') then
    raise exception 'Unknown location status.' using errcode = '22023';
  end if;

  update public.field_visits
  set check_in_at = now(),
      check_in_lat = case when v_ok then p_lat end,
      check_in_lng = case when v_ok then p_lng end,
      check_in_accuracy_m = case when v_ok then p_accuracy_m end,
      check_in_location_status = case when v_ok then 'ok'
                                      when p_location_status = 'ok' then 'unavailable'
                                      else p_location_status end
  where id = p_id;
end;
$$;

create or replace function public.check_out_visit(p_id uuid, p_details jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.field_visits%rowtype;
begin
  select * into v from public.field_visits where id = p_id for update;
  if not found or not public.is_org_member(v.org_id) or not public.can_see_owner(v.org_id, v.owner_id) then
    raise exception 'Visit not found.' using errcode = 'P0002';
  end if;
  if v.owner_id is distinct from auth.uid() then
    raise exception 'Only the person doing the visit can check out.' using errcode = '42501';
  end if;
  if not public.org_is_writable(v.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if v.check_in_at is null then
    raise exception 'Check in first.' using errcode = '22023';
  end if;
  if v.check_out_at is not null then
    raise exception 'You have already checked out of this visit.' using errcode = '22023';
  end if;
  if nullif(trim(p_details ->> 'outcome'), '') is null then
    raise exception 'Please write the outcome.' using errcode = '22023';
  end if;

  update public.field_visits
  set check_out_at = now(),
      outcome = p_details ->> 'outcome',
      mom = p_details ->> 'mom',
      next_step = p_details ->> 'next_step',
      expense_amount = nullif(p_details ->> 'expense_amount', '')::numeric,
      expense_note = p_details ->> 'expense_note',
      photo_url = coalesce(nullif(p_details ->> 'photo_url', ''), photo_url)
  where id = p_id;
end;
$$;

revoke execute on function
  public.plan_visit(uuid, jsonb),
  public.check_in_visit(uuid, double precision, double precision, double precision, text),
  public.check_out_visit(uuid, jsonb)
from public, anon;
grant execute on function
  public.plan_visit(uuid, jsonb),
  public.check_in_visit(uuid, double precision, double precision, double precision, text),
  public.check_out_visit(uuid, jsonb)
to authenticated;

-- ---------------------------------------------------------------------------
-- Private photo storage: <org_id>/<visit_id>/<file>. People who can see the visit can view the
-- photo; only the visit's owner can upload, while the workspace is writable. No deletes.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('visit-photos', 'visit-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.visit_photo_access(p_name text, p_upload boolean)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(p_name, '/');
  v public.field_visits%rowtype;
begin
  if cardinality(v_parts) <> 3
     or v_parts[1] !~ '^[0-9a-f-]{36}$' or v_parts[2] !~ '^[0-9a-f-]{36}$' then
    return false;
  end if;
  select * into v from public.field_visits where id = v_parts[2]::uuid and org_id = v_parts[1]::uuid;
  if not found or not public.is_org_member(v.org_id) or not public.can_see_owner(v.org_id, v.owner_id) then
    return false;
  end if;
  if p_upload then
    return v.owner_id = auth.uid() and public.org_is_writable(v.org_id);
  end if;
  return true;
end;
$$;
revoke execute on function public.visit_photo_access(text, boolean) from public, anon;
grant execute on function public.visit_photo_access(text, boolean) to authenticated;

create policy "visit photos: view if you can see the visit"
  on storage.objects for select to authenticated
  using (bucket_id = 'visit-photos' and public.visit_photo_access(name, false));

create policy "visit photos: the visit owner uploads"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'visit-photos' and public.visit_photo_access(name, true));
