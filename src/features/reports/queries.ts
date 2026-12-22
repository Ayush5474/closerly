"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { Range } from "@/features/reports/periods";
import { getSupabase } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type Fns = Database["public"]["Functions"];

export type DashboardCards = {
  total_leads: number;
  new_today: number;
  new_in_period: number;
  active_deals: number;
  active_value: number;
  won_count: number;
  won_value: number;
  overdue_activities: number;
};
export type DashboardStage = {
  id: string;
  name: string;
  is_won: boolean;
  is_lost: boolean;
  count: number;
  value: number;
};
export type DashboardMember = {
  user_id: string;
  full_name: string;
  role: "admin" | "manager" | "executive";
  monthly_target: number;
  won_this_month: number;
  activities_done: number;
  visits_done: number;
  deals_won: number;
  won_value: number;
  overdue: number;
};
export type Dashboard = {
  cards: DashboardCards;
  stages: DashboardStage[];
  team: DashboardMember[];
  month_start: string;
  month_end: string;
};

/** Numbers come back from Postgres as numbers or numeric strings; make them all numbers. */
function num<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] =
      typeof v === "string" && !k.endsWith("name") && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
  }
  return out as T;
}

export function useDashboard(orgId: string, range: Range) {
  return useQuery({
    queryKey: ["dashboard", orgId, range],
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Dashboard> => {
      const { data, error } = await getSupabase().rpc("dashboard_summary", {
        p_org: orgId,
        p_from: range.from,
        p_to: range.to,
      });
      if (error) throw error;
      const d = data as unknown as Dashboard;
      return {
        ...d,
        cards: num(d.cards),
        stages: d.stages.map(num),
        team: d.team.map(num),
      };
    },
  });
}

export const reportKinds = [
  { value: "leads", label: "Leads by source" },
  { value: "deals", label: "Won & lost deals" },
  { value: "activities", label: "Activities" },
  { value: "visits", label: "Field visits" },
] as const;
export type ReportKind = (typeof reportKinds)[number]["value"];

export type LeadsRow = Fns["report_leads_by_source"]["Returns"][number];
export type DealsRow = Fns["report_deals_by_owner"]["Returns"][number];
export type LostRow = Fns["report_lost_reasons"]["Returns"][number];
export type ActivitiesRow = Fns["report_activities_by_owner"]["Returns"][number];
export type VisitsRow = Fns["report_visits_by_owner"]["Returns"][number];

type ReportFn =
  | "report_leads_by_source"
  | "report_deals_by_owner"
  | "report_lost_reasons"
  | "report_activities_by_owner"
  | "report_visits_by_owner";

export function useReport<R extends Record<string, unknown>>(
  fn: ReportFn,
  orgId: string,
  range: Range | null,
  owner: string,
) {
  return useQuery({
    queryKey: ["report", fn, orgId, range, owner],
    enabled: !!range,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<R[]> => {
      const { data, error } = await getSupabase().rpc(fn, {
        p_org: orgId,
        p_from: range!.from,
        p_to: range!.to,
        ...(owner ? { p_owner: owner } : {}),
      });
      if (error) throw error;
      return ((data ?? []) as unknown as R[]).map(num);
    },
  });
}
