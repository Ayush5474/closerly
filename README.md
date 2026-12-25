# Closerly

Closerly is a multi-tenant, web-based Sales CRM for small and mid-size sales teams, especially teams with field sales executives. Companies sign up, get a 14-day free trial, invite their team, and manage prospects, leads, deals, follow-ups, daily work and field visits in one place. Its promise: *every lead followed up, every visit recorded, every rep's day planned.* It is built with Next.js (static export) and Supabase, starting with Indian SMBs and designed to go global later.

- Product brief: [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md)
- Progress and decisions: [docs/PROGRESS.md](docs/PROGRESS.md)

## Test it online

**Live site: <https://ayush5474.github.io/closerly/>**

Every push to `main` or to a `phase-*` branch is built and published there automatically (takes about 2 minutes). You only need a browser.

### Demo logins

Password for all: `Closerly@123`

| Email | Role |
|---|---|
| `admin@closerly.test` | Admin of **Demo Traders** (trial active) and of **Expired Co** (trial ended, read-only) |
| `manager@closerly.test` | Manager in Demo Traders |
| `esha@closerly.test`, `eric@closerly.test`, `ekta@closerly.test` | Executives reporting to the manager |

Demo Traders has 40 demo leads spread across the 3 executives. These are fake accounts for testing. Anyone with the link can use them, so don't put real customer data in Demo Traders.

### What each push does (Actions tab → "Deploy to GitHub Pages")

1. **Database security tests**: 206 SQL tests on a throwaway database (Org A can never see Org B, roles, lead, deal, activity and visit visibility, check-in/out rules, private visit photos, duplicates, round-robin, import, convert to deal, won/lost, notifications, overdue reminders, read-only after trial, dashboard and reports show only what each role may see).
2. **Apply database changes online**: new files in `supabase/migrations` + demo data go to the Closerly Supabase project only.
3. **Build site** and **Publish to GitHub Pages**.
4. **Check demo login works online**.

**Publish by hand from the Actions tab:** open the repo, click **Actions**, click **Deploy to GitHub Pages** on the left, click **Run workflow**, pick the branch, and click the green **Run workflow** button. When the run shows a green tick, the site is updated.

**One-time setup** (for reference):
1. Repo **Settings** → **Pages** → **Source**: **GitHub Actions**.
2. Repo **Settings** → **Environments** → **github-pages** → under **Deployment branches and tags**, click **Add deployment branch or tag rule**, type `phase-*`, and click **Add rule**. This lets phase branches publish for testing before they are merged.

## Install it on a phone

Closerly can be installed like an app (it's a PWA):
- **Android (Chrome):** open the live site, log in, and tap **Install app** on My Day (or Chrome menu ⋮ → **Install app**).
- **iPhone (Safari):** tap **Share** → **Add to Home Screen**.

It then opens full screen from the home screen. Without internet it shows a "You're offline" screen instead of a browser error. After a new version is published, a **New version available → Refresh** bar appears.

## Looking after it (handover)

| What | Where | When |
|---|---|---|
| **Supabase access token** used by GitHub Actions to update the database | Supabase → Account → Access Tokens: create a new token, then GitHub repo → Settings → Secrets and variables → Actions → **Secrets** → `SUPABASE_ACCESS_TOKEN` → Update | Expires around **14 March 2027**. Renew before then, or deploys stop at "Apply database changes online". |
| Database password | Secret `SUPABASE_DB_PASSWORD` | Only if you reset it in Supabase |
| Supabase address and public key | GitHub → Settings → Secrets and variables → Actions → **Variables** (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_PROJECT_REF`) | Only if you move to another Supabase project |
| Name, colours, logo | `src/config/brand.ts` and `public/logo.svg` (phone icons in `public/icons/`) | Any time |
| Demo accounts | `supabase/seed.sql`. Every deploy resets their roles | Remove before real customers use the same Supabase project |

**Known limit:** some Indian networks (often Jio/Airtel mobile data) block `supabase.co`, so the app can't log in there. A free Cloudflare Worker can route around it; the code is in `cloudflare/supabase-proxy.js` on the `supabase-proxy` branch (not switched on).

**Free plan note:** a free Supabase project pauses after about a week without use. Open the Supabase dashboard and click **Restore** if the site says it can't reach the server after a quiet period.

---

## Optional: run it on your own computer (Windows)

You don't need this to test. It's for running the app locally. You do steps 1 to 4 **once**. After that, "Daily use" below is all you need.

All commands go in **PowerShell**. To open it: press the **Windows key**, type `PowerShell`, press **Enter**.

### 1. Install Node.js (runs the app)

1. Go to <https://nodejs.org> and click the **LTS** download button (version 22 or newer).
2. Run the `.msi` file and click **Next** on every screen (keep the defaults).
3. Close PowerShell and open a new one, then check:
   ```powershell
   node -v
   npm -v
   ```
   You should see version numbers, for example `v24.x.x` and `11.x.x`.

### 2. Install Git (downloads the code)

1. Go to <https://git-scm.com/download/win> and download **Git for Windows** (64-bit installer).
2. Run it and keep all defaults (click **Next** until **Install**).
3. In a new PowerShell window:
   ```powershell
   git --version
   ```
4. Tell Git who you are (once):
   ```powershell
   git config --global user.name "Ayush Gunjal"
   git config --global user.email "you@example.com"
   ```
   Use the email linked to your GitHub account.

### 3. Install Docker Desktop (runs the local database)

Supabase runs on your laptop inside Docker.

1. Go to <https://www.docker.com/products/docker-desktop/> and click **Download for Windows**.
2. Run the installer. When asked, keep **Use WSL 2 instead of Hyper-V** ticked.
3. Restart the laptop if it asks.
4. Open **Docker Desktop** from the Start menu. Accept the terms. You can skip sign-in.
5. Wait until the bottom-left corner says **Engine running** (green).
   - If it asks you to update WSL, open PowerShell and run `wsl --update`, then reopen Docker Desktop.
6. Check in PowerShell:
   ```powershell
   docker --version
   ```

> Docker Desktop must be **open** whenever you work on Closerly. It uses a few GB of memory.

### 4. Get the code and install

```powershell
cd $HOME\Documents
git clone https://github.com/Ayush5474/closerly.git
cd closerly
npm install
```

`npm install` downloads all libraries, **including the Supabase CLI**, so you don't install Supabase separately. It takes a few minutes the first time.

### 5. Start the local database (Supabase)

With Docker Desktop open:

```powershell
npm run db:start
```

The first time, this downloads the Supabase images (several minutes). When it finishes it prints the local URLs and keys.

Then create your `.env.local` file automatically:

```powershell
npm run setup:env
```

This reads the local Supabase URL and the public **anon** key and writes them into `.env.local`. That file stays on your laptop: it is gitignored and never goes to GitHub.

> Prefer doing it by hand? Run `Copy-Item .env.example .env.local`, then `notepad .env.local`, and paste the `API_URL` and `ANON_KEY` values from `npm run db:status`. Never use the `service_role` or `secret` key in this file.

### 6. Run the app

```powershell
npm run dev
```

Open <http://localhost:3000> in Chrome. The home page shows **Supabase: connected** with a green dot when everything works.

Press **Ctrl + C** in PowerShell to stop the app.

### Check phone layout on your laptop

1. In Chrome, press **F12** to open DevTools.
2. Press **Ctrl + Shift + M** (device toolbar).
3. Pick a phone at the top, for example **iPhone 12 Pro** or **Pixel 7**.

You should see the bottom navigation bar instead of the sidebar.

---

## Daily use

```powershell
cd $HOME\Documents\closerly
git pull
npm install          # only needed if libraries changed
npm run db:start     # Docker Desktop must be open
npm run dev          # open http://localhost:3000
```

When you're done: **Ctrl + C**, then `npm run db:stop` to free memory.

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app at http://localhost:3000 (reloads as code changes) |
| `npm run build` | Builds the static website into the `out` folder |
| `npm run preview` | Serves the built `out` folder at http://localhost:3000 (run `npm run build` first) |
| `npm run check` | Typecheck + lint + build in one go |
| `npm run db:start` / `db:stop` | Starts / stops local Supabase |
| `npm run db:status` | Shows local Supabase URLs and keys |
| `npm run db:reset` | Wipes the local database and re-runs migrations + demo data |
| `npm run db:types` | Regenerates TypeScript types from the database |
| `npm run setup:env` | Writes `.env.local` from local Supabase |

**Supabase Studio** (a web admin panel for your local database): <http://127.0.0.1:54323>
**Mailpit** (catches emails like password resets locally): <http://127.0.0.1:54324>

## Troubleshooting

- **`npm run db:start` says it cannot connect to Docker:** open Docker Desktop and wait for **Engine running**.
- **Home page says "Supabase: not set up":** run `npm run setup:env`, then stop (`Ctrl + C`) and restart `npm run dev`.
- **Home page says "not reachable":** Supabase isn't running. Run `npm run db:start`.
- **Port 3000 already in use:** close the other PowerShell window running the app, or run `npm run dev -- -p 3001`.
- **PowerShell says "running scripts is disabled":** run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, type `Y`, and try again.

---

## How the code is organised

```
src/
  app/                 Pages (Next.js App Router). Static export, no dynamic [id] folders.
    (public)/          Home, login, signup, onboarding, invite
    app/               Logged-in app: my-day, dashboard, leads, lead?id=, pipeline, ...
  components/
    ui/                shadcn/ui building blocks (button, card, sheet, ...)
    layout/            App shell: sidebar (desktop), bottom nav (phone), top bar
    providers/         TanStack Query provider
  config/
    brand.ts           Name, colours, logo. Rename the product here only.
    navigation.ts      Menu items
  features/<module>/   Module code: auth, leads, deals, activities, visits, reports, pwa, ...
  lib/
    env.ts             Reads public settings from .env.local
    supabase/client.ts The single Supabase client (anon key only)
  types/database.ts    Generated database types (npm run db:types)
scripts/
  sw-template.js       Service worker (offline screen, update check). Written to out/sw.js on build
supabase/
  config.jsonc         Local Supabase settings
  migrations/          Database changes, one SQL file each (from Phase 1)
  seed.sql             Demo data
docs/                  Brief and progress tracker
```

**Rules that keep it working on GitHub Pages:** no API routes, no server actions, no middleware, no dynamic route folders. Every business rule lives in Postgres (Row Level Security, SQL functions and triggers). Pages read IDs from the address bar, like `/app/lead?id=123`.
