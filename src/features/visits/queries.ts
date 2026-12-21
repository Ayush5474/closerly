"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { todayRange } from "@/features/activities/time";
import { leadEventsKey } from "@/features/leads/queries";
import { notificationsKey } from "@/features/notifications/queries";
import { getLocation, locationText } from "@/features/visits/geo";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";

export type Visit = Tables<"field_visits"> & {
  lead: { name: string; company: string | null; city: string | null } | null;
};

export const visitTabs = [
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
  { value: "missed", label: "Missed" },
] as const;
export type VisitTab = (typeof visitTabs)[number]["value"];

export const VISIT_PAGE_SIZE = 25;
export const PHOTO_BUCKET = "visit-photos";

export const visitsKey = (orgId: string) => ["visits", orgId] as const;
export const leadVisitsKey = (leadId: string) => ["lead-visits", leadId] as const;

const visitSelect = "*, lead:leads(name, company, city)";

export function useVisits(
  orgId: string,
  timeZone: string,
  f: { tab: VisitTab; owner: string; page: number },
) {
  return useQuery({
    queryKey: [...visitsKey(orgId), "list", f],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const today = todayRange(timeZone);
      let q = getSupabase()
        .from("field_visits")
        .select(visitSelect, { count: "exact" })
        .eq("org_id", orgId)
        .range((f.page - 1) * VISIT_PAGE_SIZE, f.page * VISIT_PAGE_SIZE - 1);
      switch (f.tab) {
        case "today":
          // Planned for today, plus any visit that is checked in but not yet checked out.
          q = q
            .or(
              `and(planned_at.gte.${today.start},planned_at.lt.${today.end}),and(check_in_at.not.is.null,check_out_at.is.null)`,
            )
            .order("planned_at");
          break;
        case "upcoming":
          q = q.is("check_in_at", null).gte("planned_at", today.end).order("planned_at");
          break;
        case "completed":
          q = q.not("check_out_at", "is", null).order("check_out_at", { ascending: false });
          break;
        case "missed":
          q = q
            .is("check_in_at", null)
            .lt("planned_at", today.start)
            .order("planned_at", { ascending: false });
          break;
      }
      if (f.owner) q = q.eq("owner_id", f.owner);
      const { data, error, count } = await q;
      if (error) throw error;
      return { rows: (data ?? []) as unknown as Visit[], total: count ?? 0 };
    },
  });
}

export function useVisitCounts(orgId: string, timeZone: string, owner: string) {
  return useQuery({
    queryKey: [...visitsKey(orgId), "counts", owner],
    queryFn: async () => {
      const today = todayRange(timeZone);
      const base = () => {
        let q = getSupabase()
          .from("field_visits")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId)
          .is("check_out_at", null);
        if (owner) q = q.eq("owner_id", owner);
        return q;
      };
      const [t, m] = await Promise.all([
        base().or(
          `and(planned_at.gte.${today.start},planned_at.lt.${today.end}),check_in_at.not.is.null`,
        ),
        base().is("check_in_at", null).lt("planned_at", today.start),
      ]);
      for (const r of [t, m]) if (r.error) throw r.error;
      return { today: t.count ?? 0, missed: m.count ?? 0 };
    },
  });
}

/** My visits for today (planned today, or checked in and not yet out). */
export function useMyVisitsToday(orgId: string, userId: string, timeZone: string) {
  return useQuery({
    queryKey: [...visitsKey(orgId), "my-day", userId],
    enabled: !!userId,
    queryFn: async () => {
      const today = todayRange(timeZone);
      const { data, error } = await getSupabase()
        .from("field_visits")
        .select(visitSelect)
        .eq("org_id", orgId)
        .eq("owner_id", userId)
        .or(
          `and(planned_at.gte.${today.start},planned_at.lt.${today.end}),and(check_in_at.not.is.null,check_out_at.is.null)`,
        )
        .order("planned_at");
      if (error) throw error;
      return (data ?? []) as unknown as Visit[];
    },
  });
}

export function useLeadVisits(leadId: string) {
  return useQuery({
    queryKey: leadVisitsKey(leadId),
    enabled: !!leadId,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("field_visits")
        .select(visitSelect)
        .eq("lead_id", leadId)
        .order("planned_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as Visit[];
    },
  });
}

/** A short-lived link to a private visit photo. */
export function usePhotoUrl(path: string | null) {
  return useQuery({
    queryKey: ["visit-photo", path],
    enabled: !!path,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .storage.from(PHOTO_BUCKET)
        .createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

export function useRefreshVisits() {
  const queryClient = useQueryClient();
  return (orgId: string, leadId?: string | null) => {
    queryClient.invalidateQueries({ queryKey: visitsKey(orgId) });
    queryClient.invalidateQueries({ queryKey: notificationsKey(orgId) });
    if (leadId) {
      queryClient.invalidateQueries({ queryKey: leadVisitsKey(leadId) });
      queryClient.invalidateQueries({ queryKey: leadEventsKey(leadId) });
    }
  };
}

/** Check in: asks for GPS, then records the visit start. Works without location too. */
export function useCheckIn() {
  const refresh = useRefreshVisits();
  return useMutation({
    mutationFn: async (v: Visit) => {
      const loc = await getLocation();
      const { error } = await getSupabase().rpc("check_in_visit", {
        p_id: v.id,
        p_lat: loc.lat as number,
        p_lng: loc.lng as number,
        p_accuracy_m: loc.accuracy as number,
        p_location_status: loc.status,
      });
      if (error) throw error;
      return loc;
    },
    onSuccess: (loc, v) => {
      if (loc.status === "ok")
        toast.success(`Checked in. Location saved (within ${Math.round(loc.accuracy ?? 0)} m).`);
      else toast.warning(`Checked in. ${locationText[loc.status]}.`);
      refresh(v.org_id, v.lead_id);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}
