"use client";

import { ChevronLeft, ChevronRight, MapPinPlus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePeople } from "@/features/leads/queries";
import { PlanVisitSheet } from "@/features/visits/plan-visit-sheet";
import {
  useVisitCounts,
  useVisits,
  VISIT_PAGE_SIZE,
  visitTabs,
  type Visit,
  type VisitTab,
} from "@/features/visits/queries";
import { VisitCard } from "@/features/visits/visit-card";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

const emptyText: Record<VisitTab, string> = {
  today: "No visits today.",
  upcoming: "No visits planned yet.",
  completed: "No finished visits yet.",
  missed: "No missed visits.",
};

export function VisitsPage() {
  const param = useSearchParams().get("tab");
  const tab = (visitTabs.find((t) => t.value === param)?.value ?? "today") as VisitTab;
  return <VisitsList key={tab} tab={tab} />;
}

function VisitsList({ tab }: { tab: VisitTab }) {
  const { org, role, canWrite } = useCurrentOrg();
  const people = usePeople(org.id, role);
  const [owner, setOwner] = useState("");
  const [page, setPage] = useState(1);
  const [planning, setPlanning] = useState(false);
  const [rescheduling, setRescheduling] = useState<Visit | null>(null);
  const list = useVisits(org.id, org.timezone, { tab, owner, page });
  const counts = useVisitCounts(org.id, org.timezone, owner);
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / VISIT_PAGE_SIZE));

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Field visits</h1>
        <Button disabled={!canWrite} onClick={() => setPlanning(true)}>
          <MapPinPlus className="size-4" /> Plan visit
        </Button>
      </div>

      <nav
        className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0"
        aria-label="Visit tabs"
      >
        {visitTabs.map((t) => {
          const n =
            t.value === "today" || t.value === "missed" ? counts.data?.[t.value] : undefined;
          return (
            <Link
              key={t.value}
              href={`/app/visits?tab=${t.value}`}
              aria-current={t.value === tab ? "page" : undefined}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                t.value === tab
                  ? "border-primary font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {n ? (
                <span
                  className={cn(
                    "ml-1.5 rounded-full px-1.5 text-xs",
                    t.value === "missed" ? "bg-red-100 text-red-700" : "bg-muted",
                  )}
                >
                  {n}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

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
              {list.data.rows.map((v) => (
                <VisitCard
                  key={v.id}
                  visit={v}
                  timeZone={org.timezone}
                  currency={org.currency}
                  canWrite={canWrite}
                  ownerName={
                    role !== "executive" && v.owner_id ? people.names.get(v.owner_id) : undefined
                  }
                  onReschedule={setRescheduling}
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

      <PlanVisitSheet
        orgId={org.id}
        role={role}
        timeZone={org.timezone}
        open={planning}
        onOpenChange={setPlanning}
      />
      <PlanVisitSheet
        orgId={org.id}
        role={role}
        timeZone={org.timezone}
        open={!!rescheduling}
        onOpenChange={(o) => !o && setRescheduling(null)}
        visit={rescheduling}
      />
    </div>
  );
}
