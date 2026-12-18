"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ACTIVITY_PAGE_SIZE, type ActivityTab } from "@/features/activities/constants";
import { todayRange } from "@/features/activities/time";
import { leadEventsKey } from "@/features/leads/queries";
import { notificationsKey } from "@/features/notifications/queries";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";

export type Activity = Tables<"activities"> & {
  lead: { name: string; company: string | null } | null;
};

export type ActivityFilters = {
  tab: ActivityTab;
  type: string; // "" = any
  owner: string; // "" = anyone (that this user can see), or a user id
  page: number;
};

export const activitiesKey = (orgId: string) => ["activities", orgId] as const;
export const leadActivitiesKey = (leadId: string) => ["lead-activities", leadId] as const;

const activitySelect = "*, lead:leads(name, company)";

export function useActivities(orgId: string, timeZone: string, f: ActivityFilters) {
  return useQuery({
    queryKey: [...activitiesKey(orgId), "list", f],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const now = new Date().toISOString();
      const today = todayRange(timeZone);
      let q = getSupabase()
        .from("activities")
        .select(activitySelect, { count: "exact" })
        .eq("org_id", orgId)
        .range((f.page - 1) * ACTIVITY_PAGE_SIZE, f.page * ACTIVITY_PAGE_SIZE - 1);

      switch (f.tab) {
        case "today":
          q = q
            .is("completed_at", null)
            .gte("due_at", today.start)
            .lt("due_at", today.end)
            .order("due_at");
          break;
        case "upcoming":
          q = q.is("completed_at", null).gte("due_at", today.end).order("due_at");
          break;
        case "overdue":
          q = q.is("completed_at", null).lt("due_at", now).order("due_at");
          break;
        case "completed":
          q = q.not("completed_at", "is", null).order("completed_at", { ascending: false });
          break;
        case "calls":
          q = q
            .eq("type", "call")
            .not("completed_at", "is", null)
            .order("completed_at", { ascending: false });
          break;
      }
      if (f.type && f.tab !== "calls") q = q.eq("type", f.type);
      if (f.owner) q = q.eq("owner_id", f.owner);

      const { data, error, count } = await q;
      if (error) throw error;
      return { rows: (data ?? []) as unknown as Activity[], total: count ?? 0 };
    },
  });
}

/** Counts for the Activities tabs (open work only). */
export function useActivityCounts(orgId: string, timeZone: string, owner: string) {
  return useQuery({
    queryKey: [...activitiesKey(orgId), "counts", owner],
    queryFn: async () => {
      const now = new Date().toISOString();
      const today = todayRange(timeZone);
      const base = () => {
        let q = getSupabase()
          .from("activities")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId)
          .is("completed_at", null);
        if (owner) q = q.eq("owner_id", owner);
        return q;
      };
      const [t, u, o] = await Promise.all([
        base().gte("due_at", today.start).lt("due_at", today.end),
        base().gte("due_at", today.end),
        base().lt("due_at", now),
      ]);
      for (const r of [t, u, o]) if (r.error) throw r.error;
      return { today: t.count ?? 0, upcoming: u.count ?? 0, overdue: o.count ?? 0 };
    },
  });
}

/** Everything for My Day: today's open items, overdue items, and today's progress. */
export function useMyDay(orgId: string, userId: string, timeZone: string) {
  return useQuery({
    queryKey: [...activitiesKey(orgId), "my-day", userId],
    queryFn: async () => {
      const now = new Date().toISOString();
      const today = todayRange(timeZone);
      const sb = getSupabase();
      const mine = () =>
        sb.from("activities").select(activitySelect).eq("org_id", orgId).eq("owner_id", userId);
      const [todayOpen, overdue, dueToday, doneToday] = await Promise.all([
        mine()
          .is("completed_at", null)
          .gte("due_at", now)
          .lt("due_at", today.end)
          .order("due_at")
          .limit(100),
        mine().is("completed_at", null).lt("due_at", now).order("due_at").limit(100),
        // Progress: activities due today (done or not) plus anything logged as done today.
        sb
          .from("activities")
          .select("id, completed_at")
          .eq("org_id", orgId)
          .eq("owner_id", userId)
          .gte("due_at", today.start)
          .lt("due_at", today.end),
        sb
          .from("activities")
          .select("id")
          .eq("org_id", orgId)
          .eq("owner_id", userId)
          .gte("completed_at", today.start)
          .lt("completed_at", today.end),
      ]);
      for (const r of [todayOpen, overdue, dueToday, doneToday]) if (r.error) throw r.error;
      const planned = new Set((dueToday.data ?? []).map((a) => a.id));
      const done = new Set((doneToday.data ?? []).map((a) => a.id));
      const total = new Set([...planned, ...done]).size;
      return {
        today: (todayOpen.data ?? []) as unknown as Activity[],
        overdue: (overdue.data ?? []) as unknown as Activity[],
        progress: { done: done.size, total },
      };
    },
  });
}

export function useLeadActivities(leadId: string) {
  return useQuery({
    queryKey: leadActivitiesKey(leadId),
    enabled: !!leadId,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("activities")
        .select(activitySelect)
        .eq("lead_id", leadId)
        .order("completed_at", { ascending: true, nullsFirst: true })
        .order("due_at", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as Activity[];
    },
  });
}

/** Leads the user can pick when logging an activity without opening a lead first. */
export function useLeadSearch(orgId: string, search: string) {
  const s = search.replace(/[,()*%\\:"']/g, " ").trim();
  return useQuery({
    queryKey: ["lead-search", orgId, s],
    enabled: s.length >= 2,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("leads")
        .select("id, name, company, phone")
        .eq("org_id", orgId)
        .or(`name.ilike.*${s}*,company.ilike.*${s}*,phone.ilike.*${s}*`)
        .order("name")
        .limit(8);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Refresh every list that shows activities, plus the lead timeline and the bell. */
export function useRefreshActivities() {
  const queryClient = useQueryClient();
  return (orgId: string, leadId?: string | null) => {
    queryClient.invalidateQueries({ queryKey: activitiesKey(orgId) });
    queryClient.invalidateQueries({ queryKey: notificationsKey(orgId) });
    if (leadId) {
      queryClient.invalidateQueries({ queryKey: leadActivitiesKey(leadId) });
      queryClient.invalidateQueries({ queryKey: leadEventsKey(leadId) });
    }
  };
}

export function useReopenActivity() {
  const refresh = useRefreshActivities();
  return useMutation({
    mutationFn: async (a: Activity) => {
      const { error } = await getSupabase().rpc("reopen_activity", { p_id: a.id });
      if (error) throw error;
    },
    onSuccess: (_, a) => {
      toast.success("Activity reopened.");
      refresh(a.org_id, a.lead_id);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}
