"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";

export type Notification = Tables<"notifications">;

export const notificationsKey = (orgId: string) => ["notifications", orgId] as const;

/** How often the bell checks for new notifications while the app is open. */
export const BELL_REFRESH_MS = 60_000;

/**
 * Unread count for the bell. Each check first creates reminders for any of my activities that
 * became overdue, so they are waiting when I open the app.
 */
export function useUnreadCount(orgId: string) {
  return useQuery({
    queryKey: [...notificationsKey(orgId), "unread"],
    refetchInterval: BELL_REFRESH_MS,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const sb = getSupabase();
      const sync = await sb.rpc("sync_overdue_notifications", { p_org: orgId });
      if (sync.error) throw sync.error;
      const { count, error } = await sb
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId)
        .is("read_at", null);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export function useNotifications(orgId: string) {
  return useQuery({
    queryKey: [...notificationsKey(orgId), "list"],
    refetchInterval: BELL_REFRESH_MS,
    queryFn: async () => {
      const sb = getSupabase();
      await sb.rpc("sync_overdue_notifications", { p_org: orgId });
      const { data, error } = await sb
        .from("notifications")
        .select("*")
        .eq("org_id", orgId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMarkRead(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | "all") => {
      const sb = getSupabase();
      const { error } =
        id === "all"
          ? await sb.rpc("mark_all_notifications_read", { p_org: orgId })
          : await sb
              .from("notifications")
              .update({ read_at: new Date().toISOString() })
              .eq("id", id);
      if (error) throw error;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationsKey(orgId) }),
  });
}
