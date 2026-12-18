-- Phase 3: convert a lead to a deal, move a deal between stages, reassign a deal.

-- ---------------------------------------------------------------------------
-- convert_lead: "Convert to opportunity". Creates a deal in the first open stage and marks the
-- lead 'converted'. A converted lead can get more deals the same way.
-- ---------------------------------------------------------------------------
create or replace function public.convert_lead(
  p_lead_id             uuid,
  p_title               text default null,
  p_value               numeric default null,
  p_expected_close_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead  public.leads%rowtype;
  v_stage uuid;
  v_id    uuid;
begin
  select * into v_lead from public.leads where id = p_lead_id for update;
  if not found or not public.is_org_member(v_lead.org_id) or not public.can_see_owner(v_lead.org_id, v_lead.owner_id) then
    raise exception 'Lead not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(v_lead.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if v_lead.status = 'not_interested' then
    raise exception 'This lead is closed as not interested. Mark it as interested first.' using errcode = '22023';
  end if;

  select id into v_stage from public.pipeline_stages
  where org_id = v_lead.org_id and is_active and not is_won and not is_lost
  order by position, created_at limit 1;
  if v_stage is null then
    raise exception 'Add an open pipeline stage in Settings first.' using errcode = '22023';
  end if;

  insert into public.deals (org_id, lead_id, owner_id, title, value, stage_id, expected_close_date, created_by)
  values (
    v_lead.org_id, v_lead.id,
    coalesce(v_lead.owner_id, auth.uid()),
    coalesce(nullif(trim(p_title), ''), coalesce(v_lead.company, v_lead.name)),
    coalesce(p_value, v_lead.estimated_value, 0),
    v_stage, p_expected_close_date, auth.uid()
  )
  returning id into v_id;

  if v_lead.status <> 'converted' then
    update public.leads set status = 'converted', lost_reason_id = null where id = v_lead.id;
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- move_deal_stage: Won sets won_at; Lost needs a reason and sets lost_at; an open stage clears both.
-- ---------------------------------------------------------------------------
create or replace function public.move_deal_stage(
  p_deal_id   uuid,
  p_stage_id  uuid,
  p_reason_id uuid default null,
  p_note      text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal  public.deals%rowtype;
  v_stage public.pipeline_stages%rowtype;
begin
  select * into v_deal from public.deals where id = p_deal_id for update;
  if not found or not public.is_org_member(v_deal.org_id) or not public.can_see_owner(v_deal.org_id, v_deal.owner_id) then
    raise exception 'Deal not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(v_deal.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  select * into v_stage from public.pipeline_stages where id = p_stage_id and org_id = v_deal.org_id;
  if not found or not v_stage.is_active then
    raise exception 'Unknown stage.' using errcode = '22023';
  end if;
  if v_stage.is_lost and p_reason_id is null then
    raise exception 'Please choose a reason.' using errcode = '22023';
  end if;
  if v_stage.id = v_deal.stage_id then
    return;
  end if;

  perform set_config('closerly.stage_note', coalesce(trim(p_note), ''), true);
  update public.deals
  set stage_id = v_stage.id,
      won_at = case when v_stage.is_won then now() end,
      lost_at = case when v_stage.is_lost then now() end,
      lost_reason_id = case when v_stage.is_lost then p_reason_id end
  where id = v_deal.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- assign_deal: admins and managers give a deal to someone they may assign to.
-- ---------------------------------------------------------------------------
create or replace function public.assign_deal(p_deal_id uuid, p_owner uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal public.deals%rowtype;
begin
  select * into v_deal from public.deals where id = p_deal_id for update;
  if not found or not public.is_org_member(v_deal.org_id) or not public.can_see_owner(v_deal.org_id, v_deal.owner_id) then
    raise exception 'Deal not found.' using errcode = 'P0002';
  end if;
  if coalesce(public.my_role(v_deal.org_id), '') not in ('admin', 'manager') then
    raise exception 'Only admins and managers can reassign deals.' using errcode = '42501';
  end if;
  if not public.org_is_writable(v_deal.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if p_owner is null or not public.can_assign_to(v_deal.org_id, p_owner) then
    raise exception 'You cannot assign deals to this person.' using errcode = '42501';
  end if;
  update public.deals set owner_id = p_owner where id = v_deal.id;
end;
$$;

revoke execute on function
  public.convert_lead(uuid, text, numeric, date),
  public.move_deal_stage(uuid, uuid, uuid, text),
  public.assign_deal(uuid, uuid)
from public, anon;
grant execute on function
  public.convert_lead(uuid, text, numeric, date),
  public.move_deal_stage(uuid, uuid, uuid, text),
  public.assign_deal(uuid, uuid)
to authenticated;
