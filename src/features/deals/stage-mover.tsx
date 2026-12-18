"use client";

import { useCallback, useState } from "react";

import { useMoveDeal, type Deal } from "@/features/deals/queries";
import { LostReasonSheet } from "@/features/deals/lost-reason-sheet";
import type { StageRow } from "@/features/masters/queries";

/**
 * Moves deals between stages. A move to a Lost stage first asks for the reason.
 * Returns `move(deal, stageId)` and the reason sheet to render once.
 */
export function useStageMover(orgId: string, stages: StageRow[] | undefined) {
  const [pendingLost, setPendingLost] = useState<{ deal: Deal; stageId: string } | null>(null);
  const stageName = useCallback(
    (id: string) => stages?.find((s) => s.id === id)?.name ?? "the new stage",
    [stages],
  );
  const mutation = useMoveDeal(stageName);

  const move = useCallback(
    (deal: Deal, stageId: string, onDone?: () => void) => {
      if (deal.stage_id === stageId) return;
      const stage = stages?.find((s) => s.id === stageId);
      if (stage?.is_lost) {
        setPendingLost({ deal, stageId });
        return;
      }
      mutation.mutate({ deal, stageId }, { onSuccess: onDone });
    },
    [stages, mutation],
  );

  const sheet = (
    <LostReasonSheet
      orgId={orgId}
      dealTitle={pendingLost?.deal.title ?? ""}
      open={!!pendingLost}
      pending={mutation.isPending}
      onCancel={() => setPendingLost(null)}
      onConfirm={(reasonId, note) => {
        if (!pendingLost) return;
        mutation.mutate({ ...pendingLost, reasonId, note });
        setPendingLost(null);
      }}
    />
  );

  return { move, sheet, pending: mutation.isPending };
}
