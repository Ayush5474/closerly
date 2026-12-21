-- Demo data. Runs on `npx supabase db reset` (local) and `supabase db push --include-seed` (online).
-- Safe to run more than once: fixed ids + ON CONFLICT.
-- Each run also puts the 5 demo accounts back to their roles below, so test steps always match
-- (role changes made while testing are undone on the next deploy; other members are not touched).
--
-- Demo logins (password for all: Closerly@123)
--   admin@closerly.test     Asha Admin      admin of "Demo Traders" and of "Expired Co" (trial ended)
--   manager@closerly.test   Manoj Manager   manager in "Demo Traders"
--   esha@closerly.test      Esha Executive  executive, reports to Manoj
--   eric@closerly.test      Eric Executive  executive, reports to Manoj
--   ekta@closerly.test      Ekta Executive  executive, reports to Manoj

-- ---------------------------------------------------------------------------
-- Users (auth.users + auth.identities). The profile is created by the sign-up trigger.
-- ---------------------------------------------------------------------------
with demo_users (id, email, full_name) as (
  values
    ('00000000-0000-4000-a000-000000000001'::uuid, 'admin@closerly.test',   'Asha Admin'),
    ('00000000-0000-4000-a000-000000000002'::uuid, 'manager@closerly.test', 'Manoj Manager'),
    ('00000000-0000-4000-a000-000000000003'::uuid, 'esha@closerly.test',    'Esha Executive'),
    ('00000000-0000-4000-a000-000000000004'::uuid, 'eric@closerly.test',    'Eric Executive'),
    ('00000000-0000-4000-a000-000000000005'::uuid, 'ekta@closerly.test',    'Ekta Executive')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('Closerly@123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', full_name),
  now(), now(), '', '', '', ''
from demo_users
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id::text like '00000000-0000-4000-a000-%'
on conflict (provider_id, provider) do nothing;

-- Make sure profiles exist even if the trigger was added after the users.
insert into public.profiles (id, full_name)
select u.id, u.raw_user_meta_data ->> 'full_name'
from auth.users u
where u.id::text like '00000000-0000-4000-a000-%'
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Workspaces
-- ---------------------------------------------------------------------------
insert into public.organizations (id, name, slug, industry, team_size, plan, status, trial_ends_at)
values
  ('00000000-0000-4000-b000-000000000001', 'Demo Traders', 'demo-traders', 'Distribution', '11-50',
   'trial', 'trialing', now() + interval '10 days'),
  ('00000000-0000-4000-b000-000000000002', 'Expired Co', 'expired-co', 'Manufacturing', '1-10',
   'trial', 'trialing', now() - interval '1 day')
on conflict (id) do nothing;

insert into public.memberships (org_id, user_id, role, manager_id, in_round_robin, monthly_target)
values
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000001', 'admin',     null, false, 0),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002', 'manager',   '00000000-0000-4000-a000-000000000001', false, 1500000),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000003', 'executive', '00000000-0000-4000-a000-000000000002', true,  500000),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000004', 'executive', '00000000-0000-4000-a000-000000000002', true,  500000),
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000005', 'executive', '00000000-0000-4000-a000-000000000002', true,  500000),
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000001', 'admin',     null, false, 0)
on conflict (org_id, user_id) do update
  set role = excluded.role, manager_id = excluded.manager_id,
      in_round_robin = excluded.in_round_robin, is_active = true;

-- ---------------------------------------------------------------------------
-- Phase 2: products and 40 demo leads in Demo Traders
-- (masters like sources and stages are created automatically with each workspace)
-- ---------------------------------------------------------------------------
insert into public.products (org_id, name, position)
values
  ('00000000-0000-4000-b000-000000000001', 'Steel pipes', 1),
  ('00000000-0000-4000-b000-000000000001', 'Water pumps', 2),
  ('00000000-0000-4000-b000-000000000001', 'Electrical panels', 3),
  ('00000000-0000-4000-b000-000000000001', 'Annual maintenance', 4)
on conflict (org_id, lower(name)) do nothing;

do $$
declare
  v_org constant uuid := '00000000-0000-4000-b000-000000000001';
  v_first text[] := array['Rahul', 'Priya', 'Amit', 'Sneha', 'Vikram', 'Anjali', 'Suresh', 'Kavita', 'Rohan', 'Neha'];
  v_last  text[] := array['Sharma', 'Patel', 'Iyer', 'Reddy', 'Gupta', 'Nair', 'Joshi', 'Mehta'];
  v_co    text[] := array['Traders', 'Industries', 'Enterprises', 'Agencies', 'Engineering', 'Steels', 'Pharma', 'Foods'];
  v_city  text[] := array['Pune', 'Mumbai', 'Nashik', 'Ahmedabad', 'Bengaluru', 'Hyderabad', 'Chennai', 'Indore'];
  v_state text[] := array['Maharashtra', 'Maharashtra', 'Maharashtra', 'Gujarat', 'Karnataka', 'Telangana', 'Tamil Nadu', 'Madhya Pradesh'];
  v_owner uuid[] := array['00000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000004',
                          '00000000-0000-4000-a000-000000000005']::uuid[];
  v_status text[] := array['prospect', 'prospect', 'new', 'new', 'contacted', 'qualified', 'new', 'not_interested'];
  v_sources uuid[];
  v_industries uuid[];
  v_products uuid[];
  v_reason uuid;
  i int;
  v_st text;
begin
  if exists (select 1 from public.leads where org_id = v_org) then
    return;  -- already seeded
  end if;
  select array_agg(id order by position) into v_sources from public.lead_sources where org_id = v_org;
  select array_agg(id order by position) into v_industries from public.industries where org_id = v_org;
  select array_agg(id order by position) into v_products from public.products where org_id = v_org;
  select id into v_reason from public.lost_reasons where org_id = v_org order by position limit 1;

  for i in 1..40 loop
    v_st := v_status[1 + (i % 8)];
    insert into public.leads (id, org_id, owner_id, status, name, company, phone, email, city, state,
                              source_id, industry_id, product_ids, tags, estimated_value, notes,
                              lost_reason_id, created_by, created_at)
    values (
      md5('closerly-demo-lead-' || i)::uuid,
      v_org,
      v_owner[1 + (i % 3)],
      v_st,
      v_first[1 + (i % 10)] || ' ' || v_last[1 + ((i * 3) % 8)],
      v_last[1 + ((i * 3) % 8)] || ' ' || v_co[1 + (i % 8)],
      '+91 98' || lpad((10000000 + i * 7919)::text, 8, '0'),
      'contact' || i || '@example.com',
      v_city[1 + (i % 8)],
      v_state[1 + (i % 8)],
      v_sources[1 + (i % array_length(v_sources, 1))],
      v_industries[1 + (i % 4)],
      array[v_products[1 + (i % 4)]],
      case when i % 5 = 0 then array['hot'] when i % 7 = 0 then array['repeat customer'] else '{}' end,
      (25 + (i * 37) % 475) * 1000,
      case when i % 4 = 0 then 'Asked for a quotation by next week.' end,
      case when v_st = 'not_interested' then v_reason end,
      '00000000-0000-4000-a000-000000000002',
      now() - make_interval(days => (i * 13) % 45, hours => i % 9)
    );
  end loop;

  -- The timeline "created" rows should show the same date as the lead.
  update public.lead_events e set created_at = l.created_at
  from public.leads l where l.id = e.lead_id and l.org_id = v_org;
end $$;

-- ---------------------------------------------------------------------------
-- Phase 3: 12 demo deals across the pipeline (2 per stage) in Demo Traders
-- ---------------------------------------------------------------------------
do $$
declare
  v_org constant uuid := '00000000-0000-4000-b000-000000000001';
  v_stages uuid[];
  v_reason uuid;
  v_lead record;
  k int := 0;
  v_stage uuid;
begin
  if exists (select 1 from public.deals where org_id = v_org) then
    return;  -- already seeded
  end if;
  select array_agg(id order by position) into v_stages from public.pipeline_stages where org_id = v_org and is_active;
  select id into v_reason from public.lost_reasons where org_id = v_org order by position limit 1;

  for v_lead in
    select l.* from public.leads l
    where l.org_id = v_org and l.status in ('contacted', 'qualified', 'new')
    order by l.status desc, l.created_at
    limit 12
  loop
    k := k + 1;
    v_stage := v_stages[1 + ((k - 1) % array_length(v_stages, 1))];
    update public.leads set status = 'converted' where id = v_lead.id;
    insert into public.deals (id, org_id, lead_id, owner_id, title, value, stage_id, expected_close_date,
                              won_at, lost_at, lost_reason_id, created_by, created_at)
    select md5('closerly-demo-deal-' || k)::uuid, v_org, v_lead.id, v_lead.owner_id,
           coalesce(v_lead.company, v_lead.name) || ' - ' || (array['Supply order', 'Annual contract', 'Pump upgrade'])[1 + k % 3],
           coalesce(v_lead.estimated_value, 100000),
           s.id,
           current_date + (k * 5 % 40),
           case when s.is_won then now() - make_interval(days => k) end,
           case when s.is_lost then now() - make_interval(days => k) end,
           case when s.is_lost then v_reason end,
           '00000000-0000-4000-a000-000000000002',
           now() - make_interval(days => k * 2)
    from public.pipeline_stages s where s.id = v_stage;
  end loop;

  update public.lead_events e set created_at = d.created_at
  from public.deals d
  where e.event_type = 'deal_created' and (e.data ->> 'deal_id')::uuid = d.id and d.org_id = v_org;
end $$;

-- ---------------------------------------------------------------------------
-- Phase 4: demo activities (overdue, today, upcoming and a call log) in Demo Traders.
-- Times are relative to when the seed first runs, so later on more of them become overdue.
-- ---------------------------------------------------------------------------
do $$
declare
  v_org constant uuid := '00000000-0000-4000-b000-000000000001';
  v_types text[] := array['call', 'whatsapp', 'meeting', 'email', 'demo', 'task'];
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_outcomes uuid[];
  v_lead record;
  k int;
  v_type text;
begin
  if exists (select 1 from public.activities where org_id = v_org) then
    return;  -- already seeded
  end if;
  select array_agg(id order by position) into v_outcomes from public.activity_outcomes where org_id = v_org;

  for v_lead in
    -- rn numbers each executive's leads, so everyone gets a mix of overdue, today, upcoming and done.
    select l.*, row_number() over (partition by l.owner_id order by l.created_at)::int as rn
    from public.leads l
    where l.org_id = v_org and l.status not in ('not_interested') and l.owner_id is not null
    order by rn, l.created_at
    limit 30
  loop
    k := v_lead.rn;
    v_type := v_types[1 + (k % 6)];
    if k % 5 = 0 or k % 5 = 4 then
      -- Done: a call log entry
      insert into public.activities (org_id, type, lead_id, owner_id, title, completed_at, outcome_id, notes,
                                     call_direction, call_duration_sec, created_by, created_at)
      values (v_org, 'call', v_lead.id, v_lead.owner_id, 'Call with ' || v_lead.name,
              now() - make_interval(hours => k * 3), v_outcomes[1 + (k % array_length(v_outcomes, 1))],
              case when k % 2 = 0 then 'Discussed pricing, sending quote.' end,
              case when k % 3 = 0 then 'incoming' else 'outgoing' end, 60 + (k * 47) % 600,
              v_lead.owner_id, now() - make_interval(hours => k * 3));
    else
      insert into public.activities (org_id, type, lead_id, owner_id, title, due_at, notes, created_by, created_at)
      values (v_org, v_type, v_lead.id, v_lead.owner_id,
              case v_type
                when 'call' then 'Follow-up call with ' || v_lead.name
                when 'whatsapp' then 'Send catalogue on WhatsApp to ' || v_lead.name
                when 'meeting' then 'Meeting at ' || coalesce(v_lead.company, v_lead.name)
                when 'email' then 'Email quotation to ' || v_lead.name
                when 'demo' then 'Product demo for ' || coalesce(v_lead.company, v_lead.name)
                else 'Prepare proposal for ' || coalesce(v_lead.company, v_lead.name)
              end,
              case k % 5
                when 1 then now() - make_interval(days => 1 + k % 3, hours => k % 5)   -- overdue
                when 2 then v_today + make_interval(hours => 17 + k % 3)              -- later today
                else v_today + make_interval(days => 1 + k % 6, hours => 11)          -- upcoming
              end,
              null, v_lead.owner_id, now() - make_interval(days => 3));
    end if;
  end loop;

  update public.lead_events e set created_at = a.created_at
  from public.activities a
  where e.event_type in ('activity_logged', 'activity_planned') and (e.data ->> 'activity_id')::uuid = a.id
    and a.org_id = v_org;
end $$;

-- ---------------------------------------------------------------------------
-- Phase 5: demo field visits in Demo Traders. For each executive: one later today, one upcoming,
-- one completed (with GPS, MOM and expense), one completed without location, and one missed.
-- ---------------------------------------------------------------------------
do $$
declare
  v_org constant uuid := '00000000-0000-4000-b000-000000000001';
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_lead record;
  v_in timestamptz;
begin
  if exists (select 1 from public.field_visits where org_id = v_org) then
    return;  -- already seeded
  end if;

  for v_lead in
    select l.*, row_number() over (partition by l.owner_id order by l.created_at desc)::int as rn
    from public.leads l
    where l.org_id = v_org and l.status not in ('not_interested', 'prospect') and l.owner_id is not null
    order by rn
    limit 15
  loop
    case v_lead.rn
      when 1 then
        insert into public.field_visits (org_id, lead_id, owner_id, planned_at, purpose, created_by)
        values (v_org, v_lead.id, v_lead.owner_id,
                least(v_today + interval '23 hours 50 minutes', greatest(v_today + interval '18 hours', now() + interval '30 minutes')),
                'Show samples to ' || coalesce(v_lead.company, v_lead.name), v_lead.owner_id);
      when 2 then
        insert into public.field_visits (org_id, lead_id, owner_id, planned_at, purpose, created_by)
        values (v_org, v_lead.id, v_lead.owner_id, v_today + interval '2 days 11 hours',
                'Site survey', '00000000-0000-4000-a000-000000000002');
      when 3, 4 then
        v_in := v_today - make_interval(days => v_lead.rn - 1) + interval '11 hours 5 minutes';
        insert into public.field_visits (org_id, lead_id, owner_id, planned_at, purpose, created_by)
        values (v_org, v_lead.id, v_lead.owner_id, v_today - make_interval(days => v_lead.rn - 1) + interval '11 hours',
                'Price negotiation', v_lead.owner_id);
        update public.field_visits
        set check_in_at = v_in,
            check_in_lat = case when v_lead.rn = 3 then 18.5204 + (random() - 0.5) / 50 end,
            check_in_lng = case when v_lead.rn = 3 then 73.8567 + (random() - 0.5) / 50 end,
            check_in_accuracy_m = case when v_lead.rn = 3 then 12 + round((random() * 30)::numeric) end,
            check_in_location_status = case when v_lead.rn = 3 then 'ok' else 'denied' end,
            check_out_at = v_in + interval '42 minutes',
            outcome = case when v_lead.rn = 3 then 'Agreed on price, waiting for PO' else 'Owner not available, met purchase manager' end,
            mom = case when v_lead.rn = 3 then E'- Discussed bulk discount of 5%\n- Delivery in 2 weeks\n- They will share PO by Friday' end,
            next_step = case when v_lead.rn = 3 then 'Follow up for PO on Friday' else 'Visit again next week' end,
            expense_amount = case when v_lead.rn = 3 then 350 else 120 end,
            expense_note = case when v_lead.rn = 3 then 'Auto fare + parking' else 'Bus fare' end
        where lead_id = v_lead.id and org_id = v_org and check_in_at is null;
      else
        insert into public.field_visits (org_id, lead_id, owner_id, planned_at, purpose, created_by)
        values (v_org, v_lead.id, v_lead.owner_id, v_today - interval '1 day' + interval '15 hours',
                'Collect cheque', v_lead.owner_id);
    end case;
  end loop;

  update public.lead_events e set created_at = v.created_at
  from public.field_visits v
  where e.event_type = 'visit_planned' and (e.data ->> 'visit_id')::uuid = v.id and v.org_id = v_org;
end $$;
