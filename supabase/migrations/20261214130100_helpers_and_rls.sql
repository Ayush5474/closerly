-- Phase 1: helper functions and Row Level Security policies.
-- Helpers are SECURITY DEFINER so policies can check memberships without recursive RLS.

-- Is the current user an ACTIVE member of this organization?
create or replace function public.is_org_member(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = auth.uid() and m.is_active
  );
$$;

-- Current user's role in this organization ('admin' | 'manager' | 'executive'), or null.
create or replace function public.my_role(p_org uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role from public.memberships m
  where m.org_id = p_org and m.user_id = auth.uid() and m.is_active;
$$;

-- Can this organization accept changes? False once the trial is over (read-only mode).
create or replace function public.org_is_writable(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organizations o
    where o.id = p_org
      and (o.status = 'active' or (o.status = 'trialing' and o.trial_ends_at > now()))
  );
$$;

-- Can the current user write in this organization? (active member AND workspace not read-only)
create or replace function public.can_write(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_org_member(p_org) and public.org_is_writable(p_org);
$$;

-- Does the current user share at least one organization with this user? (to see their name)
create or replace function public.shares_org_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships mine
    join public.memberships theirs on theirs.org_id = mine.org_id
    where mine.user_id = auth.uid() and mine.is_active and theirs.user_id = p_user
  );
$$;

revoke execute on function public.is_org_member(uuid), public.my_role(uuid), public.org_is_writable(uuid),
  public.can_write(uuid), public.shares_org_with(uuid) from public, anon;
grant execute on function public.is_org_member(uuid), public.my_role(uuid), public.org_is_writable(uuid),
  public.can_write(uuid), public.shares_org_with(uuid) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Table privileges: anon gets nothing; authenticated only what the app needs.
-- Inserts/deletes on memberships and invitations happen only through RPC functions.
-- ---------------------------------------------------------------------------
revoke all on public.organizations, public.profiles, public.memberships, public.invitations from anon;
revoke insert, update, delete on public.organizations, public.profiles, public.memberships, public.invitations
  from authenticated;
grant select on public.organizations, public.profiles, public.memberships, public.invitations to authenticated;
-- Only safe columns are editable. plan / status / trial_ends_at can never be changed from the app.
grant update (name, industry, team_size, currency, timezone) on public.organizations to authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------
create policy "members can view their organizations"
  on public.organizations for select to authenticated
  using (public.is_org_member(id));

create policy "admins can update a writable organization"
  on public.organizations for update to authenticated
  using (public.my_role(id) = 'admin' and public.org_is_writable(id))
  with check (public.my_role(id) = 'admin' and public.org_is_writable(id));

create policy "users can view own and teammates' profiles"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_org_with(id));

create policy "users can update their own profile"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "members can view memberships of their organizations"
  on public.memberships for select to authenticated
  using (public.is_org_member(org_id));

create policy "admins can view invitations"
  on public.invitations for select to authenticated
  using (public.my_role(org_id) = 'admin');
