"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { homeForRole } from "@/config/navigation";
import { useWorkspace } from "@/features/workspace/workspace-provider";

/**
 * /app has no screen of its own. Static hosting has no server redirects, so we
 * send the user on from the browser: My Day for executives, Dashboard for others.
 */
export default function AppIndexPage() {
  const router = useRouter();
  const { role } = useWorkspace();
  useEffect(() => {
    if (role) router.replace(homeForRole(role));
  }, [role, router]);
  return <p className="text-sm text-muted-foreground">Opening your workspace…</p>;
}
