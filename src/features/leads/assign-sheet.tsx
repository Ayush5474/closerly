"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { leadEventsKey, leadKey, leadsKey, usePeople } from "@/features/leads/queries";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

/** Assign or reassign one or more leads to a person, or by round-robin. */
export function AssignSheet({
  orgId,
  role,
  leadIds,
  open,
  onOpenChange,
  onDone,
}: {
  orgId: string;
  role: Role;
  leadIds: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}) {
  const queryClient = useQueryClient();
  const { assignable } = usePeople(orgId, role);
  const [owner, setOwner] = useState("");

  const assign = useMutation({
    mutationFn: async () => {
      const { data, error } = await getSupabase().rpc("assign_leads", {
        p_lead_ids: leadIds,
        p_owner: (owner || null) as string,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (count) => {
      toast.success(`${count} lead${count === 1 ? "" : "s"} assigned.`);
      queryClient.invalidateQueries({ queryKey: leadsKey(orgId) });
      leadIds.forEach((id) => {
        queryClient.invalidateQueries({ queryKey: leadKey(id) });
        queryClient.invalidateQueries({ queryKey: leadEventsKey(id) });
      });
      onOpenChange(false);
      onDone?.();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-xl">
        <SheetHeader>
          <SheetTitle>
            Assign {leadIds.length === 1 ? "lead" : `${leadIds.length} leads`}
          </SheetTitle>
          <SheetDescription>
            The new owner sees the lead on their list straight away.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4">
          <Field id="assign-owner" label="Assign to">
            <select
              id="assign-owner"
              className={selectClass}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            >
              <option value="">Automatic (round-robin)</option>
              {assignable.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <SheetFooter>
          <Button
            onClick={() => assign.mutate()}
            disabled={assign.isPending || leadIds.length === 0}
          >
            {assign.isPending ? "Assigning…" : "Assign"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
