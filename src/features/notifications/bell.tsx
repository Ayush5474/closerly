"use client";

import { Bell } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useUnreadCount } from "@/features/notifications/queries";
import { useWorkspace } from "@/features/workspace/workspace-provider";

/** Bell in the top bar with the unread count. Refreshes every minute while the app is open. */
export function NotificationBell() {
  const { org } = useWorkspace();
  return org ? <BellWithCount orgId={org.id} /> : <BellLink count={0} />;
}

function BellWithCount({ orgId }: { orgId: string }) {
  const unread = useUnreadCount(orgId);
  return <BellLink count={unread.data ?? 0} />;
}

function BellLink({ count }: { count: number }) {
  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className="relative"
      aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
    >
      <Link href="/app/notifications">
        <Bell className="size-5" />
        {count > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-white"
            data-testid="unread-count"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    </Button>
  );
}
