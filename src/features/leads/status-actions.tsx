"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ThumbsDown, ThumbsUp } from "lucide-react";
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
import { leadStatuses } from "@/features/leads/constants";
import { leadEventsKey, leadKey, leadsKey, type Lead } from "@/features/leads/queries";
import { useMaster } from "@/features/masters/queries";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

/** Interested / Not interested buttons, plus a status picker for open leads. */
export function StatusActions({ lead, canWrite }: { lead: Lead; canWrite: boolean }) {
  const queryClient = useQueryClient();
  const reasons = useMaster(lead.org_id, "lost_reasons");
  const [askReason, setAskReason] = useState(false);
  const [reasonId, setReasonId] = useState("");
  const [note, setNote] = useState("");

  const setStatus = useMutation({
    mutationFn: async (v: { status: string; reason?: string; note?: string }) => {
      const { error } = await getSupabase().rpc("set_lead_status", {
        p_lead_id: lead.id,
        p_status: v.status,
        p_reason_id: (v.reason || null) as string,
        p_note: (v.note || null) as string,
      });
      if (error) throw error;
    },
    onSuccess: (_, v) => {
      toast.success(v.status === "not_interested" ? "Marked not interested." : "Status updated.");
      queryClient.invalidateQueries({ queryKey: leadKey(lead.id) });
      queryClient.invalidateQueries({ queryKey: leadEventsKey(lead.id) });
      queryClient.invalidateQueries({ queryKey: leadsKey(lead.org_id) });
      setAskReason(false);
      setReasonId("");
      setNote("");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (lead.status === "converted") return null;
  const disabled = !canWrite || setStatus.isPending;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {lead.status === "prospect" && (
        <Button size="sm" disabled={disabled} onClick={() => setStatus.mutate({ status: "new" })}>
          <ThumbsUp className="size-4" /> Interested
        </Button>
      )}
      {lead.status === "not_interested" ? (
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => setStatus.mutate({ status: "new" })}
        >
          Reopen as lead
        </Button>
      ) : (
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => setAskReason(true)}>
          <ThumbsDown className="size-4" /> Not interested
        </Button>
      )}
      {["new", "contacted", "qualified"].includes(lead.status) && (
        <select
          aria-label="Change status"
          className={`${selectClass} h-8 w-auto`}
          value={lead.status}
          disabled={disabled}
          onChange={(e) => setStatus.mutate({ status: e.target.value })}
        >
          {leadStatuses
            .filter((s) => ["new", "contacted", "qualified"].includes(s.value))
            .map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
        </select>
      )}

      <Sheet open={askReason} onOpenChange={setAskReason}>
        <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-xl">
          <SheetHeader>
            <SheetTitle>Not interested</SheetTitle>
            <SheetDescription>
              Why? This closes the {lead.status === "prospect" ? "prospect" : "lead"}.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4">
            <Field id="reason" label="Reason *">
              <select
                id="reason"
                className={selectClass}
                value={reasonId}
                onChange={(e) => setReasonId(e.target.value)}
              >
                <option value="">Choose…</option>
                {(reasons.data ?? [])
                  .filter((r) => r.is_active)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field id="reason-note" label="Note (optional)">
              <textarea
                id="reason-note"
                rows={2}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
          </div>
          <SheetFooter>
            <Button
              disabled={!reasonId || setStatus.isPending}
              onClick={() => setStatus.mutate({ status: "not_interested", reason: reasonId, note })}
            >
              Confirm
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
