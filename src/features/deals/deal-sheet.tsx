"use client";

import { useMutation } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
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
import { useRefreshDeals, type Deal } from "@/features/deals/queries";
import { usePeople } from "@/features/leads/queries";
import { nameMap, useMaster, type StageRow } from "@/features/masters/queries";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { getSupabase } from "@/lib/supabase/client";

type Props = {
  deal: Deal | null;
  orgId: string;
  role: Role;
  canWrite: boolean;
  timezone: string;
  stages: StageRow[];
  onMove: (deal: Deal, stageId: string) => void;
  onOpenChange: (open: boolean) => void;
};

/** Deal details: move stage, reassign, edit title / value / expected close date. */
export function DealSheet(props: Props) {
  const { deal, onOpenChange } = props;
  // Keep showing the last deal while the sheet slides closed.
  const [shown, setShown] = useState(deal);
  if (deal && deal !== shown) setShown(deal);
  return (
    <Sheet open={!!deal} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {shown && <DealDetails key={`${shown.id}-${shown.updated_at}`} {...props} deal={shown} />}
      </SheetContent>
    </Sheet>
  );
}

function DealDetails({
  deal,
  orgId,
  role,
  canWrite,
  timezone,
  stages,
  onMove,
}: Props & { deal: Deal }) {
  const refresh = useRefreshDeals();
  const people = usePeople(orgId, role);
  const reasons = useMaster(orgId, "lost_reasons");
  const [title, setTitle] = useState(deal.title);
  const [value, setValue] = useState(String(deal.value));
  const [closeDate, setCloseDate] = useState(deal.expected_close_date ?? "");
  const [owner, setOwner] = useState(deal.owner_id ?? "");

  const valueOk = value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
  const titleOk = title.trim().length > 0 && title.trim().length <= 160;
  const changed =
    title.trim() !== deal.title ||
    Number(value) !== Number(deal.value) ||
    (closeDate || null) !== deal.expected_close_date;

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await getSupabase()
        .from("deals")
        .update({
          title: title.trim(),
          value: Number(value),
          expected_close_date: closeDate || null,
        })
        .eq("id", deal.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Deal saved.");
      refresh(deal);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const assign = useMutation({
    mutationFn: async (to: string) => {
      const { error } = await getSupabase().rpc("assign_deal", {
        p_deal_id: deal.id,
        p_owner: to,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Deal reassigned.");
      refresh(deal);
    },
    onError: (e) => {
      setOwner(deal.owner_id ?? "");
      toast.error(errorMessage(e));
    },
  });

  const stage = stages.find((s) => s.id === deal.stage_id);
  const reason = deal.lost_reason_id ? nameMap(reasons.data).get(deal.lost_reason_id) : null;
  const ownerName = deal.owner_id ? (people.names.get(deal.owner_id) ?? "…") : "Unassigned";
  // Admins/managers can pick from people they may assign to (plus the current owner).
  const ownerOptions = people.assignable.some((m) => m.user_id === deal.owner_id)
    ? people.assignable
    : [
        ...(deal.owner_id ? [{ user_id: deal.owner_id, full_name: ownerName }] : []),
        ...people.assignable,
      ];

  return (
    <>
      <SheetHeader>
        <SheetTitle>{deal.title}</SheetTitle>
        <SheetDescription asChild>
          <div className="space-y-1">
            <Link
              href={`/app/lead?id=${deal.lead_id}`}
              className="inline-flex items-center gap-1 text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
            >
              {deal.lead
                ? `${deal.lead.name}${deal.lead.company ? ` · ${deal.lead.company}` : ""}`
                : "Open lead"}
              <ExternalLink className="size-3.5" />
            </Link>
            <p>
              Created {formatDate(deal.created_at, timezone)}
              {deal.won_at && <> · Won {formatDate(deal.won_at, timezone)}</>}
              {deal.lost_at && (
                <>
                  {" "}
                  · Lost {formatDate(deal.lost_at, timezone)}
                  {reason && ` (${reason})`}
                </>
              )}
            </p>
          </div>
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-4 px-4">
        <Field
          id="deal-stage"
          label="Stage"
          hint={stage?.is_lost ? undefined : "Moving to Lost asks for a reason."}
        >
          <select
            id="deal-stage"
            className={selectClass}
            value={deal.stage_id}
            disabled={!canWrite}
            onChange={(e) => onMove(deal, e.target.value)}
          >
            {stages
              .filter((s) => s.is_active || s.id === deal.stage_id)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </Field>

        {role === "executive" ? (
          <div className="text-sm">
            <div className="text-xs text-muted-foreground">Owner</div>
            {ownerName}
          </div>
        ) : (
          <Field id="deal-owner" label="Owner">
            <select
              id="deal-owner"
              className={selectClass}
              value={owner}
              disabled={!canWrite || assign.isPending}
              onChange={(e) => {
                setOwner(e.target.value);
                if (e.target.value) assign.mutate(e.target.value);
              }}
            >
              {!deal.owner_id && <option value="">Unassigned</option>}
              {ownerOptions.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field id="deal-title" label="Title" error={titleOk ? undefined : "Enter a title."}>
          <Input
            id="deal-title"
            value={title}
            maxLength={160}
            disabled={!canWrite}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field
          id="deal-value"
          label="Value"
          error={valueOk ? undefined : "Enter an amount, e.g. 150000."}
        >
          <Input
            id="deal-value"
            inputMode="decimal"
            value={value}
            disabled={!canWrite}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        <Field id="deal-close" label="Expected close date">
          <Input
            id="deal-close"
            type="date"
            value={closeDate}
            disabled={!canWrite}
            onChange={(e) => setCloseDate(e.target.value)}
          />
        </Field>
      </div>
      <SheetFooter>
        <Button
          disabled={!canWrite || !changed || !valueOk || !titleOk || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : "Save changes"}
        </Button>
      </SheetFooter>
    </>
  );
}
