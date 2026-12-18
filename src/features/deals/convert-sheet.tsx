"use client";

import { useMutation } from "@tanstack/react-query";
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
import { useRefreshDeals } from "@/features/deals/queries";
import type { Lead } from "@/features/leads/queries";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

/** "Convert to opportunity": creates a deal in the first pipeline stage. */
export function ConvertSheet({
  lead,
  open,
  onOpenChange,
}: {
  lead: Lead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-xl">
        <ConvertForm key={String(open)} lead={lead} onDone={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}

function ConvertForm({ lead, onDone }: { lead: Lead; onDone: () => void }) {
  const refresh = useRefreshDeals();
  const again = lead.status === "converted";
  const [title, setTitle] = useState(lead.company || lead.name);
  const [value, setValue] = useState(
    lead.estimated_value != null ? String(lead.estimated_value) : "",
  );
  const [closeDate, setCloseDate] = useState("");

  const valueOk = value.trim() === "" || (Number.isFinite(Number(value)) && Number(value) >= 0);
  const titleOk = title.trim().length > 0 && title.trim().length <= 160;

  const convert = useMutation({
    mutationFn: async () => {
      const { error } = await getSupabase().rpc("convert_lead", {
        p_lead_id: lead.id,
        p_title: title.trim(),
        p_value: (value.trim() === "" ? null : Number(value)) as number,
        p_expected_close_date: (closeDate || null) as string,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(
        again ? "Deal added to the pipeline." : "Converted. The deal is on the pipeline.",
      );
      refresh({ org_id: lead.org_id, lead_id: lead.id });
      onDone();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{again ? "Add another deal" : "Convert to opportunity"}</SheetTitle>
        <SheetDescription>
          {again
            ? "Creates one more deal for this lead in the first pipeline stage."
            : "Creates a deal in the first pipeline stage. The lead becomes Converted."}
        </SheetDescription>
      </SheetHeader>
      <div className="space-y-3 px-4">
        <Field
          id="convert-title"
          label="Deal title *"
          error={titleOk ? undefined : "Enter a title."}
        >
          <Input
            id="convert-title"
            value={title}
            maxLength={160}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field
          id="convert-value"
          label="Value"
          error={valueOk ? undefined : "Enter an amount, e.g. 150000."}
          hint="Starts with the lead's estimated value."
        >
          <Input
            id="convert-value"
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        <Field id="convert-close" label="Expected close date">
          <Input
            id="convert-close"
            type="date"
            value={closeDate}
            onChange={(e) => setCloseDate(e.target.value)}
          />
        </Field>
      </div>
      <SheetFooter>
        <Button
          disabled={!titleOk || !valueOk || convert.isPending}
          onClick={() => convert.mutate()}
        >
          {convert.isPending ? "Creating…" : again ? "Add deal" : "Convert"}
        </Button>
      </SheetFooter>
    </>
  );
}
