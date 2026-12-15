"use client";

import { useQuery } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase/client";

export const teamKey = (orgId: string) => ["team", orgId] as const;
export const invitesKey = (orgId: string) => ["invitations", orgId] as const;

export function useTeam(orgId: string) {
  return useQuery({
    queryKey: teamKey(orgId),
    queryFn: async () => {
      const { data, error } = await getSupabase().rpc("list_members", { p_org: orgId });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export type TeamMember = NonNullable<ReturnType<typeof useTeam>["data"]>[number];

/** Pending (not yet used) invitations. Only admins can read these. */
export function usePendingInvites(orgId: string, enabled: boolean) {
  return useQuery({
    queryKey: invitesKey(orgId),
    enabled,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("invitations")
        .select("id, email, role, token, expires_at, manager_id")
        .eq("org_id", orgId)
        .is("accepted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}
