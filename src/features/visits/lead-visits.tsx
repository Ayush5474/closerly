"use client";

import { MapPinPlus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Lead } from "@/features/leads/queries";
import { usePeople } from "@/features/leads/queries";
import { PlanVisitSheet } from "@/features/visits/plan-visit-sheet";
import { useLeadVisits, type Visit } from "@/features/visits/queries";
import { VisitCard } from "@/features/visits/visit-card";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";

/** Field visits on the lead page. */
export function LeadVisits({
  lead,
  role,
  canWrite,
  timeZone,
  currency,
}: {
  lead: Lead;
  role: Role;
  canWrite: boolean;
  timeZone: string;
  currency: string;
}) {
  const list = useLeadVisits(lead.id);
  const people = usePeople(lead.org_id, role);
  const [planning, setPlanning] = useState(false);
  const [rescheduling, setRescheduling] = useState<Visit | null>(null);

  return (
    <div className="space-y-3">
      <Button size="sm" variant="outline" disabled={!canWrite} onClick={() => setPlanning(true)}>
        <MapPinPlus className="size-4" /> Plan visit
      </Button>
      {list.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : list.error ? (
        <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
      ) : list.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">No visits yet.</p>
      ) : (
        <ul className="divide-y">
          {list.data.map((v) => (
            <VisitCard
              key={v.id}
              visit={v}
              timeZone={timeZone}
              currency={currency}
              canWrite={canWrite}
              showLead={false}
              ownerName={v.owner_id ? people.names.get(v.owner_id) : undefined}
              onReschedule={setRescheduling}
            />
          ))}
        </ul>
      )}
      <PlanVisitSheet
        orgId={lead.org_id}
        role={role}
        timeZone={timeZone}
        open={planning}
        onOpenChange={setPlanning}
        lead={{ id: lead.id, name: lead.name }}
      />
      <PlanVisitSheet
        orgId={lead.org_id}
        role={role}
        timeZone={timeZone}
        open={!!rescheduling}
        onOpenChange={(o) => !o && setRescheduling(null)}
        visit={rescheduling}
      />
    </div>
  );
}
