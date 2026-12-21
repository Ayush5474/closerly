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
import { useLeadSearch } from "@/features/activities/queries";
import { fromLocalInput, nextHourInput, toLocalInput } from "@/features/activities/time";
import { useAuth } from "@/features/auth/auth-provider";
import { usePeople } from "@/features/leads/queries";
import { useRefreshVisits, type Visit } from "@/features/visits/queries";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

type Props = {
  orgId: string;
  role: Role;
  timeZone: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Fixed lead (when opened from a lead page). */
  lead?: { id: string; name: string } | null;
  /** Reschedule this visit instead of planning a new one. */
  visit?: Visit | null;
};

/** Plan a field visit, or reschedule one that hasn't started. */
export function PlanVisitSheet(props: Props) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <PlanVisitForm key={`${props.open}-${props.visit?.id ?? "new"}`} {...props} />
      </SheetContent>
    </Sheet>
  );
}

function PlanVisitForm({ orgId, role, timeZone, onOpenChange, lead: fixedLead, visit }: Props) {
  const { user } = useAuth();
  const refresh = useRefreshVisits();
  const people = usePeople(orgId, role);
  const [lead, setLead] = useState<{ id: string; name: string } | null>(fixedLead ?? null);
  const [leadSearch, setLeadSearch] = useState("");
  const found = useLeadSearch(orgId, leadSearch);
  const [when, setWhen] = useState(
    visit ? toLocalInput(visit.planned_at, timeZone) : nextHourInput(timeZone),
  );
  const [purpose, setPurpose] = useState(visit?.purpose ?? "");
  const [owner, setOwner] = useState(user?.id ?? "");

  const valid = !!when && (!!visit || !!lead) && purpose.length <= 500;

  const save = useMutation({
    mutationFn: async () => {
      const sb = getSupabase();
      if (visit) {
        const { error } = await sb
          .from("field_visits")
          .update({ planned_at: fromLocalInput(when, timeZone)!, purpose: purpose.trim() || null })
          .eq("id", visit.id);
        if (error) throw error;
        return visit.lead_id;
      }
      const { error } = await sb.rpc("plan_visit", {
        p_org: orgId,
        p_visit: {
          lead_id: lead?.id ?? null,
          planned_at: fromLocalInput(when, timeZone),
          purpose: purpose.trim() || null,
          owner_id: owner || null,
        },
      });
      if (error) throw error;
      return lead?.id ?? null;
    },
    onSuccess: (leadId) => {
      toast.success(visit ? "Visit rescheduled." : "Visit planned.");
      refresh(orgId, leadId);
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{visit ? "Reschedule visit" : "Plan a visit"}</SheetTitle>
        <SheetDescription>
          {visit
            ? `Visit to ${visit.lead?.name ?? "the lead"}. You can change it until you check in.`
            : "It shows on My Day on the day of the visit."}
        </SheetDescription>
      </SheetHeader>
      <div className="space-y-4 px-4">
        {!visit && (
          <Field
            id="visit-lead"
            label="Lead *"
            hint={lead ? undefined : "Type 2 letters of a name, company or phone."}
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
                  id="visit-lead"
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
        <Field id="visit-when" label="Date and time *">
          <Input
            id="visit-when"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
        </Field>
        <Field id="visit-purpose" label="Purpose">
          <Input
            id="visit-purpose"
            maxLength={500}
            placeholder="e.g. Show samples, collect payment"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        </Field>
        {!visit && role !== "executive" && (
          <Field id="visit-owner" label="Who visits">
            <select
              id="visit-owner"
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
      </div>
      <SheetFooter>
        <Button disabled={!valid || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving…" : visit ? "Save" : "Plan visit"}
        </Button>
      </SheetFooter>
    </>
  );
}
