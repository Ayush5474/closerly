-- Phase 3: deals (opportunities) on the pipeline board.
-- Visibility follows the same owner rules as leads. Stage and owner change only through RPC functions.

create table public.deals (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references public.organizations (id) on delete cascade,
  lead_id             uuid not null references public.leads (id) on delete cascade,
  owner_id            uuid references public.profiles (id) on delete set null,
  title               text not null check (char_length(trim(title)) between 1 and 160),
  value               numeric(14, 2) not null default 0 check (value >= 0),
  stage_id            uuid not null references public.pipeline_stages (id),
  expected_close_date date,
  won_at              timestamptz,
  lost_at             timestamptz,
  lost_reason_id      uuid references public.lost_reasons (id),
  created_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (won_at is null or lost_at is null),
  check (lost_at is null or lost_reason_id is not null)
);

create index deals_org_stage_idx on public.deals (org_id, stage_id, updated_at desc);
create index deals_org_owner_idx on public.deals (org_id, owner_id);
create index deals_lead_idx on public.deals (lead_id);

alter table public.deals enable row level security;

revoke all on public.deals from anon;
revoke insert, update, delete on public.deals from authenticated;
grant select on public.deals to authenticated;
-- Stage, owner, won/lost fields change only through RPC functions.
grant update (title, value, expected_close_date) on public.deals to authenticated;

create policy "members see deals they are allowed to"
  on public.deals for select to authenticated
  using (public.is_org_member(org_id) and public.can_see_owner(org_id, owner_id));

create policy "members edit deals they can see in a writable workspace"
  on public.deals for update to authenticated
  using (public.can_write(org_id) and public.can_see_owner(org_id, owner_id))
  with check (public.can_write(org_id) and public.can_see_owner(org_id, owner_id));

-- ---------------------------------------------------------------------------
-- Integrity: lead, stage, reason and owner must belong to the same workspace.
-- ---------------------------------------------------------------------------
create or replace function public.validate_deal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.title := trim(new.title);
  if not exists (select 1 from public.leads where id = new.lead_id and org_id = new.org_id) then
    raise exception 'Unknown lead.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.pipeline_stages where id = new.stage_id and org_id = new.org_id) then
    raise exception 'Unknown stage.' using errcode = '22023';
  end if;
  if new.owner_id is not null and not exists (
    select 1 from public.memberships where org_id = new.org_id and user_id = new.owner_id
  ) then
    raise exception 'The owner is not a member of this workspace.' using errcode = '22023';
  end if;
  if new.lost_reason_id is not null and not exists (
    select 1 from public.lost_reasons where id = new.lost_reason_id and org_id = new.org_id
  ) then
    raise exception 'Unknown reason.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    if new.org_id <> old.org_id or new.lead_id <> old.lead_id then
      raise exception 'A deal cannot move to another workspace or lead.' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger deals_validate
  before insert or update on public.deals
  for each row execute function public.validate_deal();

-- ---------------------------------------------------------------------------
-- Timeline: deal changes show on the lead's timeline (lead_events).
-- ---------------------------------------------------------------------------
create or replace function public.log_deal_event()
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
    values (new.org_id, new.lead_id, auth.uid(), 'deal_created',
            jsonb_build_object('deal_id', new.id, 'title', new.title, 'value', new.value,
                               'stage_id', new.stage_id, 'owner_id', new.owner_id));
    return new;
  end if;

  if new.stage_id is distinct from old.stage_id then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'deal_stage_changed',
            jsonb_build_object('deal_id', new.id, 'title', new.title, 'from', old.stage_id, 'to', new.stage_id,
                               'reason_id', new.lost_reason_id,
                               'note', nullif(current_setting('closerly.stage_note', true), '')));
  end if;

  if new.owner_id is distinct from old.owner_id then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'deal_assigned',
            jsonb_build_object('deal_id', new.id, 'title', new.title, 'from', old.owner_id, 'to', new.owner_id));
  end if;

  if new.title is distinct from old.title then v_changed := array_append(v_changed, 'title'); end if;
  if new.value is distinct from old.value then v_changed := array_append(v_changed, 'value'); end if;
  if new.expected_close_date is distinct from old.expected_close_date then
    v_changed := array_append(v_changed, 'expected close date');
  end if;
  if cardinality(v_changed) > 0 then
    insert into public.lead_events (org_id, lead_id, actor_id, event_type, data)
    values (new.org_id, new.lead_id, auth.uid(), 'deal_updated',
            jsonb_build_object('deal_id', new.id, 'title', new.title, 'fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

create trigger deals_log_event
  after insert or update on public.deals
  for each row execute function public.log_deal_event();

revoke execute on function public.validate_deal(), public.log_deal_event() from public, anon, authenticated;
