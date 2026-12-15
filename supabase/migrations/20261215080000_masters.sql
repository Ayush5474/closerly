-- Phase 2: per-workspace master lists, editable by admins.
-- Rows are switched off (is_active = false) instead of deleted, so old leads keep their values.

create table public.lead_sources (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 60),
  position   integer not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.industries (like public.lead_sources including all);
create table public.products (like public.lead_sources including all);
create table public.lost_reasons (like public.lead_sources including all);
create table public.activity_outcomes (like public.lead_sources including all);
create table public.pipeline_stages (
  like public.lead_sources including all,
  is_won      boolean not null default false,
  is_lost     boolean not null default false,
  probability integer not null default 0 check (probability between 0 and 100),
  check (not (is_won and is_lost))
);

-- LIKE ... INCLUDING ALL copies defaults/checks but not foreign keys: add them.
alter table public.industries        add foreign key (org_id) references public.organizations (id) on delete cascade;
alter table public.products          add foreign key (org_id) references public.organizations (id) on delete cascade;
alter table public.lost_reasons      add foreign key (org_id) references public.organizations (id) on delete cascade;
alter table public.activity_outcomes add foreign key (org_id) references public.organizations (id) on delete cascade;
alter table public.pipeline_stages   add foreign key (org_id) references public.organizations (id) on delete cascade;

do $$
declare
  t text;
begin
  foreach t in array array['lead_sources', 'industries', 'products', 'lost_reasons', 'activity_outcomes', 'pipeline_stages']
  loop
    -- No two entries with the same name (ignoring case) in one workspace.
    execute format('create unique index %1$s_org_name_key on public.%1$s (org_id, lower(name))', t);
    execute format('create index %1$s_org_position_idx on public.%1$s (org_id, position)', t);
    execute format('alter table public.%s enable row level security', t);

    execute format('revoke all on public.%s from anon', t);
    execute format('revoke insert, update, delete on public.%s from authenticated', t);
    execute format('grant select on public.%s to authenticated', t);
    execute format('grant insert (org_id, name, position, is_active) on public.%s to authenticated', t);
    execute format('grant update (name, position, is_active) on public.%s to authenticated', t);

    execute format($p$create policy "members can view masters" on public.%s
      for select to authenticated using (public.is_org_member(org_id))$p$, t);
    execute format($p$create policy "admins can add masters" on public.%s
      for insert to authenticated
      with check (public.my_role(org_id) = 'admin' and public.org_is_writable(org_id))$p$, t);
    execute format($p$create policy "admins can edit masters" on public.%s
      for update to authenticated
      using (public.my_role(org_id) = 'admin' and public.org_is_writable(org_id))
      with check (public.my_role(org_id) = 'admin' and public.org_is_writable(org_id))$p$, t);
  end loop;
end $$;

grant insert (is_won, is_lost, probability) on public.pipeline_stages to authenticated;
grant update (is_won, is_lost, probability) on public.pipeline_stages to authenticated;

-- ---------------------------------------------------------------------------
-- Default values for a workspace (safe to run more than once).
-- ---------------------------------------------------------------------------
create or replace function public.seed_default_masters(p_org uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.pipeline_stages (org_id, name, position, probability, is_won, is_lost)
  values
    (p_org, 'New Opportunity', 1, 10, false, false),
    (p_org, 'Contacted', 2, 25, false, false),
    (p_org, 'Proposal Sent', 3, 50, false, false),
    (p_org, 'Negotiation', 4, 75, false, false),
    (p_org, 'Won', 5, 100, true, false),
    (p_org, 'Lost', 6, 0, false, true)
  on conflict (org_id, lower(name)) do nothing;

  insert into public.lead_sources (org_id, name, position)
  select p_org, s.name, s.pos
  from unnest(array['Website', 'Referral', 'Walk-in', 'IndiaMART', 'JustDial', 'Cold call', 'Social media', 'Exhibition'])
       with ordinality as s(name, pos)
  on conflict (org_id, lower(name)) do nothing;

  insert into public.industries (org_id, name, position)
  select p_org, s.name, s.pos
  from unnest(array['Manufacturing', 'Distribution', 'Retail', 'Real estate', 'Education', 'Healthcare',
                    'Financial services', 'IT / Software', 'Construction', 'Other'])
       with ordinality as s(name, pos)
  on conflict (org_id, lower(name)) do nothing;

  insert into public.lost_reasons (org_id, name, position)
  select p_org, s.name, s.pos
  from unnest(array['Price too high', 'Went with a competitor', 'No budget', 'No requirement now',
                    'Not reachable', 'Other'])
       with ordinality as s(name, pos)
  on conflict (org_id, lower(name)) do nothing;

  insert into public.activity_outcomes (org_id, name, position)
  select p_org, s.name, s.pos
  from unnest(array['Interested', 'Call back later', 'Not reachable', 'Wrong number', 'Meeting fixed',
                    'Not interested'])
       with ordinality as s(name, pos)
  on conflict (org_id, lower(name)) do nothing;
  -- Products are business-specific: no defaults.
end;
$$;
revoke execute on function public.seed_default_masters(uuid) from public, anon, authenticated;

-- Existing workspaces get the defaults now.
select public.seed_default_masters(id) from public.organizations;

-- New workspaces get them on creation.
create or replace function public.seed_masters_on_org_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_default_masters(new.id);
  return new;
end;
$$;
revoke execute on function public.seed_masters_on_org_insert() from public, anon, authenticated;

create trigger organizations_seed_masters
  after insert on public.organizations
  for each row execute function public.seed_masters_on_org_insert();
