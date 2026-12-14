"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WorkspaceSettingsForm } from "@/features/settings/workspace-settings-form";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const tabs = [
  { id: "workspace", label: "Workspace" },
  { id: "masters", label: "Masters" },
  { id: "billing", label: "Billing" },
] as const;

const planLabel: Record<string, string> = {
  trial: "Free trial",
  starter: "Starter",
  growth: "Growth",
  pro: "Pro",
};

export function SettingsPage() {
  const { org, role, canWrite, trialDaysLeft } = useCurrentOrg();
  const tab = useSearchParams().get("tab") ?? "workspace";

  if (role !== "admin") {
    return <p className="text-sm text-muted-foreground">Only admins can open Settings.</p>;
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <nav className="flex gap-1 border-b" aria-label="Settings sections">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/app/settings?tab=${t.id}`}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
              tab === t.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "workspace" && <WorkspaceSettingsForm key={org.id} org={org} canWrite={canWrite} />}

      {tab === "masters" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Masters</CardTitle>
            <CardDescription>
              Lead sources, industries, products, pipeline stages, lost reasons and activity
              outcomes.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Coming in Phase 2.</CardContent>
        </Card>
      )}

      {tab === "billing" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              Billing <Badge variant="secondary">Placeholder</Badge>
            </CardTitle>
            <CardDescription>Online payment is not available yet.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              Current plan: <strong>{planLabel[org.plan] ?? org.plan}</strong>
            </p>
            {org.status === "trialing" && (
              <p>
                {canWrite
                  ? `Trial ends on ${formatDate(org.trial_ends_at, org.timezone)} (${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"} left).`
                  : `Trial ended on ${formatDate(org.trial_ends_at, org.timezone)}. The workspace is read-only.`}
              </p>
            )}
            <p className="text-muted-foreground">
              Starter, Growth and Pro plans (per user / month) will be listed here in Phase 7. To
              upgrade now, contact us.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
