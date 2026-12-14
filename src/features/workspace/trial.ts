import type { Tables } from "@/types/database";

type Org = Pick<Tables<"organizations">, "status" | "trial_ends_at">;

/** Same rule as the database function org_is_writable(). */
export function isOrgWritable(org: Org, now = new Date()): boolean {
  if (org.status === "active") return true;
  return org.status === "trialing" && new Date(org.trial_ends_at) > now;
}

/** Whole days left in the trial (0 on the last day, negative once expired). */
export function trialDaysLeft(org: Org, now = new Date()): number {
  const ms = new Date(org.trial_ends_at).getTime() - now.getTime();
  return Math.ceil(ms / 86_400_000);
}
