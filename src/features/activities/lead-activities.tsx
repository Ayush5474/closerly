"use client";

import { CalendarPlus, PhoneCall } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ActivityFormSheet,
  type ActivityFormMode,
} from "@/features/activities/activity-form-sheet";
import { ActivityItem } from "@/features/activities/activity-item";
import { useLeadActivities, type Activity } from "@/features/activities/queries";
import type { Lead } from "@/features/leads/queries";
import { usePeople } from "@/features/leads/queries";
import { nameMap, useMaster } from "@/features/masters/queries";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";

/** Activities on the lead page: open ones first, then done ones. */
export function LeadActivities({
  lead,
  role,
  canWrite,
  timeZone,
}: {
  lead: Lead;
  role: Role;
  canWrite: boolean;
  timeZone: string;
}) {
  const list = useLeadActivities(lead.id);
  const people = usePeople(lead.org_id, role);
  const outcomes = useMaster(lead.org_id, "activity_outcomes");
  const outcomeNames = nameMap(outcomes.data);
  const [form, setForm] = useState<{ mode: ActivityFormMode; type?: string } | null>(null);
  const [editing, setEditing] = useState<Activity | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={!canWrite}
          onClick={() => setForm({ mode: "log", type: "call" })}
        >
          <PhoneCall className="size-4" /> Log call
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!canWrite}
          onClick={() => setForm({ mode: "plan" })}
        >
          <CalendarPlus className="size-4" /> Plan follow-up
        </Button>
      </div>
      {list.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : list.error ? (
        <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
      ) : list.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">No activities yet.</p>
      ) : (
        <ul className="divide-y">
          {list.data.map((a) => (
            <ActivityItem
              key={a.id}
              activity={a}
              timeZone={timeZone}
              canWrite={canWrite}
              showLead={false}
              ownerName={a.owner_id ? people.names.get(a.owner_id) : undefined}
              outcomeName={a.outcome_id ? outcomeNames.get(a.outcome_id) : undefined}
              onEdit={setEditing}
            />
          ))}
        </ul>
      )}
      <ActivityFormSheet
        orgId={lead.org_id}
        role={role}
        timeZone={timeZone}
        open={!!form}
        onOpenChange={(o) => !o && setForm(null)}
        mode={form?.mode}
        defaultType={form?.type}
        lead={{ id: lead.id, name: lead.name }}
      />
      <ActivityFormSheet
        orgId={lead.org_id}
        role={role}
        timeZone={timeZone}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        activity={editing}
      />
    </div>
  );
}
