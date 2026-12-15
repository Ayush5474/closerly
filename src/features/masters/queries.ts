"use client";

import { useQuery } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";

export const masterTables = [
  { table: "lead_sources", label: "Lead sources", singular: "source" },
  { table: "industries", label: "Industries", singular: "industry" },
  { table: "products", label: "Products", singular: "product" },
  { table: "pipeline_stages", label: "Pipeline stages", singular: "stage" },
  { table: "lost_reasons", label: "Lost reasons", singular: "reason" },
  { table: "activity_outcomes", label: "Activity outcomes", singular: "outcome" },
] as const;

export type MasterTable = (typeof masterTables)[number]["table"];
export type MasterRow = Tables<"lead_sources">;
export type StageRow = Tables<"pipeline_stages">;

export const masterKey = (orgId: string, table: MasterTable) => ["masters", orgId, table] as const;

export function useMaster<T extends MasterTable>(orgId: string, table: T) {
  return useQuery({
    queryKey: masterKey(orgId, table),
    queryFn: async () => {
      // All master tables share the same columns (stages add a few), so one query shape fits all.
      const { data, error } = await getSupabase()
        .from(table as "lead_sources")
        .select("*")
        .eq("org_id", orgId)
        .order("position")
        .order("name");
      if (error) throw error;
      return (data ?? []) as unknown as T extends "pipeline_stages" ? StageRow[] : MasterRow[];
    },
    staleTime: 5 * 60_000,
  });
}

/** Map id -> name, for showing a master value. */
export function nameMap(rows: { id: string; name: string }[] | undefined): Map<string, string> {
  return new Map((rows ?? []).map((r) => [r.id, r.name]));
}
