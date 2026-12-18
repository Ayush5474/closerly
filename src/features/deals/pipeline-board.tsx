"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarDays, Info } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { selectClass } from "@/components/form/field";
import { Skeleton } from "@/components/ui/skeleton";
import { DealSheet } from "@/features/deals/deal-sheet";
import { BOARD_LIMIT, useDeals, type Deal } from "@/features/deals/queries";
import { useStageMover } from "@/features/deals/stage-mover";
import { usePeople } from "@/features/leads/queries";
import { useMaster, type StageRow } from "@/features/masters/queries";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PipelineBoard() {
  const { org, role, canWrite } = useCurrentOrg();
  const stagesQuery = useMaster(org.id, "pipeline_stages");
  const deals = useDeals(org.id);
  const people = usePeople(org.id, role);
  const [owner, setOwner] = useState("");
  // A notification links to /app/pipeline?deal=<id> to open that deal.
  const [openId, setOpenId] = useState<string | null>(useSearchParams().get("deal"));
  const [dragId, setDragId] = useState<string | null>(null);
  const mover = useStageMover(org.id, stagesQuery.data);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // On phones: press and hold a card to drag it, so normal swipes still scroll.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const visible = useMemo(
    () =>
      (deals.data ?? []).filter(
        (d) => !owner || (owner === "none" ? !d.owner_id : d.owner_id === owner),
      ),
    [deals.data, owner],
  );
  const byStage = useMemo(() => {
    const m = new Map<string, Deal[]>();
    for (const d of visible) m.set(d.stage_id, [...(m.get(d.stage_id) ?? []), d]);
    return m;
  }, [visible]);
  // Switched-off stages stay on the board while they still hold deals.
  const stages = (stagesQuery.data ?? []).filter((s) => s.is_active || byStage.has(s.id));

  const open = visible.filter((d) => {
    const s = stages.find((x) => x.id === d.stage_id);
    return s && !s.is_won && !s.is_lost;
  });
  const openValue = open.reduce((sum, d) => sum + Number(d.value), 0);

  const openDeal = (deals.data ?? []).find((d) => d.id === openId) ?? null;
  const dragDeal = (deals.data ?? []).find((d) => d.id === dragId) ?? null;

  const onDragStart = (e: DragStartEvent) => setDragId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setDragId(null);
    const deal = (deals.data ?? []).find((d) => d.id === e.active.id);
    if (deal && e.over) mover.move(deal, String(e.over.id));
  };

  if (stagesQuery.isPending || deals.isPending) {
    return <Skeleton className="h-96 w-full" />;
  }
  if (deals.error) return <p className="text-sm text-destructive">{errorMessage(deals.error)}</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pipeline</h1>
          <p className="text-sm text-muted-foreground">
            {open.length} open deal{open.length === 1 ? "" : "s"} worth{" "}
            <strong className="text-foreground">{formatMoney(openValue, org.currency)}</strong>
          </p>
        </div>
        {role !== "executive" && (
          <select
            aria-label="Filter by owner"
            className={`${selectClass} sm:w-56`}
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
          >
            <option value="">Everyone</option>
            {people.visibleOwners.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.full_name}
              </option>
            ))}
            <option value="none">Unassigned</option>
          </select>
        )}
      </div>

      {(deals.data ?? []).length === 0 ? (
        <div className="flex items-start gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" />
          No deals yet. Open a lead and click “Convert to opportunity” to add one here.
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {canWrite
            ? "Drag a deal to another column (on a phone, press and hold it first), or tap it to move or edit it."
            : "This workspace is read-only, so deals can't be moved."}
          {(deals.data ?? []).length >= BOARD_LIMIT && ` Showing the latest ${BOARD_LIMIT} deals.`}
        </p>
      )}

      <DndContext
        sensors={sensors}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragId(null)}
      >
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
          {stages.map((s) => (
            <Column
              key={s.id}
              stage={s}
              deals={byStage.get(s.id) ?? []}
              currency={org.currency}
              timezone={org.timezone}
              names={people.names}
              canDrag={canWrite}
              onOpen={setOpenId}
            />
          ))}
        </div>
        <DragOverlay>
          {dragDeal && (
            <DealCardBody
              deal={dragDeal}
              currency={org.currency}
              timezone={org.timezone}
              names={people.names}
              overlay
            />
          )}
        </DragOverlay>
      </DndContext>

      <DealSheet
        deal={openDeal}
        orgId={org.id}
        role={role}
        canWrite={canWrite}
        timezone={org.timezone}
        stages={stagesQuery.data ?? []}
        onMove={(d, stageId) => mover.move(d, stageId)}
        onOpenChange={(o) => !o && setOpenId(null)}
      />
      {mover.sheet}
    </div>
  );
}

function Column({
  stage,
  deals,
  currency,
  timezone,
  names,
  canDrag,
  onOpen,
}: {
  stage: StageRow;
  deals: Deal[];
  currency: string;
  timezone: string;
  names: Map<string, string>;
  canDrag: boolean;
  onOpen: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id, disabled: !canDrag });
  const total = deals.reduce((sum, d) => sum + Number(d.value), 0);
  return (
    <section
      ref={setNodeRef}
      aria-label={stage.name}
      className={cn(
        "flex w-[82vw] max-w-72 shrink-0 snap-start flex-col rounded-lg border bg-muted/40 sm:w-72",
        isOver && "ring-2 ring-primary",
      )}
    >
      <header
        className={cn(
          "rounded-t-lg border-b px-3 py-2",
          stage.is_won && "bg-emerald-50 dark:bg-emerald-950/40",
          stage.is_lost && "bg-red-50 dark:bg-red-950/40",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="truncate text-sm font-semibold">
            {stage.name}
            {!stage.is_active && <span className="font-normal text-muted-foreground"> (off)</span>}
          </h2>
          <span
            className="rounded-full bg-background px-2 text-xs text-muted-foreground"
            data-testid="stage-count"
          >
            {deals.length}
          </span>
        </div>
        <p className="text-xs text-muted-foreground" data-testid="stage-total">
          {formatMoney(total, currency)}
        </p>
      </header>
      <div className="flex min-h-24 flex-col gap-2 p-2">
        {deals.map((d) => (
          <DealCard
            key={d.id}
            deal={d}
            currency={currency}
            timezone={timezone}
            names={names}
            canDrag={canDrag}
            onOpen={() => onOpen(d.id)}
          />
        ))}
      </div>
    </section>
  );
}

function DealCard({
  deal,
  canDrag,
  onOpen,
  ...rest
}: {
  deal: Deal;
  currency: string;
  timezone: string;
  names: Map<string, string>;
  canDrag: boolean;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: deal.id,
    disabled: !canDrag,
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={onOpen}
      className={cn(
        "touch-manipulation rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isDragging && "opacity-40",
      )}
    >
      <DealCardBody deal={deal} {...rest} />
    </button>
  );
}

function DealCardBody({
  deal,
  currency,
  timezone,
  names,
  overlay,
}: {
  deal: Deal;
  currency: string;
  timezone: string;
  names: Map<string, string>;
  overlay?: boolean;
}) {
  const overdue =
    !deal.won_at &&
    !deal.lost_at &&
    deal.expected_close_date &&
    deal.expected_close_date < new Date().toISOString().slice(0, 10);
  return (
    <div
      className={cn(
        "space-y-1 rounded-md border bg-card p-3 shadow-xs",
        overlay && "rotate-2 shadow-lg",
      )}
    >
      <p className="text-sm leading-snug font-medium">{deal.title}</p>
      {deal.lead && <p className="truncate text-xs text-muted-foreground">{deal.lead.name}</p>}
      <div className="flex items-center justify-between gap-2 pt-1 text-xs">
        <span className="font-semibold">{formatMoney(deal.value, currency)}</span>
        <span className="truncate text-muted-foreground">
          {deal.owner_id ? (names.get(deal.owner_id) ?? "") : "Unassigned"}
        </span>
      </div>
      {deal.expected_close_date && (
        <p
          className={cn(
            "flex items-center gap-1 text-xs text-muted-foreground",
            overdue && "text-destructive",
          )}
        >
          <CalendarDays className="size-3" />
          {formatDate(`${deal.expected_close_date}T12:00:00`, timezone)}
          {overdue && " · overdue"}
        </p>
      )}
    </div>
  );
}
