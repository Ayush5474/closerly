"use client";

import { useMutation } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { activityTypes, typeInfo } from "@/features/activities/constants";
import { useLeadSearch, useRefreshActivities, type Activity } from "@/features/activities/queries";
import { fromLocalInput, nextHourInput, toLocalInput } from "@/features/activities/time";
import { usePeople } from "@/features/leads/queries";
import { useMaster } from "@/features/masters/queries";
import type { Role } from "@/features/workspace/workspace-provider";
import { useAuth } from "@/features/auth/auth-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

export type ActivityFormMode = "plan" | "log";

type Props = {
  orgId: string;
  role: Role;
  timeZone: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "plan" a follow-up, or "log" something already done (e.g. a call). Ignored when editing. */
  mode?: ActivityFormMode;
  defaultType?: string;
  /** Fixed lead (when opened from a lead page). */
  lead?: { id: string; name: string } | null;
  dealId?: string | null;
  /** Edit this activity instead of creating one. */
  activity?: Activity | null;
};

/** Plan a follow-up, log a finished activity (quick log call), or edit an activity. */
export function ActivityFormSheet(props: Props) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <ActivityForm key={`${props.open}-${props.activity?.id ?? props.mode}`} {...props} />
      </SheetContent>
    </Sheet>
  );
}

function ActivityForm({
  orgId,
  role,
  timeZone,
  onOpenChange,
  mode = "plan",
  defaultType = "call",
  lead: fixedLead,
  dealId,
  activity,
}: Props) {
  const { user } = useAuth();
  const refresh = useRefreshActivities();
  const people = usePeople(orgId, role);
  const outcomes = useMaster(orgId, "activity_outcomes");
  const editing = !!activity;
  const logging = !editing && mode === "log";

  const [type, setType] = useState<string>(activity?.type ?? defaultType);
  const [title, setTitle] = useState(activity?.title ?? "");
  const [due, setDue] = useState(
    activity ? toLocalInput(activity.due_at, timeZone) : nextHourInput(timeZone),
  );
  const [owner, setOwner] = useState(user?.id ?? "");
  const [outcome, setOutcome] = useState("");
  const [direction, setDirection] = useState(activity?.call_direction ?? "outgoing");
  const [minutes, setMinutes] = useState(
    activity?.call_duration_sec != null
      ? String(Math.round(activity.call_duration_sec / 6) / 10)
      : "",
  );
  const [notes, setNotes] = useState(activity?.notes ?? "");
  const [lead, setLead] = useState<{ id: string; name: string } | null>(
    fixedLead ??
      (activity?.lead_id ? { id: activity.lead_id, name: activity.lead?.name ?? "Lead" } : null),
  );
  const [leadSearch, setLeadSearch] = useState("");
  const found = useLeadSearch(orgId, leadSearch);

  const minutesOk =
    minutes.trim() === "" ||
    (Number.isFinite(Number(minutes)) && Number(minutes) >= 0 && Number(minutes) <= 1440);
  const dueNeeded = !logging && !(editing && activity?.completed_at);
  const valid = minutesOk && (!dueNeeded || !!due) && title.trim().length <= 160;
  const isCall = type === "call";
  const durationSec = minutes.trim() === "" ? null : Math.round(Number(minutes) * 60);

  const save = useMutation({
    mutationFn: async () => {
      const sb = getSupabase();
      if (activity) {
        const { error } = await sb
          .from("activities")
          .update({
            type,
            title: title.trim() || typeInfo(type).label,
            due_at: activity.completed_at ? activity.due_at : fromLocalInput(due, timeZone),
            notes: notes.trim() || null,
            call_direction: isCall ? direction : null,
            call_duration_sec: isCall ? durationSec : null,
          })
          .eq("id", activity.id);
        if (error) throw error;
        return;
      }
      const { error } = await sb.rpc("create_activity", {
        p_org: orgId,
        p_activity: {
          type,
          title: title.trim(),
          lead_id: lead?.id ?? null,
          deal_id: dealId ?? null,
          owner_id: owner || null,
          due_at: logging ? null : fromLocalInput(due, timeZone),
          completed: logging,
          outcome_id: logging ? outcome || null : null,
          notes: notes.trim() || null,
          call_direction: isCall && logging ? direction : null,
          call_duration_sec: isCall && logging ? durationSec : null,
        },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(editing ? "Activity saved." : logging ? "Logged." : "Follow-up planned.");
      refresh(orgId, lead?.id ?? activity?.lead_id);
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const heading = editing
    ? "Edit activity"
    : logging
      ? isCall
        ? "Log a call"
        : "Log activity"
      : "Plan a follow-up";

  return (
    <>
      <SheetHeader>
        <SheetTitle>{heading}</SheetTitle>
        <SheetDescription>
          {editing
            ? "Change the details. Use Done to close it."
            : logging
              ? "Record something you have already done."
              : "Add something to do later. It shows on My Day when it is due."}
        </SheetDescription>
      </SheetHeader>
      <div className="space-y-4 px-4">
        <Field id="act-type" label="Type">
          <select
            id="act-type"
            className={selectClass}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {activityTypes.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>

        {!editing && (
          <Field
            id="act-lead"
            label="Lead"
            hint={
              lead || fixedLead
                ? undefined
                : "Optional. Type 2 letters of a name, company or phone."
            }
          >
            {lead ? (
              <div className="flex h-9 items-center justify-between rounded-md border px-3 text-sm">
                <span className="truncate">{lead.name}</span>
                {!fixedLead && (
                  <button type="button" aria-label="Remove lead" onClick={() => setLead(null)}>
                    <X className="size-4 text-muted-foreground" />
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <Input
                  id="act-lead"
                  placeholder="Search leads"
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                />
                {(found.data ?? []).length > 0 && (
                  <ul className="max-h-48 overflow-y-auto rounded-md border text-sm">
                    {found.data!.map((l) => (
                      <li key={l.id}>
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-left hover:bg-muted"
                          onClick={() => {
                            setLead({ id: l.id, name: l.name });
                            setLeadSearch("");
                          }}
                        >
                          {l.name}
                          <span className="text-muted-foreground">
                            {[l.company, l.phone].filter(Boolean).map((x) => ` · ${x}`)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Field>
        )}

        <Field
          id="act-title"
          label="Title"
          hint={`Optional. Leave empty for “${typeInfo(type).label}”.`}
        >
          <Input
            id="act-title"
            value={title}
            maxLength={160}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>

        {!editing && role !== "executive" && (
          <Field id="act-owner" label="For">
            <select
              id="act-owner"
              className={selectClass}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            >
              {people.assignable.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.user_id === user?.id ? `${m.full_name} (me)` : m.full_name}
                </option>
              ))}
            </select>
          </Field>
        )}

        {dueNeeded && (
          <Field id="act-due" label="Due *">
            <Input
              id="act-due"
              type="datetime-local"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </Field>
        )}

        {logging && (
          <Field id="act-outcome" label="Outcome">
            <select
              id="act-outcome"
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
        )}

        {isCall && (logging || editing) && (
          <div className="grid grid-cols-2 gap-3">
            <Field id="act-direction" label="Direction">
              <select
                id="act-direction"
                className={selectClass}
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
              >
                <option value="outgoing">Outgoing</option>
                <option value="incoming">Incoming</option>
              </select>
            </Field>
            <Field
              id="act-minutes"
              label="Duration (min)"
              error={minutesOk ? undefined : "0 to 1440"}
            >
              <Input
                id="act-minutes"
                inputMode="decimal"
                placeholder="e.g. 3"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              />
            </Field>
          </div>
        )}

        <Field id="act-notes" label="Notes">
          <textarea
            id="act-notes"
            rows={3}
            maxLength={2000}
            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
      </div>
      <SheetFooter>
        <Button disabled={!valid || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving…" : editing ? "Save changes" : logging ? "Log it" : "Plan it"}
        </Button>
      </SheetFooter>
    </>
  );
}
