# Closerly — Progress Tracker

Last updated: 2026-12-14

## Phase tracker

| Phase | Name | Status | Branch / PR | Notes |
|---|---|---|---|---|
| 0 | Setup (Next.js static export, Tailwind, shadcn/ui, Supabase CLI, app shell) | Not started | — | |
| 1 | Auth, workspaces, roles, invites, trial | Not started | — | |
| 2 | Masters, prospects, leads | Not started | — | |
| 3 | Deals & pipeline | Not started | — | |
| 4 | Activities, My Day, notifications | Not started | — | |
| 5 | Field visits | Not started | — | |
| 6 | Dashboard & reports | Not started | — | |
| 7 | PWA, polish, GitHub Pages | Not started | — | |

Status values: Not started · Planned · In progress · In review (PR open) · Approved & merged

## How each phase works
1. Claude shares a short plan → Ayush replies "go".
2. Claude builds on branch `phase-N-short-name`, checks install / typecheck / lint / build / SQL tests.
3. Claude opens a Pull Request with Windows run steps and a UAT checklist.
4. Ayush tests locally → replies "approved" or reports bugs.
5. Claude merges to `main`, updates this file, then suggests the next phase.

## Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-12-14 | Product brief frozen in `docs/PROJECT_BRIEF.md`; changes only with Ayush's approval | Single source of truth |
| 2026-12-14 | Static export only (no API routes, server actions or middleware); business rules in Postgres (RLS, RPC, triggers) | App must run on GitHub Pages |

## Known issues
- None yet.

## Open questions
- The GitHub repo is currently **public**; the brief asks for private. Ayush to switch it to private in GitHub settings.
- Package manager: plan is npm (matches `npm run build` in the process). Confirm if you prefer pnpm.
- Hosted Supabase project and GitHub Pages URL: to be decided in Phase 7.
