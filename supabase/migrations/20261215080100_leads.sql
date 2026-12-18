-- Phase 2: leads (prospects are leads with status 'prospect'), timeline events and round-robin.

create table public.leads (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizations (id) on delete cascade,
  owner_id         uuid references public.profiles (id) on delete set null,
  status           text not null default 'new'
                   check (status in ('prospect', 'new', 'contacted', 'qualified', 'not_interested', 'converted')),
  name             text not null check (char_length(trim(name)) between 1 and 120),
  company          text,
  phone            text,
  email            text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  city             text,
  state            text,
  source_id        uuid references public.lead_sources (id),
  industry_id      uuid references public.industries (id),
  product_ids      uuid[] not null default '{}',
  tags             text[] not null default '{}',
  estimated_value  numeric(14, 2) check (estimated_value is null or estimated_value >= 0),
  notes            text,
  lost_reason_id   uuid references public.lost_reasons (id),
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- Last 10 digits of the phone / lower-case email: used for the duplicate check.
  phone_key        text generated always as (nullif(right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10), '')) stored,
  email_key        text generated always as (nullif(lower(trim(coalesce(email, ''))), '')) stored,
  check (status <> 'not_interested' or lost_reason_id is not null)
);
comment on column public.leads.lost_reason_id is 'Reason when status = not_interested (uses the Lost reasons master).';

create unique index leads_org_phone_key on public.leads (org_id, phone_key) where phone_key is not null;
create unique index leads_org_email_key on public.leads (org_id, email_key) where email_key is not null;
create index leads_org_status_idx on public.leads (org_id, status, created_at desc);
create index leads_org_owner_idx on public.leads (org_id, owner_id);

create table public.lead_events (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  lead_id    uuid not null references public.leads (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete set null,
  event_type text not null,
  data       jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index lead_events_lead_idx on public.lead_events (lead_id, created_at desc);

create table public.round_robin_state (
  org_id       uuid primary key references public.organizations (id) on delete cascade,
  last_user_id uuid references public.profiles (id) on delete set null
);

alter table public.leads             enable row level security;
alter table public.lead_events       enable row level security;
alter table public.round_robin_state enable row level security;

-- ---------------------------------------------------------------------------
-- Who can see a lead owned by p_owner?
--   admin: all; manager: own + executives reporting to them + unassigned; executive: own only.
-- ---------------------------------------------------------------------------
create or replace function public.can_see_owner(p_org uuid, p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.my_role(p_org)
    when 'admin' then true
    when 'manager' then p_owner is null or p_owner = auth.uid() or exists (
      select 1 from public.memberships m
      where m.org_id = p_org and m.user_id = p_owner and m.manager_id = auth.uid()
    )
    when 'executive' then p_owner = auth.uid()
    else false
  end;
$$;

-- Can the current user give a lead to p_owner? (admin: any active member; manager: self or team)
create or replace function public.can_assign_to(p_org uuid, p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = p_owner and m.is_active
  ) and case public.my_role(p_org)
    when 'admin' then true
    when 'manager' then p_owner = auth.uid() or exists (
      select 1 from public.memberships m
      where m.org_id = p_org and m.user_id = p_owner and m.manager_id = auth.uid()
    )
    else false
  end;
$$;

revoke execute on function public.can_see_owner(uuid, uuid), public.can_assign_to(uuid, uuid) from public, anon;
grant execute on function public.can_see_owner(uuid, uuid), public.can_assign_to(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges and policies
-- ---------------------------------------------------------------------------
revoke all on public.leads, public.lead_events, public.round_robin_state from anon;
revoke insert, update, delete on public.leads, public.lead_events, public.round_robin_state from authenticated;
revoke select on public.round_robin_state from authenticated;
grant select on public.leads, public.lead_events to authenticated;
-- Owner, status and created_by change only through RPC functions.
grant update (name, company, phone, email, city, state, source_id, industry_id, product_ids, tags,
              estimated_value, notes) on public.leads to authenticated;

create policy "members see leads they are allowed to"
  on public.leads for select to authenticated
  using (public.is_org_member(org_id) and public.can_see_owner(org_id, owner_id));

create policy "members edit leads they can see in a writable workspace"
  on public.leads for update to authenticated
  using (public.can_write(org_id) and public.can_see_owner(org_id, owner_id))
  with check (public.can_write(org_id) and public.can_see_owner(org_id, owner_id));

create policy "timeline follows lead visibility"
  on public.lead_events for select to authenticated
  using (exists (select 1 from public.leads l where l.id = lead_id));

-- ---------------------------------------------------------------------------
-- Integrity: master values and owner must belong to the same workspace.
-- ---------------------------------------------------------------------------
create or replace function public.validate_lead()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.name := trim(new.name);
  new.phone := nullif(trim(new.phone), '');
  new.email := nullif(lower(trim(new.email)), '');
  new.company := nullif(trim(new.company), '');
  new.city := nullif(trim(new.city), '');
  new.state := nullif(trim(new.state), '');
  new.tags := coalesce((select array_agg(distinct t) from unnest(new.tags) t where trim(t) <> ''), '{}');

  if new.owner_id is not null and not exists (
    select 1 from public.memberships where org_id = new.org_id and user_id = new.owner_id
  ) then
    raise exception 'The owner is not a member of this workspace.' using errcode = '22023';
  end if;
  if new.source_id is not null and not exists (select 1 from public.lead_sources where id = new.source_id and org_id = new.org_id) then
    raise exception 'Unknown lead source.' using errcode = '22023';
  end if;
  if new.industry_id is not null and not exists (select 1 from public.industries where id = new.industry_id and org_id = new.org_id) then
    raise exception 'Unknown industry.' using errcode = '22023';
  end if;
  if new.lost_reason_id is not null and not exists (select 1 from public.lost_reasons where id = new.lost_reason_id and org_id = new.org_id) then
    raise exception 'Unknown reason.' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(new.product_ids) pid
    where not exists (select 1 from public.products p where p.id = pid and p.org_id = new.org_id)
  ) then
    raise exception 'Unknown product.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    if new.org_id <> old.org_id then
      raise exception 'A lead cannot move to another workspace.' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger leads_validate
  before insert or update on public.leads
  for each row execute function public.validate_lead();

-- Friendly message for duplicates (the unique indexes are the real guard).
create or replace function public.lead_duplicate(p_org uuid, p_phone text, p_email text, p_exclude uuid default null)
returns table (id uuid, name text, matched text)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.name,
         case when l.phone_key = nullif(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10), '')
              then 'phone' else 'email' end
  from public.leads l
  where l.org_id = p_org
    and (p_exclude is null or l.id <> p_exclude)
    and (l.phone_key = nullif(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10), '')
         or l.email_key = nullif(lower(trim(coalesce(p_email, ''))), ''))
  limit 1;
$$;
revoke execute on function public.lead_duplicate(uuid, text, text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Timeline: every important change writes a lead_events row.
-- ---------------------------------------------------------------------------
create or replace function public.log_lead_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := '{}';
begin
  if tg_op = 'INSERT' then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.id, auth.uid(), 'created',
            jsonb_build_object('status', new.status, 'owner_id', new.owner_id,
                               'via', coalesce(current_setting('closerly.lead_via', true), 'manual')));
    return new;
  end if;

  if new.owner_id is distinct from old.owner_id then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.id, auth.uid(), 'assigned',
            jsonb_build_object('from', old.owner_id, 'to', new.owner_id,
                               'via', coalesce(current_setting('closerly.assign_via', true), 'manual')));
  end if;

  if new.status is distinct from old.status then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.id, auth.uid(), 'status_changed',
            jsonb_build_object('from', old.status, 'to', new.status, 'reason_id', new.lost_reason_id,
                               'note', nullif(current_setting('closerly.status_note', true), '')));
  end if;

  if new.notes is distinct from old.notes then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.id, auth.uid(), 'notes_updated', jsonb_build_object('notes', new.notes));
  end if;

  if new.name is distinct from old.name then v_changed := array_append(v_changed, 'name'); end if;
  if new.company is distinct from old.company then v_changed := array_append(v_changed, 'company'); end if;
  if new.phone is distinct from old.phone then v_changed := array_append(v_changed, 'phone'); end if;
  if new.email is distinct from old.email then v_changed := array_append(v_changed, 'email'); end if;
  if new.city is distinct from old.city then v_changed := array_append(v_changed, 'city'); end if;
  if new.state is distinct from old.state then v_changed := array_append(v_changed, 'state'); end if;
  if new.source_id is distinct from old.source_id then v_changed := array_append(v_changed, 'source'); end if;
  if new.industry_id is distinct from old.industry_id then v_changed := array_append(v_changed, 'industry'); end if;
  if new.product_ids is distinct from old.product_ids then v_changed := array_append(v_changed, 'products'); end if;
  if new.tags is distinct from old.tags then v_changed := array_append(v_changed, 'tags'); end if;
  if new.estimated_value is distinct from old.estimated_value then v_changed := array_append(v_changed, 'estimated value'); end if;

  if cardinality(v_changed) > 0 then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.id, auth.uid(), 'updated', jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

create trigger leads_log_event
  after insert or update on public.leads
  for each row execute function public.log_lead_event();

revoke execute on function public.validate_lead(), public.log_lead_event() from public, anon, authenticated;
