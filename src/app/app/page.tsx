"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * /app has no screen of its own. Static hosting has no server redirects, so we
 * send the user on from the browser. In Phase 1 this picks My Day or Dashboard by role.
 */
export default function AppIndexPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/app/my-day");
  }, [router]);
  return <p className="text-sm text-muted-foreground">Opening My Day…</p>;
}
