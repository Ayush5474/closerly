"use client";

import { useSearchParams } from "next/navigation";

/**
 * Shows a query-string value. Pages read IDs from ?id=... instead of /leads/[id]
 * because a static export cannot have dynamic route segments (brief, hard rule 1).
 * Must be rendered inside <Suspense>.
 */
export function QueryParam({ name, fallback = "(none)" }: { name: string; fallback?: string }) {
  const value = useSearchParams().get(name);
  return (
    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{value || fallback}</code>
  );
}
