# Closerly — Progress Tracker

Last updated: 2026-12-25 (Phase 7 in review)

## Phase tracker

| Phase | Name | Status | Branch / PR | Notes |
|---|---|---|---|---|
| 0 | Setup (Next.js static export, Tailwind, shadcn/ui, Supabase CLI, app shell) | Approved & merged | [PR #1](https://github.com/Ayush5474/closerly/pull/1) | Approved by Ayush on 2026-12-14 after testing on GitHub Pages |
| 1 | Auth, workspaces, roles, invites, trial | Approved & merged | [PR #2](https://github.com/Ayush5474/closerly/pull/2) | Approved by Ayush on 2026-12-15 after testing on GitHub Pages |
| 2 | Masters, prospects, leads | Approved & merged | [PR #3](https://github.com/Ayush5474/closerly/pull/3) | Approved by Ayush on 2026-12-18 after testing on GitHub Pages |
| 3 | Deals & pipeline | Approved & merged | [PR #4](https://github.com/Ayush5474/closerly/pull/4) | Approved by Ayush on 2026-12-18 after testing on GitHub Pages |
| 4 | Activities, My Day, notifications | Approved & merged | [PR #5](https://github.com/Ayush5474/closerly/pull/5) | Approved by Ayush on 2026-12-20 after testing on GitHub Pages |
| 5 | Field visits | Approved & merged | [PR #7](https://github.com/Ayush5474/closerly/pull/7) | Approved by Ayush on 2026-12-21 after testing on GitHub Pages |
| 6 | Dashboard & reports | Approved & merged | [PR #8](https://github.com/Ayush5474/closerly/pull/8) | Approved by Ayush on 2026-12-22 after testing on GitHub Pages |
| 7 | PWA, polish, GitHub Pages | In review (PR open) | `phase-7-pwa-polish` | Live on GitHub Pages for testing |

Status values: Not started · Planned · In progress · In review (PR open) · Approved & merged

## How each phase works
1. Claude shares a short plan → Ayush replies "go".
2. Claude builds on branch `phase-N-short-name`, checks install / typecheck / lint / build / SQL tests.
3. Claude opens a Pull Request; the branch is auto-published to GitHub Pages. Claude shares the live link and a UAT checklist.
4. Ayush tests in the browser → replies "approved" or reports bugs.
5. Claude merges to `main`, updates this file, then suggests the next phase.

## Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-12-14 | Product brief frozen in `docs/PROJECT_BRIEF.md`; changes only with Ayush's approval | Single source of truth |
| 2026-12-14 | Next.js 16.5 with `trailingSlash: true` and unoptimised images | GitHub Pages serves `/page/index.html`; image optimiser needs a server |
| 2026-12-14 | Supabase CLI 3.6 installed as an npm dev dependency (`npx supabase`), config in `supabase/config.jsonc` | No separate CLI install on Windows |
| 2026-12-14 | `npm run setup:env` writes `.env.local` from the running local Supabase | Avoids copy-paste mistakes with keys |
| 2026-12-14 | Brand colours applied as CSS variables from `src/config/brand.ts` | Keeps all branding in one file |
| 2026-12-14 | Phone nav: My Day, Leads, Pipeline, Activities + "More" sheet for the rest | Max 5 tabs fit on a phone |
| 2026-12-14 | Repo stays **public** (Ayush's choice; first task had asked for private) | Ayush's decision. Still never commit secrets |
| 2026-12-14 | Test on GitHub Pages instead of locally; deploy workflow moved forward from Phase 7. Later phases use a free hosted Supabase project | Ayush's request: keep it simple, no local setup |
| 2026-12-14 | Hosted Supabase project `closerly` (ref qvqhitmmhlvoghknqlou); migrations + seed pushed by GitHub Actions to that ref only | Ayush tests online; other Supabase projects untouched |
| 2026-12-14 | Team and invites changes go through RPC functions (no direct table writes) | Rules (admin only, no self-demotion, read-only after trial) live in Postgres |
| 2026-12-14 | Member emails come from `list_members()` (joins auth.users) instead of a new profiles.email column | Keeps the brief's data model unchanged |
| 2026-12-14 | An invite can optionally be locked to one email address | Prevents a forwarded link being used by someone else |
| 2026-12-14 | Workspace expiry is computed from trial_ends_at (no scheduled job) | Read-only starts exactly when the trial ends |
| 2026-12-15 | "Not interested" uses the Lost reasons master (one list) | Ayush agreed with the Phase 2 plan |
| 2026-12-15 | Duplicate phone (last 10 digits) or email is blocked per workspace; CSV import skips duplicates | Unique indexes in Postgres; Ayush agreed |
| 2026-12-15 | No delete for leads; close as Not interested instead | Keeps the full history; Ayush agreed |
| 2026-12-15 | Masters are switched off, never deleted | Old leads keep their values |
| 2026-12-15 | Managers also see unassigned leads, so they can assign them | Brief doesn't cover unassigned leads |
| 2026-12-15 | Executives always own leads they create; only admins/managers import and assign | Matches the role rules in the brief |
| 2026-12-15 | Each deploy puts the 5 demo accounts back to their seed roles (other members untouched) | The online demo admin had been changed to executive during Phase 1 testing, which hid all demo leads |
| 2026-12-18 | A lead can have more than one deal ("Add deal" on a converted lead) | Ayush said "go" on the Phase 3 plan |
| 2026-12-18 | Deals are never deleted; close them as Lost (reason required) | Same rule as leads; keeps history |
| 2026-12-18 | Won/Lost deals can be reopened; every stage change goes on the lead timeline | Mistakes can be fixed without losing history |
| 2026-12-18 | Deal visibility uses the same owner rules as leads; stage and owner change only through database functions | Rules live in Postgres |
| 2026-12-18 | On phones, press and hold a card to drag it; tapping opens the deal with a Stage picker | Normal swipes still scroll the board |
| 2026-12-19 | Overdue reminders are created when the bell refreshes (every minute while the app is open) instead of a separate database job | Notifications are in-app only, so this gives the same result with nothing extra to run or pay for |
| 2026-12-19 | No notifications for CSV imports or demo data | Would flood the bell |
| 2026-12-19 | Executives plan activities only for themselves; admins/managers can plan for their team; activities are never deleted | Ayush said "go" on the Phase 4 plan |
| 2026-12-19 | My Day progress = activities due today plus anything logged done today | Quick-logged calls count towards the day |
| 2026-12-20 | Home page Supabase check trims the URL and treats any server answer as reachable (PR #6) | Ayush saw "not reachable"; server answered fine from GitHub, likely a network block on his side |
| 2026-12-20 | Visit photos: compressed in the browser (max 1280 px JPEG), private bucket `visit-photos`, path org/visit/file; view = can see the visit, upload = visit owner | Ayush said "go" on the Phase 5 plan |
| 2026-12-20 | Check-in time comes from the server; check-in time/GPS never editable; plan can't change after check-in; only the visit owner checks in/out | Keeps field data honest |
| 2026-12-20 | Missed = planned before today and never checked in; no delete, no expense approval | Ayush said "go" on the Phase 5 plan |
| 2026-12-21 | Reports: leads by source/status, won & lost deals (+ lost reasons), activities per person, field visits per person; each with date range, person filter and CSV | Ayush confirmed the 4 reports and said "go" |
| 2026-12-21 | Executives get Reports with their own data only; Dashboard stays for admin and manager | Ayush's decision |
| 2026-12-21 | Dashboard and reports are Postgres functions that run as the caller, so row level security decides what is counted | Same rules as the rest of the app, nothing new to secure |
| 2026-12-21 | A manager's monthly target counts their team's wins; the team total adds executives' targets so nothing is counted twice | Avoids a double count when both manager and executives have targets |
| 2026-12-21 | Charts are simple CSS bars, no chart library | Keeps the app fast on phones |
| 2026-12-25 | Service worker: pages always from the network (offline screen when there is none); only built files and icons are cached; Supabase data is never cached | Simple and safe: nobody sees stale or someone else's data |
| 2026-12-25 | New version shows a "Refresh" bar; the page never reloads on its own | Never lose what someone is typing |
| 2026-12-25 | Login/sign-up buttons stay disabled until the page's scripts load, and the forms no longer wait for the address bar values | Stops a too-early tap putting the password in the address; removes a layout jump (Lighthouse login: 95/100/100/100) |
| 2026-12-14 | Static export only (no API routes, server actions or middleware); business rules in Postgres (RLS, RPC, triggers) | App must run on GitHub Pages |

## Known issues
- None open. Home page shows "Supabase: not connected yet" until the hosted Supabase project is added in Phase 1 (expected).

## Open questions
- Some Indian networks (often Jio/Airtel mobile) block supabase.co, so the app can't log in there. Optional fix ready: a free Cloudflare Worker proxy (`cloudflare/supabase-proxy.js` on branch `supabase-proxy`). Waiting on Ayush if he wants it.
- Supabase access token used by GitHub Actions expires around 2027-03-14 (90 days). Renew it before then.
- Hosted Supabase project: Ayush creates a free one at the start of Phase 1 (Claude will give exact clicks).
