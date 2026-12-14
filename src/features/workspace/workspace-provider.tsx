"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { useAuth } from "@/features/auth/auth-provider";
import { isOrgWritable, trialDaysLeft } from "@/features/workspace/trial";
import { getSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";

export type Role = "admin" | "manager" | "executive";
export type Organization = Tables<"organizations">;
export type MyMembership = Pick<Tables<"memberships">, "id" | "org_id" | "role" | "manager_id"> & {
  organization: Organization;
};

const STORAGE_KEY = "closerly.currentOrgId";

export const myMembershipsKey = (userId: string | undefined) => ["my-memberships", userId] as const;

async function fetchMyMemberships(userId: string): Promise<MyMembership[]> {
  const { data, error } = await getSupabase()
    .from("memberships")
    .select("id, org_id, role, manager_id, organization:organizations(*)")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("joined_at");
  if (error) throw error;
  return (data ?? []).filter((m) => m.organization) as unknown as MyMembership[];
}

type WorkspaceState = {
  memberships: MyMembership[];
  current: MyMembership | null;
  org: Organization | null;
  role: Role | null;
  /** False when the trial has ended: the database rejects changes. */
  canWrite: boolean;
  trialDaysLeft: number | null;
  loading: boolean;
  error: unknown;
  setCurrentOrg: (orgId: string) => void;
  refetch: () => Promise<unknown>;
};

const WorkspaceContext = createContext<WorkspaceState | null>(null);

function readStoredOrg(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(STORAGE_KEY);
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [selected, setSelected] = useState<string | null>(readStoredOrg);

  const query = useQuery({
    queryKey: myMembershipsKey(user?.id),
    queryFn: () => fetchMyMemberships(user!.id),
    enabled: !!user,
  });

  const setCurrentOrg = useCallback((orgId: string) => {
    window.localStorage.setItem(STORAGE_KEY, orgId);
    setSelected(orgId);
  }, []);

  const value = useMemo<WorkspaceState>(() => {
    const memberships = query.data ?? [];
    const current = memberships.find((m) => m.org_id === selected) ?? memberships[0] ?? null;
    const org = current?.organization ?? null;
    return {
      memberships,
      current,
      org,
      role: (current?.role as Role | undefined) ?? null,
      canWrite: org ? isOrgWritable(org) : false,
      trialDaysLeft: org && org.status === "trialing" ? trialDaysLeft(org) : null,
      loading: query.isPending,
      error: query.error,
      setCurrentOrg,
      refetch: query.refetch,
    };
  }, [query.data, query.isPending, query.error, query.refetch, selected, setCurrentOrg]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside <WorkspaceProvider>");
  return ctx;
}

/** For pages that only render once a workspace is loaded (inside the app shell). */
export function useCurrentOrg() {
  const ws = useWorkspace();
  if (!ws.org || !ws.role || !ws.current) throw new Error("No current workspace");
  return { ...ws, org: ws.org, role: ws.role, current: ws.current };
}
