"use client";

import { useMutation } from "@tanstack/react-query";
import { Camera, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field } from "@/components/form/field";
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
import { compressImage } from "@/features/visits/photo";
import { PHOTO_BUCKET, useRefreshVisits, type Visit } from "@/features/visits/queries";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

const textareaClass = "w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm";

/** Check out: outcome, minutes of meeting, next step, expense and one photo. */
export function CheckOutSheet({
  visit,
  currency,
  open,
  onOpenChange,
}: {
  visit: Visit;
  currency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <CheckOutForm
          key={String(open)}
          visit={visit}
          currency={currency}
          onDone={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

function CheckOutForm({
  visit,
  currency,
  onDone,
}: {
  visit: Visit;
  currency: string;
  onDone: () => void;
}) {
  const refresh = useRefreshVisits();
  const [outcome, setOutcome] = useState("");
  const [mom, setMom] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [expense, setExpense] = useState("");
  const [expenseNote, setExpenseNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const choosePhoto = (file: File | null) => {
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(file);
    setPreview(file ? URL.createObjectURL(file) : null);
  };

  const expenseOk =
    expense.trim() === "" || (Number.isFinite(Number(expense)) && Number(expense) >= 0);
  const valid = outcome.trim().length > 0 && expenseOk;

  const checkOut = useMutation({
    mutationFn: async () => {
      const sb = getSupabase();
      let photoPath: string | null = null;
      if (photo) {
        const blob = await compressImage(photo);
        photoPath = `${visit.org_id}/${visit.id}/${crypto.randomUUID()}.jpg`;
        const up = await sb.storage
          .from(PHOTO_BUCKET)
          .upload(photoPath, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
      }
      const { error } = await sb.rpc("check_out_visit", {
        p_id: visit.id,
        p_details: {
          outcome: outcome.trim(),
          mom: mom.trim() || null,
          next_step: nextStep.trim() || null,
          expense_amount: expense.trim() === "" ? null : Number(expense),
          expense_note: expenseNote.trim() || null,
          photo_url: photoPath,
        },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Checked out. Visit saved.");
      refresh(visit.org_id, visit.lead_id);
      onDone();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>Check out</SheetTitle>
        <SheetDescription>
          How did the visit to {visit.lead?.name ?? "the lead"} go?
        </SheetDescription>
      </SheetHeader>
      <div className="space-y-4 px-4">
        <Field id="co-outcome" label="Outcome *">
          <Input
            id="co-outcome"
            maxLength={500}
            placeholder="e.g. Agreed on price, waiting for PO"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
          />
        </Field>
        <Field id="co-mom" label="MOM (minutes of meeting)">
          <textarea
            id="co-mom"
            rows={4}
            maxLength={5000}
            className={textareaClass}
            value={mom}
            onChange={(e) => setMom(e.target.value)}
          />
        </Field>
        <Field id="co-next" label="Next step">
          <Input
            id="co-next"
            maxLength={500}
            value={nextStep}
            onChange={(e) => setNextStep(e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field
            id="co-expense"
            label={`Expense (${currency})`}
            error={expenseOk ? undefined : "Enter an amount"}
          >
            <Input
              id="co-expense"
              inputMode="decimal"
              placeholder="0"
              value={expense}
              onChange={(e) => setExpense(e.target.value)}
            />
          </Field>
          <Field id="co-expense-note" label="Expense note">
            <Input
              id="co-expense-note"
              maxLength={500}
              placeholder="e.g. Auto fare"
              value={expenseNote}
              onChange={(e) => setExpenseNote(e.target.value)}
            />
          </Field>
        </div>
        <Field
          id="co-photo"
          label="Photo (optional)"
          hint="It is made smaller before upload. Only people who can see this visit can open it."
        >
          {preview ? (
            <div className="relative w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="Visit photo preview"
                className="h-32 rounded-md border object-cover"
              />
              <button
                type="button"
                aria-label="Remove photo"
                className="absolute -top-2 -right-2 rounded-full border bg-background p-1"
                onClick={() => choosePhoto(null)}
              >
                <X className="size-3" />
              </button>
            </div>
          ) : (
            <label
              htmlFor="co-photo"
              className="flex h-20 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed text-sm text-muted-foreground hover:bg-muted/40"
            >
              <Camera className="size-4" /> Take or choose a photo
            </label>
          )}
          <input
            id="co-photo"
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => choosePhoto(e.target.files?.[0] ?? null)}
          />
        </Field>
      </div>
      <SheetFooter>
        <Button disabled={!valid || checkOut.isPending} onClick={() => checkOut.mutate()}>
          {checkOut.isPending ? "Saving…" : "Check out"}
        </Button>
      </SheetFooter>
    </>
  );
}
