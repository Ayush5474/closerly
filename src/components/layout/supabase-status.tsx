"use client";

import { useQuery } from "@tanstack/react-query";

import { env, isSupabaseConfigured } from "@/lib/env";

/**
 * Small check that the app can reach Supabase (uses the anon key only).
 * Helps confirm local setup in Phase 0; can be removed later.
 */
export function SupabaseStatus() {
  const { data, isLoading } = useQuery({
    queryKey: ["supabase-health"],
    enabled: isSupabaseConfigured,
    queryFn: async () => {
      // "no-cors" skips the browser's cross-site rules: any answer from the server means it is
      // reachable, and only a network error means it isn't.
      try {
        await fetch(`${env.supabaseUrl}/auth/v1/health`, { mode: "no-cors", cache: "no-store" });
        return true;
      } catch {
        return false;
      }
    },
  });

  let text = "Supabase: checking…";
  let tone = "bg-muted-foreground";
  if (!isSupabaseConfigured) {
    text = "Supabase: not connected yet (set up in Phase 1)";
    tone = "bg-amber-500";
  } else if (!isLoading && data) {
    text = "Supabase: connected";
    tone = "bg-emerald-500";
  } else if (!isLoading) {
    text = "Supabase: not reachable";
    tone = "bg-red-500";
  }

  return (
    <p
      className="flex items-center justify-center gap-2 text-xs text-muted-foreground"
      role="status"
    >
      <span className={`size-2 rounded-full ${tone}`} aria-hidden />
      {text}
    </p>
  );
}
