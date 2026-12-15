"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";
import { useWorkspace } from "@/features/workspace/workspace-provider";

const roleLabel = { admin: "Admin", manager: "Manager", executive: "Executive" } as const;

/** Name, role and a log-out button. */
export function UserMenu() {
  const { user, signOut } = useAuth();
  const { role } = useWorkspace();
  const router = useRouter();
  const name = (user?.user_metadata?.full_name as string | undefined) || user?.email || "";

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0 text-sm">
        <p className="truncate font-medium">{name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {role ? roleLabel[role] : ""} · {user?.email}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Log out"
        title="Log out"
        onClick={async () => {
          await signOut();
          router.replace("/login");
        }}
      >
        <LogOut className="size-4" />
      </Button>
    </div>
  );
}
