"use client";

import { CalendarPlus, ChevronLeft, ChevronRight, PhoneCall } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ActivityFormSheet,
  type ActivityFormMode,
} from "@/features/activities/activity-form-sheet";
import { ActivityItem } from "@/features/activities/activity-item";
import {
  ACTIVITY_PAGE_SIZE,
  activityTabs,
  activityTypes,
  type ActivityTab,
} from "@/features/activities/constants";
import { useActivities, useActivityCounts, type Activity } from "@/features/activities/queries";
import { usePeople } from "@/features/leads/queries";
import { nameMap, useMaster } from "@/features/masters/queries";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

const emptyText: Record<ActivityTab, string> = {
  today: "Nothing left for today.",
  upcoming: "Nothing planned yet.",
  overdue: "Nothing overdue. Well done!",
  completed: "Nothing done yet.",
  calls: "No calls logged yet.",
};

export function ActivitiesPage() {
  const param = useSearchParams().get("tab");
  const tab = (activityTabs.find((t) => t.value === param)?.value ?? "today") as ActivityTab;
  // A new tab starts on page 1.
  return <ActivitiesList key={tab} tab={tab} />;
}

function ActivitiesList({ tab }: { tab: ActivityTab }) {
  const { org, role, canWrite } = useCurrentOrg();
  const people = usePeople(org.id, role);
  const outcomes = useMaster(org.id, "activity_outcomes");
  const outcomeNames = nameMap(outcomes.data);
  const [type, setType] = useState("");
  const [owner, setOwner] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ mode: ActivityFormMode; type?: string } | null>(null);
  const [editing, setEditing] = useState<Activity | null>(null);

  const list = useActivities(org.id, org.timezone, { tab, type, owner, page });
  const counts = useActivityCounts(org.id, org.timezone, owner);
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / ACTIVITY_PAGE_SIZE));

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Activities</h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!canWrite}
            onClick={() => setForm({ mode: "log", type: "call" })}
          >
            <PhoneCall className="size-4" /> Log call
          </Button>
          <Button disabled={!canWrite} onClick={() => setForm({ mode: "plan" })}>
            <CalendarPlus className="size-4" /> Plan follow-up
          </Button>
        </div>
      </div>

      <nav
        className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0"
        aria-label="Activity tabs"
      >
        {activityTabs.map((t) => {
          const n =
            t.value === "today" || t.value === "upcoming" || t.value === "overdue"
              ? counts.data?.[t.value]
              : undefined;
          return (
            <Link
              key={t.value}
              href={`/app/activities?tab=${t.value}`}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                t.value === tab
                  ? "border-primary font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
              aria-current={t.value === tab ? "page" : undefined}
            >
              {t.label}
              {n ? (
                <span
                  className={cn(
                    "ml-1.5 rounded-full px-1.5 text-xs",
                    t.value === "overdue" ? "bg-red-100 text-red-700" : "bg-muted",
                  )}
                >
                  {n}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-wrap gap-2">
        {tab !== "calls" && (
          <select
            aria-label="Filter by type"
            className={`${selectClass} w-auto`}
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            {activityTypes.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        )}
        {role !== "executive" && (
          <select
            aria-label="Filter by owner"
            className={`${selectClass} w-auto`}
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Everyone</option>
            {people.visibleOwners.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.full_name}
              </option>
            ))}
          </select>
        )}
      </div>

      <Card>
        <CardContent>
          {list.isPending ? (
            <Skeleton className="h-40 w-full" />
          ) : list.error ? (
            <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
          ) : list.data.rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{emptyText[tab]}</p>
          ) : (
            <ul className="divide-y">
              {list.data.rows.map((a) => (
                <ActivityItem
                  key={a.id}
                  activity={a}
                  timeZone={org.timezone}
                  canWrite={canWrite}
                  ownerName={
                    role !== "executive" && a.owner_id ? people.names.get(a.owner_id) : undefined
                  }
                  outcomeName={a.outcome_id ? outcomeNames.get(a.outcome_id) : undefined}
                  onEdit={setEditing}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page {page} of {pages} · {total} total
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft className="size-4" /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <ActivityFormSheet
        orgId={org.id}
        role={role}
        timeZone={org.timezone}
        open={!!form}
        onOpenChange={(o) => !o && setForm(null)}
        mode={form?.mode}
        defaultType={form?.type}
      />
      <ActivityFormSheet
        orgId={org.id}
        role={role}
        timeZone={org.timezone}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        activity={editing}
      />
    </div>
  );
}
