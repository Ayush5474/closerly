"use client";

import { Briefcase } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConvertSheet } from "@/features/deals/convert-sheet";
import { DealSheet } from "@/features/deals/deal-sheet";
import { useLeadDeals } from "@/features/deals/queries";
import { useStageMover } from "@/features/deals/stage-mover";
import type { Lead } from "@/features/leads/queries";
import { usePeople } from "@/features/leads/queries";
import type { StageRow } from "@/features/masters/queries";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatMoney } from "@/lib/format";

/** "Convert to opportunity" button for the lead header. */
export function ConvertButton({ lead, canWrite }: { lead: Lead; canWrite: boolean }) {
  const [open, setOpen] = useState(false);
  if (lead.status === "not_interested") return null;
  return (
    <>
      <Button size="sm" disabled={!canWrite} onClick={() => setOpen(true)}>
        <Briefcase className="size-4" />
        {lead.status === "converted" ? "Add deal" : "Convert to opportunity"}
      </Button>
      <ConvertSheet lead={lead} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** The lead's deals, each opening the same deal sheet as the pipeline board. */
export function LeadDeals({
  lead,
  role,
  canWrite,
  currency,
  timezone,
  stages,
}: {
  lead: Lead;
  role: Role;
  canWrite: boolean;
  currency: string;
  timezone: string;
  stages: StageRow[];
}) {
  const deals = useLeadDeals(lead.id);
  const people = usePeople(lead.org_id, role);
  const mover = useStageMover(lead.org_id, stages);
  const [openId, setOpenId] = useState<string | null>(null);

  if (deals.isPending) return <Skeleton className="h-16 w-full" />;
  if (deals.error) return <p className="text-sm text-destructive">{errorMessage(deals.error)}</p>;
  if (deals.data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No deals yet.
        {lead.status !== "not_interested" && " Use “Convert to opportunity” to add one."}
      </p>
    );
  }

  return (
    <>
      <ul className="divide-y">
        {deals.data.map((d) => {
          const stage = stages.find((s) => s.id === d.stage_id);
          return (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => setOpenId(d.id)}
                className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{d.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {d.owner_id ? (people.names.get(d.owner_id) ?? "") : "Unassigned"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-semibold">{formatMoney(d.value, currency)}</span>
                  <Badge
                    variant={
                      stage?.is_won ? "default" : stage?.is_lost ? "destructive" : "secondary"
                    }
                  >
                    {stage?.name ?? "—"}
                  </Badge>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <DealSheet
        deal={deals.data.find((d) => d.id === openId) ?? null}
        orgId={lead.org_id}
        role={role}
        canWrite={canWrite}
        timezone={timezone}
        stages={stages}
        onMove={(d, stageId) => mover.move(d, stageId)}
        onOpenChange={(o) => !o && setOpenId(null)}
      />
      {mover.sheet}
    </>
  );
}
