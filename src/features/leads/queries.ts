"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { useAuth } from "@/features/auth/auth-provider";
import { useTeam } from "@/features/team/queries";
import { PAGE_SIZE } from "@/features/leads/constants";
import type { Role } from "@/features/workspace/workspace-provider";
import { getSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";

export type Lead = Tables<"leads">;
export type LeadEvent = Tables<"lead_events">;

export type LeadFilters = {
  tab: "prospects" | "leads";
  search: string;
  status: string; // "" = any (Leads tab only)
  owner: string; // "" = anyone, "none" = unassigned, or a user id
  source: string;
  city: string;
  from: string; // yyyy-mm-dd
  to: string;
  page: number;
};

export const leadsKey = (orgId: string) => ["leads", orgId] as const;
export const leadKey = (id: string) => ["lead", id] as const;
export const leadEventsKey = (id: string) => ["lead-events", id] as const;

/** Removes characters that have a meaning in PostgREST filter syntax. */
const clean = (s: string) => s.replace(/[,()*%\\:"']/g, " ").trim();

export function useLeads(orgId: string, f: LeadFilters) {
  return useQuery({
    queryKey: [...leadsKey(orgId), f],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = getSupabase()
        .from("leads")
        .select("*", { count: "exact" })
        .eq("org_id", orgId)
        .order("created_at", { ascending: false })
        .range((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE - 1);

      if (f.tab === "prospects") q = q.eq("status", "prospect");
      else if (f.status) q = q.eq("status", f.status);
      else q = q.neq("status", "prospect");

      const s = clean(f.search);
      if (s)
        q = q.or(`name.ilike.*${s}*,company.ilike.*${s}*,phone.ilike.*${s}*,email.ilike.*${s}*`);
      if (f.owner === "none") q = q.is("owner_id", null);
      else if (f.owner) q = q.eq("owner_id", f.owner);
      if (f.source) q = q.eq("source_id", f.source);
      const city = clean(f.city);
      if (city) q = q.ilike("city", `${city}%`);
      if (f.from) q = q.gte("created_at", new Date(`${f.from}T00:00:00`).toISOString());
      if (f.to)
        q = q.lt(
          "created_at",
          new Date(new Date(`${f.to}T00:00:00`).getTime() + 86_400_000).toISOString(),
        );

      const { data, error, count } = await q;
      if (error) throw error;
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
}

export function useLead(id: string) {
  return useQuery({
    queryKey: leadKey(id),
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("leads")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useLeadEvents(id: string) {
  return useQuery({
    queryKey: leadEventsKey(id),
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("lead_events")
        .select("*")
        .eq("lead_id", id)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * Team members with names, plus who the current user may assign leads to:
 * admin = any active member, manager = self + their executives, executive = nobody.
 */
export function usePeople(orgId: string, role: Role) {
  const { user } = useAuth();
  const team = useTeam(orgId);
  return useMemo(() => {
    const members = team.data ?? [];
    const names = new Map(members.map((m) => [m.user_id, m.full_name]));
    const assignable = members.filter(
      (m) =>
        m.is_active &&
        (role === "admin" ||
          (role === "manager" && (m.user_id === user?.id || m.manager_id === user?.id))),
    );
    // Owners shown in the filter: people whose leads this user can see.
    const visibleOwners =
      role === "admin"
        ? members
        : role === "manager"
          ? members.filter((m) => m.user_id === user?.id || m.manager_id === user?.id)
          : [];
    return { members, names, assignable, visibleOwners, loading: team.isPending };
  }, [team.data, team.isPending, role, user?.id]);
}
