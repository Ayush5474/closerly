"use client";

import { formatDistanceToNow } from "date-fns";
import {
  AlarmClock,
  Bell,
  Briefcase,
  CheckCheck,
  MapPin,
  UserSquare2,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMarkRead, useNotifications } from "@/features/notifications/queries";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

const icons: Record<string, LucideIcon> = {
  lead_assigned: UserSquare2,
  deal_assigned: Briefcase,
  activity_assigned: Bell,
  activity_overdue: AlarmClock,
  visit_assigned: MapPin,
};

export function NotificationsPage() {
  const { org } = useCurrentOrg();
  const list = useNotifications(org.id);
  const markRead = useMarkRead(org.id);
  const unread = (list.data ?? []).filter((n) => !n.read_at).length;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            {unread ? `${unread} unread` : "You're all caught up."}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={!unread || markRead.isPending}
          onClick={() => markRead.mutate("all")}
        >
          <CheckCheck className="size-4" /> Mark all read
        </Button>
      </div>
      <Card>
        <CardContent>
          {list.isPending ? (
            <Skeleton className="h-40 w-full" />
          ) : list.error ? (
            <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
          ) : list.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No notifications yet. You&apos;ll see new leads, deals and activities given to you,
              and overdue reminders, here.
            </p>
          ) : (
            <ul className="divide-y">
              {list.data.map((n) => {
                const Icon = icons[n.type] ?? Bell;
                const body = (
                  <>
                    <span
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                        n.type === "activity_overdue"
                          ? "bg-red-100 text-red-700"
                          : "bg-primary/10 text-primary",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm", !n.read_at && "font-semibold")}>
                        {n.title}
                      </span>
                      {n.body && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {n.body}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                      </span>
                    </span>
                    {!n.read_at && (
                      <span
                        className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                        aria-label="Unread"
                      />
                    )}
                  </>
                );
                return (
                  <li key={n.id} data-testid="notification">
                    {n.link ? (
                      <Link
                        href={n.link}
                        className="flex items-start gap-3 py-3 hover:bg-muted/40"
                        onClick={() => !n.read_at && markRead.mutate(n.id)}
                      >
                        {body}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="flex w-full items-start gap-3 py-3 text-left hover:bg-muted/40"
                        onClick={() => !n.read_at && markRead.mutate(n.id)}
                      >
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
