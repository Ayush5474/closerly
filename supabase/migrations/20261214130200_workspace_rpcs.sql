-- Phase 1: RPC functions for workspaces, invitations and team management.
-- All business rules are enforced here, in the database (not only in the UI).
-- Errors use clear messages because the app shows them to the user.

-- ---------------------------------------------------------------------------
-- create_organization: sign-up -> create workspace -> caller becomes admin, 14-day trial starts.
-- ---------------------------------------------------------------------------
create or replace function public.create_organization(
  p_name      text,
  p_industry  text default null,
  p_team_size text default null,
  p_currency  text default 'INR',
  p_timezone  text default 'Asia/Kolkata'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p_name, ''));
  v_base text;
  v_org  uuid;
begin
  if v_user is null then
    raise exception 'You must be logged in to create a workspace.' using errcode = '28000';
  end if;
  if char_length(v_name) < 2 then
    raise exception 'Workspace name must be at least 2 characters.' using errcode = '22023';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'Unknown timezone: %', p_timezone using errcode = '22023';
  end if;
  if (select count(*) from public.memberships where user_id = v_user and role = 'admin') >= 10 then
    raise exception 'You can create at most 10 workspaces.' using errcode = '54000';
  end if;

  -- Ensure a profile exists (normally created by the sign-up trigger).
  insert into public.profiles (id) values (v_user) on conflict (id) do nothing;

  v_base := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  v_base := coalesce(nullif(left(v_base, 40), ''), 'workspace');
  v_base := trim(both '-' from v_base);

  insert into public.organizations (name, slug, industry, team_size, currency, timezone)
  values (
    v_name,
    v_base || '-' || substr(md5(gen_random_uuid()::text), 1, 6),
    nullif(trim(p_industry), ''),
    nullif(trim(p_team_size), ''),
    upper(coalesce(nullif(trim(p_currency), ''), 'INR')),
    p_timezone
  )
  returning id into v_org;

  insert into public.memberships (org_id, user_id, role, in_round_robin)
  values (v_org, v_user, 'admin', true);

  -- Phase 2 adds: seed default masters (pipeline stages, lead sources, ...) for v_org.
  return v_org;
end;
$$;

-- ---------------------------------------------------------------------------
-- Invitations
-- ---------------------------------------------------------------------------
create or replace function public.create_invitation(
  p_org        uuid,
  p_role       text,
  p_manager_id uuid default null,
  p_email      text default null
)
returns table (id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role(p_org) is distinct from 'admin' then
    raise exception 'Only admins can invite people.' using errcode = '42501';
  end if;
  if not public.org_is_writable(p_org) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'manager', 'executive') then
    raise exception 'Unknown role: %', p_role using errcode = '22023';
  end if;
  if p_manager_id is not null and not exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = p_manager_id and m.is_active and m.role in ('admin', 'manager')
  ) then
    raise exception 'The reporting manager must be an active admin or manager in this workspace.' using errcode = '22023';
  end if;

  return query
  insert into public.invitations as i (org_id, email, role, manager_id, created_by)
  values (p_org, nullif(lower(trim(p_email)), ''), p_role, p_manager_id, auth.uid())
  returning i.id, i.token, i.expires_at;
end;
$$;

create or replace function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select org_id into v_org from public.invitations
  where id = p_invitation_id and accepted_at is null;
  if v_org is null or public.my_role(v_org) is distinct from 'admin' then
    raise exception 'Invitation not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(v_org) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  delete from public.invitations where id = p_invitation_id;
end;
$$;

-- Public preview for the /invite page (works before login). Reveals only what the invitee needs.
create or replace function public.get_invitation(p_token text)
returns table (org_name text, role text, invited_by text, email text, expires_at timestamptz, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name,
         i.role,
         p.full_name,
         i.email,
         i.expires_at,
         case
           when i.accepted_at is not null then 'accepted'
           when i.expires_at <= now() then 'expired'
           else 'valid'
         end
  from public.invitations i
  join public.organizations o on o.id = i.org_id
  left join public.profiles p on p.id = i.created_by
  where i.token = p_token;
$$;

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_email text;
  v_inv   public.invitations%rowtype;
begin
  if v_user is null then
    raise exception 'Please log in to accept this invitation.' using errcode = '28000';
  end if;

  select * into v_inv from public.invitations where token = p_token for update;
  if not found then
    raise exception 'This invitation link is not valid.' using errcode = 'P0002';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'This invitation has already been used.' using errcode = '22023';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'This invitation has expired. Ask your admin for a new link.' using errcode = '22023';
  end if;
  if not public.org_is_writable(v_inv.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;

  select lower(u.email) into v_email from auth.users u where u.id = v_user;
  if v_inv.email is not null and v_inv.email <> v_email then
    raise exception 'This invitation is for %. Log in with that email address.', v_inv.email using errcode = '42501';
  end if;

  insert into public.profiles (id) values (v_user) on conflict (id) do nothing;

  -- Joining again (e.g. after being deactivated) re-activates the membership with the new role.
  insert into public.memberships (org_id, user_id, role, manager_id, is_active)
  values (v_inv.org_id, v_user, v_inv.role, nullif(v_inv.manager_id, v_user), true)
  on conflict (org_id, user_id) do update
    set role = excluded.role, manager_id = excluded.manager_id, is_active = true;

  update public.invitations
  set accepted_at = now(), accepted_by = v_user
  where id = v_inv.id;

  return v_inv.org_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Team
-- ---------------------------------------------------------------------------
-- Members of an organization, with email (which lives in auth.users).
create or replace function public.list_members(p_org uuid)
returns table (
  membership_id  uuid,
  user_id        uuid,
  full_name      text,
  email          text,
  phone          text,
  role           text,
  manager_id     uuid,
  manager_name   text,
  is_active      boolean,
  in_round_robin boolean,
  monthly_target numeric,
  joined_at      timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_org_member(p_org) then
    raise exception 'You are not a member of this workspace.' using errcode = '42501';
  end if;
  return query
  select m.id, m.user_id, p.full_name, u.email::text, p.phone, m.role, m.manager_id, mp.full_name,
         m.is_active, m.in_round_robin, m.monthly_target, m.joined_at
  from public.memberships m
  join public.profiles p on p.id = m.user_id
  join auth.users u on u.id = m.user_id
  left join public.profiles mp on mp.id = m.manager_id
  where m.org_id = p_org
  order by m.is_active desc,
           case m.role when 'admin' then 1 when 'manager' then 2 else 3 end,
           p.full_name;
end;
$$;

-- Admin edits a member: role, reporting manager, active, round-robin, monthly target.
create or replace function public.update_member(
  p_membership_id  uuid,
  p_role           text,
  p_manager_id     uuid,
  p_is_active      boolean,
  p_in_round_robin boolean,
  p_monthly_target numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.memberships%rowtype;
begin
  select * into v_m from public.memberships where id = p_membership_id for update;
  if not found or public.my_role(v_m.org_id) is distinct from 'admin' then
    raise exception 'Member not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_writable(v_m.org_id) then
    raise exception 'This workspace is read-only because the trial has ended.' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'manager', 'executive') then
    raise exception 'Unknown role: %', p_role using errcode = '22023';
  end if;
  if v_m.user_id = auth.uid() and (p_role <> v_m.role or not p_is_active) then
    raise exception 'You cannot change your own role or deactivate yourself.' using errcode = '42501';
  end if;
  if coalesce(p_monthly_target, 0) < 0 then
    raise exception 'Monthly target cannot be negative.' using errcode = '22023';
  end if;
  if p_manager_id is not null then
    if p_manager_id = v_m.user_id then
      raise exception 'A person cannot report to themselves.' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.memberships m
      where m.org_id = v_m.org_id and m.user_id = p_manager_id and m.is_active and m.role in ('admin', 'manager')
    ) then
      raise exception 'The reporting manager must be an active admin or manager in this workspace.' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.memberships m
      where m.org_id = v_m.org_id and m.user_id = p_manager_id and m.manager_id = v_m.user_id
    ) then
      raise exception 'Two people cannot report to each other.' using errcode = '22023';
    end if;
  end if;

  update public.memberships
  set role = p_role,
      manager_id = p_manager_id,
      is_active = p_is_active,
      in_round_robin = p_in_round_robin and p_is_active,
      monthly_target = coalesce(p_monthly_target, 0)
  where id = p_membership_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Execute grants: logged-in users only, except the invite preview.
-- ---------------------------------------------------------------------------
revoke execute on function
  public.create_organization(text, text, text, text, text),
  public.create_invitation(uuid, text, uuid, text),
  public.revoke_invitation(uuid),
  public.get_invitation(text),
  public.accept_invitation(text),
  public.list_members(uuid),
  public.update_member(uuid, text, uuid, boolean, boolean, numeric)
from public, anon;

grant execute on function
  public.create_organization(text, text, text, text, text),
  public.create_invitation(uuid, text, uuid, text),
  public.revoke_invitation(uuid),
  public.get_invitation(text),
  public.accept_invitation(text),
  public.list_members(uuid),
  public.update_member(uuid, text, uuid, boolean, boolean, numeric)
to authenticated;

grant execute on function public.get_invitation(text) to anon;
