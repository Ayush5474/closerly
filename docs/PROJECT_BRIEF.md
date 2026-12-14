# Closerly — Project Brief

## Product
Closerly is a multi-tenant, web-based Sales CRM (SaaS) for small and mid-size sales teams, especially
teams with field sales executives. First market: Indian SMBs; built so it can go global later.
Any company can sign up, create a workspace, get a 14-day free trial (no card), invite its team and
manage prospects, leads, deals, follow-ups, daily work and field visits in one place.
Core promise: "Every lead followed up, every visit recorded, every rep's day planned."
"Closerly" is a working name; keep all branding in one file so it can be renamed.

## Current stage
TEST ON GITHUB PAGES. No payment gateway, no Vercel. (Changed 2026-12-14 at Ayush's request:
Ayush tests each phase in the browser on GitHub Pages instead of running it locally.)
- Database/auth: Supabase, a free hosted Supabase project (the Supabase CLI stays available for
  developers who want to run it locally).
- Code hosted on GitHub (public repo). Every push to main or a phase-* branch is deployed to
  GitHub Pages (static hosting), so the app MUST work as a static export.
- Billing: plan + trial fields and a placeholder Billing page only.

## Tech stack (don't change without asking me)
- Next.js (App Router) + TypeScript, output: 'export' (static), basePath from env for GitHub Pages
- Tailwind CSS + shadcn/ui, lucide-react icons
- Supabase JS client (auth, Postgres, storage). All business rules live in Postgres:
  Row Level Security (RLS), SQL functions (RPC) and triggers. NO Next.js API routes, NO server
  actions, NO middleware (they don't work on static hosting).
- TanStack Query, react-hook-form + zod, dnd-kit (pipeline board), Recharts, PapaParse (CSV), date-fns
- PWA: manifest + simple service worker so reps can install it on their phones

## Hard rules
1. Static-export safe: no dynamic route segments like /leads/[id]; use query params (/app/lead?id=...).
2. Multi-tenant security: every business table has org_id and RLS ON. A user can only read/write rows
   of organizations they're an active member of. Prove this with SQL tests.
3. All schema changes are migrations in supabase/migrations. supabase/seed.sql has demo data
   (1 org, 1 admin, 1 manager, 3 executives, 40 leads, deals, activities, visits) with known logins.
4. Branding (name, colours, logo) in src/config/brand.ts only.
5. Mobile-first: bottom navigation on mobile, sidebar on desktop.
6. Clean TypeScript, types generated from the database, small components, src/features/<module>.
7. Money as numeric with org currency (default INR); dates stored UTC, shown in org timezone
   (default Asia/Kolkata).

## Roles
- Admin: everything in the workspace — users, settings, masters, all data, billing page.
- Manager: own data + data of executives reporting to them; can assign/reassign.
- Executive: only leads/deals/activities/visits assigned to them.
(Platform-owner panel for me is out of scope for now.)

## Data model (first version)
- organizations: id, name, slug, industry, team_size, currency, timezone,
  plan ('trial'|'starter'|'growth'|'pro'), status ('trialing'|'active'|'expired'), trial_ends_at, created_at
- profiles: id (= auth.users.id), full_name, phone, avatar_url
- memberships: org_id, user_id, role ('admin'|'manager'|'executive'), manager_id, is_active,
  in_round_robin, monthly_target, joined_at
- invitations: org_id, email, role, manager_id, token, expires_at, accepted_at, created_by
- Masters (per org, admin-editable): lead_sources, industries, products,
  pipeline_stages (name, position, is_won, is_lost, probability), lost_reasons, activity_outcomes
- leads: org_id, owner_id, status ('prospect'|'new'|'contacted'|'qualified'|'not_interested'|'converted'),
  name, company, phone, email, city, state, source_id, industry_id, product_ids, tags text[],
  estimated_value, notes, created_by, created_at, updated_at
- deals: org_id, lead_id, owner_id, title, value, stage_id, expected_close_date, won_at, lost_at,
  lost_reason_id, created_at
- activities: org_id, type ('call'|'whatsapp'|'email'|'meeting'|'demo'|'task'), lead_id, deal_id,
  owner_id, title, due_at, completed_at, outcome_id, notes, call_direction ('incoming'|'outgoing'),
  call_duration_sec
- field_visits: org_id, lead_id, deal_id, owner_id, planned_at, purpose, check_in_at, check_in_lat,
  check_in_lng, check_in_accuracy_m, check_out_at, outcome, mom, next_step, expense_amount,
  expense_note, photo_url
- notifications: org_id, user_id, type, title, body, link, read_at, created_at
- lead_events: org_id, lead_id, actor_id, event_type, data jsonb, created_at (powers the timeline)
- round_robin_state: org_id, last_user_id

## Key business rules
- Sign-up -> create workspace -> user becomes admin; trial_ends_at = now() + 14 days; default masters
  seeded (stages: New Opportunity, Contacted, Proposal Sent, Negotiation, Won, Lost; common sources).
- Trial banner shows days left. After expiry the workspace is read-only (enforced in the database,
  not only the UI) with a link to Billing.
- Invites without email: admin creates an invite and copies a link (/invite?token=...); invitee signs
  up/logs in and the app calls RPC accept_invitation(token).
- Lead assignment: manual or automatic round-robin among active members with in_round_robin = true
  (Postgres function, used on create and CSV import).
- Prospects are leads with status 'prospect'. "Interested" -> 'new'; "Not interested" closes with a reason.
- "Convert to opportunity" creates a deal in the first stage; lead becomes 'converted'.
- Every important change writes a lead_events row so the lead profile shows a full timeline.
- Overdue = due_at in the past and completed_at null; shown on My Day and Dashboard, creates notifications.
- Field visit check-in captures browser GPS + time; if location is unavailable, record that clearly.

## Screens
/login, /signup, /onboarding, /invite
/app/my-day (executive home): today's follow-ups, overdue, planned visits, quick log call, progress bar
/app/dashboard (admin/manager home): total leads, new today, active deals, won revenue, target progress,
  stage breakdown, team activity
/app/leads (tabs Prospects | Leads, filters, search, bulk assign, CSV import) and /app/lead?id=
  (profile, timeline, activities, visits, deals, notes, reassign, convert)
/app/pipeline: drag-and-drop deal board by stage with totals
/app/activities: Today / Upcoming / Overdue / Completed + Call Log
/app/visits: plan, check-in/out, outcome, MOM, expense, photo
/app/notifications, /app/team, /app/reports
/app/settings: workspace, masters, billing placeholder

## Out of scope for now
Payments, Vercel, email sending, WhatsApp API, telephony, AI features, multi-language, native apps,
platform-owner panel. Structure the code so these can be added later.
