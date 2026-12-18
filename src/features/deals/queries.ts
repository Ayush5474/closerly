"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { leadEventsKey, leadKey, leadsKey } from "@/features/leads/queries";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";

export type Deal = Tables<"deals"> & { lead: { name: string; company: string | null } | null };

export const dealsKey = (orgId: string) => ["deals", orgId] as const;
export const leadDealsKey = (leadId: string) => ["lead-deals", leadId] as const;

/** Most deals one board shows. Phase 6 reports cover bigger numbers. */
export const BOARD_LIMIT = 1000;

const dealSelect = "*, lead:leads(name, company)";

/** Every deal the current user may see in this workspace (RLS filters by role). */
export function useDeals(orgId: string) {
  return useQuery({
    queryKey: dealsKey(orgId),
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("deals")
        .select(dealSelect)
        .eq("org_id", orgId)
        .order("updated_at", { ascending: false })
        .limit(BOARD_LIMIT);
      if (error) throw error;
      return (data ?? []) as unknown as Deal[];
    },
  });
}

export function useLeadDeals(leadId: string) {
  return useQuery({
    queryKey: leadDealsKey(leadId),
    enabled: !!leadId,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("deals")
        .select(dealSelect)
        .eq("lead_id", leadId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Deal[];
    },
  });
}

/** Refresh everything that shows a deal or its lead's timeline. */
export function useRefreshDeals() {
  const queryClient = useQueryClient();
  return (deal: { org_id: string; lead_id: string }) => {
    queryClient.invalidateQueries({ queryKey: dealsKey(deal.org_id) });
    queryClient.invalidateQueries({ queryKey: leadDealsKey(deal.lead_id) });
    queryClient.invalidateQueries({ queryKey: leadEventsKey(deal.lead_id) });
    queryClient.invalidateQueries({ queryKey: leadKey(deal.lead_id) });
    queryClient.invalidateQueries({ queryKey: leadsKey(deal.org_id) });
  };
}

type MoveVars = { deal: Deal; stageId: string; reasonId?: string; note?: string };

/**
 * Move a deal to another stage. The board updates straight away and goes back if the database
 * refuses the move.
 */
export function useMoveDeal(stageName: (id: string) => string) {
  const queryClient = useQueryClient();
  const refresh = useRefreshDeals();
  return useMutation({
    mutationFn: async ({ deal, stageId, reasonId, note }: MoveVars) => {
      const { error } = await getSupabase().rpc("move_deal_stage", {
        p_deal_id: deal.id,
        p_stage_id: stageId,
        p_reason_id: (reasonId || null) as string,
        p_note: (note || null) as string,
      });
      if (error) throw error;
    },
    onMutate: async ({ deal, stageId }) => {
      const key = dealsKey(deal.org_id);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Deal[]>(key);
      queryClient.setQueryData<Deal[]>(key, (rows) =>
        rows?.map((d) => (d.id === deal.id ? { ...d, stage_id: stageId } : d)),
      );
      return { previous };
    },
    onError: (e, { deal }, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(dealsKey(deal.org_id), ctx.previous);
      toast.error(errorMessage(e));
    },
    onSuccess: (_, { deal, stageId }) => {
      toast.success(`Moved to ${stageName(stageId)}.`);
      refresh(deal);
    },
  });
}
