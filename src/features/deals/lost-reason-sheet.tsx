"use client";

import { useState } from "react";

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
import { useMaster } from "@/features/masters/queries";

/** Asks why a deal was lost before it moves to a Lost stage. */
export function LostReasonSheet({
  orgId,
  dealTitle,
  open,
  onCancel,
  onConfirm,
  pending,
}: {
  orgId: string;
  dealTitle: string;
  open: boolean;
  onCancel: () => void;
  onConfirm: (reasonId: string, note: string) => void;
  pending?: boolean;
}) {
  const reasons = useMaster(orgId, "lost_reasons");
  const [reasonId, setReasonId] = useState("");
  const [note, setNote] = useState("");

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setReasonId("");
          setNote("");
          onCancel();
        }
      }}
    >
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-xl">
        <SheetHeader>
          <SheetTitle>Mark as lost</SheetTitle>
          <SheetDescription>Why was “{dealTitle}” lost?</SheetDescription>
        </SheetHeader>
        <div className="space-y-3 px-4">
          <Field id="lost-reason" label="Reason *">
            <select
              id="lost-reason"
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
          <Field id="lost-note" label="Note (optional)">
            <textarea
              id="lost-note"
              rows={2}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
        </div>
        <SheetFooter>
          <Button
            disabled={!reasonId || pending}
            onClick={() => {
              onConfirm(reasonId, note);
              setReasonId("");
              setNote("");
            }}
          >
            Confirm
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
