"use client";

import { Building2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { homeForRole } from "@/config/navigation";
import { useWorkspace, type Role } from "@/features/workspace/workspace-provider";
import { cn } from "@/lib/utils";

/** Pick the active workspace. Shown only when the user belongs to more than one. */
export function OrgSwitcher({ className }: { className?: string }) {
  const { memberships, current, setCurrentOrg } = useWorkspace();
  const router = useRouter();
  if (!current) return null;

  if (memberships.length < 2) {
    return (
      <div className={cn("flex items-center gap-2 text-sm font-medium", className)}>
        <Building2 className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{current.organization.name}</span>
      </div>
    );
  }

  return (
    <label className={cn("flex items-center gap-2 text-sm", className)}>
      <Building2 className="size-4 shrink-0 text-muted-foreground" />
      <span className="sr-only">Workspace</span>
      <select
        value={current.org_id}
        onChange={(e) => {
          const next = memberships.find((m) => m.org_id === e.target.value);
          setCurrentOrg(e.target.value);
          router.push(homeForRole((next?.role as Role) ?? null));
        }}
        className="h-9 w-full min-w-0 rounded-md border bg-background px-2 font-medium"
      >
        {memberships.map((m) => (
          <option key={m.org_id} value={m.org_id}>
            {m.organization.name}
          </option>
        ))}
      </select>
    </label>
  );
}
