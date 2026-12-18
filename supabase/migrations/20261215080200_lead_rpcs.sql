-- Phase 2: functions to create, import, assign leads and change their status.

-- ---------------------------------------------------------------------------
-- Round-robin: next active member with in_round_robin = true, in a fixed order.
-- ---------------------------------------------------------------------------
create or replace function public.next_round_robin_owner(p_org uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_last uuid;
  v_next uuid;
begin
  insert into public.round_robin_state (org_id) values (p_org) on conflict (org_id) do nothing;
  select last_user_id into v_last from public.round_robin_state where org_id = p_org for update;

  with pool as (
    select m.user_id, row_number() over (order by m.joined_at, m.user_id) as rn
    from public.memberships m
    where m.org_id = p_org and m.is_active and m.in_round_robin
  )
  select coalesce(
    (select p.user_id from pool p where p.rn > coalesce((select rn from pool where user_id = v_last), 0) order by p.rn limit 1),
    (select p.user_id from pool p order by p.rn limit 1)
  ) into v_next;

  if v_next is not null then
    update public.round_robin_state set last_user_id = v_next where org_id = p_org;
  end if;
  return v_next;
end;
$$;

-- Owner for a new lead: executives always own what they create; otherwise the chosen
-- owner (if allowed) or round-robin when no owner is chosen.
create or replace function public.resolve_new_owner(p_org uuid, p_owner uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role(p_org) = 'executive' then
    return auth.uid();
  end if;
  if p_owner is not null then
    if not public.can_assign_to(p_org, p_owner) then
      raise exception 'You cannot assign leads to this person.' using errcode = '42501';
    end if;
    return p_owner;
  end if;
  return public.next_round_robin_owner(p_org);
end;
$$;

revoke execute on function public.next_round_robin_owner(uuid), public.resolve_new_owner(uuid, uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- create_lead
-- p_lead keys: status, name, company, phone, email, city, state, source_id, industry_id,
--              product_ids (array), tags (array), estimated_value, notes, owner_id
-- ---------------------------------------------------------------------------
create or replace function public.create_lead(p_org uuid, p_lead jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text := coalesce(nullif(p_lead ->> 'status', ''), 'new');
  v_dup    record;
  v_id     uuid;
begin
  if not public.can_write(p_org) then
    if public.is_org_member(p_org) then
      raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
    end if;
    raise exception 'You are not a member of this workspace.' using errcode = '42501';
  end if;
  if v_status not in ('prospect', 'new', 'contacted', 'qualified') then
    raise exception 'A new lead must be a prospect, new, contacted or qualified.' using errcode = '22023';
  end if;

  select * into v_dup from public.lead_duplicate(p_org, p_lead ->> 'phone', p_lead ->> 'email');
  if found then
    raise exception 'A lead with this % already exists: %', v_dup.matched, v_dup.name
      using errcode = '23505', detail = v_dup.id::text;
  end if;

  insert into public.leads (org_id, owner_id, status, name, company, phone, email, city, state, source_id,
                            industry_id, product_ids, tags, estimated_value, notes, created_by)
  values (
    p_org,
    public.resolve_new_owner(p_org, nullif(p_lead ->> 'owner_id', '')::uuid),
    v_status,
    coalesce(p_lead ->> 'name', ''),
    p_lead ->> 'company',
    p_lead ->> 'phone',
    p_lead ->> 'email',
    p_lead ->> 'city',
    p_lead ->> 'state',
    nullif(p_lead ->> 'source_id', '')::uuid,
    nullif(p_lead ->> 'industry_id', '')::uuid,
    coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(coalesce(p_lead -> 'product_ids', '[]')) x), '{}'),
    coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p_lead -> 'tags', '[]')) x), '{}'),
    nullif(p_lead ->> 'estimated_value', '')::numeric,
    nullif(trim(p_lead ->> 'notes'), ''),
    auth.uid()
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- import_leads: CSV rows (already mapped to our field names) -> leads.
-- p_rows: [{name, company, phone, email, city, state, source, industry, tags, estimated_value, notes}, ...]
-- p_owner: a member id, or null for round-robin.
-- Returns {inserted, skipped: [{row, reason}], warnings: [{row, reason}]}. Each row is independent.
-- ---------------------------------------------------------------------------
create or replace function public.import_leads(p_org uuid, p_rows jsonb, p_status text default 'prospect', p_owner uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row      jsonb;
  v_i        integer := 0;
  v_inserted integer := 0;
  v_skipped  jsonb := '[]';
  v_warnings jsonb := '[]';
  v_source   uuid;
  v_industry uuid;
  v_value    numeric;
  v_dup      record;
  v_role     text := public.my_role(p_org);
begin
  if v_role is null or v_role = 'executive' then
    raise exception 'Only admins and managers can import leads.' using errcode = '42501';
  end if;
  if not public.org_is_writable(p_org) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if p_status not in ('prospect', 'new') then
    raise exception 'Imported leads must be prospects or new leads.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'The file has no rows.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) > 2000 then
    raise exception 'Please import at most 2,000 rows at a time.' using errcode = '22023';
  end if;
  if p_owner is not null and not public.can_assign_to(p_org, p_owner) then
    raise exception 'You cannot assign leads to this person.' using errcode = '42501';
  end if;

  perform set_config('closerly.lead_via', 'import', true);

  for v_row in select * from jsonb_array_elements(p_rows) loop
    v_i := v_i + 1;  -- row number in the file (header is row 1, so data starts at 2 in the UI)

    if coalesce(trim(v_row ->> 'name'), '') = '' then
      v_skipped := v_skipped || jsonb_build_object('row', v_i, 'reason', 'Name is empty');
      continue;
    end if;
    if coalesce(trim(v_row ->> 'phone'), '') = '' and coalesce(trim(v_row ->> 'email'), '') = '' then
      v_skipped := v_skipped || jsonb_build_object('row', v_i, 'reason', 'Needs a phone or an email');
      continue;
    end if;
    if coalesce(trim(v_row ->> 'email'), '') <> '' and trim(v_row ->> 'email') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      v_skipped := v_skipped || jsonb_build_object('row', v_i, 'reason', 'Email is not valid: ' || (v_row ->> 'email'));
      continue;
    end if;

    select * into v_dup from public.lead_duplicate(p_org, v_row ->> 'phone', v_row ->> 'email');
    if found then
      v_skipped := v_skipped || jsonb_build_object('row', v_i, 'reason',
        format('Duplicate %s: already exists as "%s"', v_dup.matched, v_dup.name));
      continue;
    end if;

    v_source := null;
    if coalesce(trim(v_row ->> 'source'), '') <> '' then
      select id into v_source from public.lead_sources
      where org_id = p_org and lower(name) = lower(trim(v_row ->> 'source'));
      if v_source is null then
        v_warnings := v_warnings || jsonb_build_object('row', v_i, 'reason',
          'Unknown source "' || trim(v_row ->> 'source') || '" left empty');
      end if;
    end if;

    v_industry := null;
    if coalesce(trim(v_row ->> 'industry'), '') <> '' then
      select id into v_industry from public.industries
      where org_id = p_org and lower(name) = lower(trim(v_row ->> 'industry'));
      if v_industry is null then
        v_warnings := v_warnings || jsonb_build_object('row', v_i, 'reason',
          'Unknown industry "' || trim(v_row ->> 'industry') || '" left empty');
      end if;
    end if;

    v_value := null;
    if coalesce(trim(v_row ->> 'estimated_value'), '') <> '' then
      begin
        v_value := regexp_replace(v_row ->> 'estimated_value', '[^0-9.]', '', 'g')::numeric;
      exception when others then
        v_warnings := v_warnings || jsonb_build_object('row', v_i, 'reason', 'Estimated value is not a number, left empty');
      end;
    end if;

    begin
      insert into public.leads (org_id, owner_id, status, name, company, phone, email, city, state, source_id,
                                industry_id, tags, estimated_value, notes, created_by)
      values (
        p_org,
        coalesce(p_owner, public.next_round_robin_owner(p_org)),
        p_status,
        v_row ->> 'name',
        v_row ->> 'company',
        v_row ->> 'phone',
        v_row ->> 'email',
        v_row ->> 'city',
        v_row ->> 'state',
        v_source,
        v_industry,
        coalesce((select array_agg(trim(t)) from unnest(string_to_array(coalesce(v_row ->> 'tags', ''), ',')) t), '{}'),
        v_value,
        nullif(trim(v_row ->> 'notes'), ''),
        auth.uid()
      );
      v_inserted := v_inserted + 1;
    exception
      when unique_violation then
        v_skipped := v_skipped || jsonb_build_object('row', v_i, 'reason', 'Duplicate phone or email in this file');
      when others then
        v_skipped := v_skipped || jsonb_build_object('row', v_i, 'reason', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('inserted', v_inserted, 'skipped', v_skipped, 'warnings', v_warnings);
end;
$$;

-- ---------------------------------------------------------------------------
-- assign_leads: bulk assign / reassign. p_owner null = round-robin.
-- ---------------------------------------------------------------------------
create or replace function public.assign_leads(p_lead_ids uuid[], p_owner uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead  record;
  v_count integer := 0;
  v_owner uuid;
begin
  if coalesce(cardinality(p_lead_ids), 0) = 0 then
    return 0;
  end if;
  if cardinality(p_lead_ids) > 500 then
    raise exception 'Assign at most 500 leads at a time.' using errcode = '22023';
  end if;
  perform set_config('closerly.assign_via', case when p_owner is null then 'round_robin' else 'manual' end, true);

  for v_lead in
    select id, org_id, owner_id from public.leads where id = any (p_lead_ids) order by created_at for update
  loop
    if coalesce(public.my_role(v_lead.org_id), '') not in ('admin', 'manager')
       or not public.can_see_owner(v_lead.org_id, v_lead.owner_id) then
      raise exception 'You cannot reassign one or more of these leads.' using errcode = '42501';
    end if;
    if not public.org_is_writable(v_lead.org_id) then
      raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
    end if;
    if p_owner is null then
      v_owner := public.next_round_robin_owner(v_lead.org_id);
      if v_owner is null then
        raise exception 'Nobody is in the round-robin. Turn it on for someone in Team.' using errcode = '22023';
      end if;
    else
      if not public.can_assign_to(v_lead.org_id, p_owner) then
        raise exception 'You cannot assign leads to this person.' using errcode = '42501';
      end if;
      v_owner := p_owner;
    end if;
    update public.leads set owner_id = v_owner where id = v_lead.id and owner_id is distinct from v_owner;
    v_count := v_count + 1;
  end loop;

  if v_count < cardinality(p_lead_ids) then
    raise exception 'Some leads were not found.' using errcode = 'P0002';
  end if;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- set_lead_status: Interested (prospect -> new), Not interested (with reason), contacted, qualified.
-- 'converted' is set only by "Convert to opportunity" (Phase 3).
-- ---------------------------------------------------------------------------
create or replace function public.set_lead_status(p_lead_id uuid, p_status text, p_reason_id uuid default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
begin
  select * into v_lead from public.leads where id = p_lead_id for update;
  if not found or not public.is_org_member(v_lead.org_id) or not public.can_see_owner(v_lead.org_id, v_lead.owner_id) then
    raise exception 'Lead not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(v_lead.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if p_status not in ('prospect', 'new', 'contacted', 'qualified', 'not_interested') then
    raise exception 'This status cannot be set here.' using errcode = '22023';
  end if;
  if v_lead.status = 'converted' then
    raise exception 'This lead is already converted to an opportunity.' using errcode = '22023';
  end if;
  if p_status = 'not_interested' and p_reason_id is null then
    raise exception 'Please choose a reason.' using errcode = '22023';
  end if;

  perform set_config('closerly.status_note', coalesce(trim(p_note), ''), true);
  update public.leads
  set status = p_status,
      lost_reason_id = case when p_status = 'not_interested' then p_reason_id else null end
  where id = p_lead_id;
end;
$$;

revoke execute on function
  public.create_lead(uuid, jsonb),
  public.import_leads(uuid, jsonb, text, uuid),
  public.assign_leads(uuid[], uuid),
  public.set_lead_status(uuid, text, uuid, text)
from public, anon;
grant execute on function
  public.create_lead(uuid, jsonb),
  public.import_leads(uuid, jsonb, text, uuid),
  public.assign_leads(uuid[], uuid),
  public.set_lead_status(uuid, text, uuid, text)
to authenticated;
