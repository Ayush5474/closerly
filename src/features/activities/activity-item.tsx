"use client";

import { useMutation } from "@tanstack/react-query";
import { Check, PhoneIncoming, PhoneOutgoing, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Field, selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatDuration, typeInfo } from "@/features/activities/constants";
import {
  useRefreshActivities,
  useReopenActivity,
  type Activity,
} from "@/features/activities/queries";
import { formatDue } from "@/features/activities/time";
import { useMaster } from "@/features/masters/queries";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** One activity row: type, title, lead, due/done time, owner, and Done / Reopen buttons. */
export function ActivityItem({
  activity: a,
  timeZone,
  ownerName,
  outcomeName,
  canWrite,
  showLead = true,
  onEdit,
}: {
  activity: Activity;
  timeZone: string;
  ownerName?: string;
  outcomeName?: string;
  canWrite: boolean;
  showLead?: boolean;
  onEdit?: (a: Activity) => void;
}) {
  const [completing, setCompleting] = useState(false);
  const reopen = useReopenActivity();
  const info = typeInfo(a.type);
  const Icon = info.icon;
  const done = !!a.completed_at;
  const overdue = !done && !!a.due_at && new Date(a.due_at) < new Date();

  return (
    <li className="flex items-start gap-3 py-3" data-testid="activity-item">
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
          done
            ? "bg-emerald-100 text-emerald-700"
            : overdue
              ? "bg-red-100 text-red-700"
              : "bg-primary/10 text-primary",
        )}
        title={info.label}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          className={cn(
            "text-left text-sm font-medium hover:underline",
            done && "text-muted-foreground line-through",
          )}
          onClick={() => onEdit?.(a)}
          disabled={!onEdit}
        >
          {a.title}
        </button>
        <p className="text-xs text-muted-foreground">
          {showLead && a.lead && a.lead_id && (
            <>
              <Link
                href={`/app/lead?id=${a.lead_id}`}
                className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
              >
                {a.lead.name}
              </Link>
              {" · "}
            </>
          )}
          {done ? (
            <>Done {formatDue(a.completed_at!, timeZone).toLowerCase()}</>
          ) : a.due_at ? (
            <span className={cn(overdue && "font-medium text-destructive")}>
              {overdue ? "Overdue · " : "Due "}
              {formatDue(a.due_at, timeZone).replace(/^\w/, (c) => (overdue ? c : c.toLowerCase()))}
            </span>
          ) : null}
          {ownerName && <> · {ownerName}</>}
        </p>
        {(outcomeName || a.call_direction || a.notes) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
            {a.call_direction && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                {a.call_direction === "incoming" ? (
                  <PhoneIncoming className="size-3" />
                ) : (
                  <PhoneOutgoing className="size-3" />
                )}
                {a.call_direction === "incoming" ? "Incoming" : "Outgoing"}
                {a.call_duration_sec != null && ` · ${formatDuration(a.call_duration_sec)}`}
              </span>
            )}
            {outcomeName && <span className="rounded bg-muted px-1.5 py-0.5">{outcomeName}</span>}
            {a.notes && <span className="text-muted-foreground">“{a.notes}”</span>}
          </p>
        )}
      </div>
      {done ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={!canWrite || reopen.isPending}
          onClick={() => reopen.mutate(a)}
          aria-label={`Reopen ${a.title}`}
        >
          <RotateCcw className="size-4" />
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={!canWrite}
          onClick={() => setCompleting(true)}
          aria-label={`Mark ${a.title} done`}
        >
          <Check className="size-4" /> Done
        </Button>
      )}
      <CompleteSheet activity={a} open={completing} onOpenChange={setCompleting} />
    </li>
  );
}

function CompleteSheet({
  activity,
  open,
  onOpenChange,
}: {
  activity: Activity;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const refresh = useRefreshActivities();
  const outcomes = useMaster(activity.org_id, "activity_outcomes");
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");

  const complete = useMutation({
    mutationFn: async () => {
      const { error } = await getSupabase().rpc("complete_activity", {
        p_id: activity.id,
        p_outcome_id: (outcome || null) as string,
        p_notes: (notes.trim() || null) as string,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Marked done.");
      refresh(activity.org_id, activity.lead_id);
      onOpenChange(false);
      setOutcome("");
      setNotes("");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-xl">
        <SheetHeader>
          <SheetTitle>Mark done</SheetTitle>
          <SheetDescription>How did “{activity.title}” go?</SheetDescription>
        </SheetHeader>
        <div className="space-y-3 px-4">
          <Field id={`outcome-${activity.id}`} label="Outcome">
            <select
              id={`outcome-${activity.id}`}
              className={selectClass}
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
            >
              <option value="">—</option>
              {(outcomes.data ?? [])
                .filter((o) => o.is_active)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field id={`done-notes-${activity.id}`} label="Notes (optional)">
            <textarea
              id={`done-notes-${activity.id}`}
              rows={2}
              maxLength={2000}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </div>
        <SheetFooter>
          <Button disabled={complete.isPending} onClick={() => complete.mutate()}>
            {complete.isPending ? "Saving…" : "Mark done"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
