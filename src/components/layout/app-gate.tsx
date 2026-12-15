"use client";

import { Loader2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { isSupabaseConfigured } from "@/lib/env";
import { errorMessage } from "@/lib/errors";

export function FullPageMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <FullPageMessage>
      <Loader2 className="size-6 animate-spin" aria-label="Loading" />
    </FullPageMessage>
  );
}

/**
 * Client-side guard for /app (static hosting has no server middleware).
 * Real protection is in the database (RLS); this only sends people to the right page.
 */
export function AppGate({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const { memberships, loading: wsLoading, error, refetch } = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (authLoading || !isSupabaseConfigured) return;
    if (!user) {
      const next = pathname + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    } else if (!wsLoading && !error && memberships.length === 0) {
      router.replace("/onboarding");
    }
  }, [authLoading, user, wsLoading, error, memberships.length, pathname, router]);

  if (!isSupabaseConfigured) {
    return (
      <FullPageMessage>Supabase is not connected yet, so the app can&apos;t load.</FullPageMessage>
    );
  }
  if (error) {
    return (
      <FullPageMessage>
        <p>{errorMessage(error)}</p>
        <Button variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </FullPageMessage>
    );
  }
  if (authLoading || !user || wsLoading || memberships.length === 0) return <FullPageSpinner />;
  return <>{children}</>;
}
