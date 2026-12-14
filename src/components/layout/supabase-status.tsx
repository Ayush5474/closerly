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
      const res = await fetch(`${env.supabaseUrl}/auth/v1/health`, {
        headers: { apikey: env.supabaseAnonKey },
      });
      return res.ok;
    },
  });

  let text = "Supabase: checking…";
  let tone = "bg-muted-foreground";
  if (!isSupabaseConfigured) {
    text = "Supabase: not set up (add .env.local)";
    tone = "bg-amber-500";
  } else if (!isLoading && data) {
    text = "Supabase: connected";
    tone = "bg-emerald-500";
  } else if (!isLoading) {
    text = "Supabase: not reachable (is `npm run db:start` running?)";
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
