# Features

Each product module gets its own folder here (brief, hard rule 6):

```
src/features/<module>/
  components/   UI pieces used only by this module
  hooks/        TanStack Query hooks that call Supabase (queries + RPCs)
  schemas.ts    zod schemas for forms
  types.ts      types derived from src/types/database.ts
```

Planned modules: `auth`, `workspace`, `team`, `masters`, `leads`, `deals`, `activities`,
`my-day`, `notifications`, `visits`, `dashboard`, `reports`, `settings`, `billing`.

Pages in `src/app/` stay thin: they import from the module and render it.
Shared building blocks live in `src/components/` (`ui/` is shadcn/ui, `layout/` is the app shell).
