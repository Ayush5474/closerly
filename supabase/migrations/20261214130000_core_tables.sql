-- Phase 1: core multi-tenant tables.
-- Every business table carries org_id and has Row Level Security turned on (policies in the next migration).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- organizations (a workspace = one customer company)
-- ---------------------------------------------------------------------------
create table public.organizations (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(trim(name)) between 2 and 100),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  industry      text,
  team_size     text,
  currency      text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  timezone      text not null default 'Asia/Kolkata',
  plan          text not null default 'trial' check (plan in ('trial', 'starter', 'growth', 'pro')),
  status        text not null default 'trialing' check (status in ('trialing', 'active', 'expired')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  created_at    timestamptz not null default now()
);
comment on table public.organizations is 'A customer workspace. Trial and plan fields drive read-only mode.';

-- ---------------------------------------------------------------------------
-- profiles (one per auth user)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '',
  phone      text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- memberships (user <-> organization, with role and reporting manager)
-- ---------------------------------------------------------------------------
create table public.memberships (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizations (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  role           text not null check (role in ('admin', 'manager', 'executive')),
  manager_id     uuid references public.profiles (id) on delete set null,
  is_active      boolean not null default true,
  in_round_robin boolean not null default true,
  monthly_target numeric(14, 2) not null default 0 check (monthly_target >= 0),
  joined_at      timestamptz not null default now(),
  unique (org_id, user_id),
  check (manager_id is null or manager_id <> user_id)
);
create index memberships_user_idx on public.memberships (user_id);
create index memberships_manager_idx on public.memberships (org_id, manager_id);

-- ---------------------------------------------------------------------------
-- invitations (shareable link: /invite?token=...)
-- ---------------------------------------------------------------------------
create table public.invitations (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations (id) on delete cascade,
  email       text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role        text not null check (role in ('admin', 'manager', 'executive')),
  manager_id  uuid references public.profiles (id) on delete set null,
  token       text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  expires_at  timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index invitations_org_idx on public.invitations (org_id);

-- RLS on for every table (no policy = no access).
alter table public.organizations enable row level security;
alter table public.profiles      enable row level security;
alter table public.memberships   enable row level security;
alter table public.invitations   enable row level security;

-- ---------------------------------------------------------------------------
-- Create a profile automatically when someone signs up.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.updated_at current.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
