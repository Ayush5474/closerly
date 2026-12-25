"use client";

import { ArrowLeft, Mail, Pencil, Phone, UserRoundCog } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LeadActivities } from "@/features/activities/lead-activities";
import { LeadVisits } from "@/features/visits/lead-visits";
import { ConvertButton, LeadDeals } from "@/features/deals/lead-deals";
import { AssignSheet } from "@/features/leads/assign-sheet";
import { LeadFormSheet } from "@/features/leads/lead-form-sheet";
import { useLead, useLeadEvents, usePeople } from "@/features/leads/queries";
import { StatusActions } from "@/features/leads/status-actions";
import { StatusBadge } from "@/features/leads/status-badge";
import { Timeline } from "@/features/leads/timeline";
import { nameMap, useMaster } from "@/features/masters/queries";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatMoney } from "@/lib/format";

export function LeadProfile() {
  const id = useSearchParams().get("id") ?? "";
  const { org, role, canWrite } = useCurrentOrg();
  const lead = useLead(id);
  const events = useLeadEvents(id);
  const people = usePeople(org.id, role);
  const sources = useMaster(org.id, "lead_sources");
  const industries = useMaster(org.id, "industries");
  const products = useMaster(org.id, "products");
  const reasons = useMaster(org.id, "lost_reasons");
  const stages = useMaster(org.id, "pipeline_stages");
  const outcomes = useMaster(org.id, "activity_outcomes");
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const names = useMemo(
    () => ({
      people: people.names,
      reasons: nameMap(reasons.data),
      stages: nameMap(stages.data),
      outcomes: nameMap(outcomes.data),
    }),
    [people.names, reasons.data, stages.data, outcomes.data],
  );

  if (!id) return <p className="text-sm text-muted-foreground">No lead selected.</p>;
  if (lead.isPending) return <Skeleton className="h-64 w-full max-w-4xl" />;
  if (lead.error) return <p className="text-sm text-destructive">{errorMessage(lead.error)}</p>;
  const l = lead.data;
  if (!l) {
    return (
      <div className="space-y-2 text-sm">
        <p>This lead doesn&apos;t exist, or it isn&apos;t assigned to you.</p>
        <Link href="/app/leads" className="text-primary underline underline-offset-4">
          Back to leads
        </Link>
      </div>
    );
  }

  const sourceName = l.source_id ? nameMap(sources.data).get(l.source_id) : null;
  const industryName = l.industry_id ? nameMap(industries.data).get(l.industry_id) : null;
  const productNames = l.product_ids.map((p) => nameMap(products.data).get(p)).filter(Boolean);
  const reason = l.lost_reason_id ? names.reasons.get(l.lost_reason_id) : null;
  const backTab = l.status === "prospect" ? "prospects" : "leads";

  const details: [string, React.ReactNode][] = [
    ["Company", l.company],
    [
      "Phone",
      l.phone && (
        <a
          href={`tel:${l.phone.replace(/\s/g, "")}`}
          className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
        >
          {l.phone}
        </a>
      ),
    ],
    [
      "Email",
      l.email && (
        <a
          href={`mailto:${l.email}`}
          className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
        >
          {l.email}
        </a>
      ),
    ],
    ["City / State", [l.city, l.state].filter(Boolean).join(", ")],
    ["Source", sourceName],
    ["Industry", industryName],
    ["Products", productNames.join(", ")],
    [
      "Estimated value",
      l.estimated_value != null ? formatMoney(l.estimated_value, org.currency) : null,
    ],
    ["Created", formatDate(l.created_at, org.timezone)],
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <Link
        href={`/app/leads?tab=${backTab}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to {backTab}
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{l.name}</h1>
            <StatusBadge status={l.status} />
            {l.tags.map((t) => (
              <Badge key={t} variant="outline">
                {t}
              </Badge>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Owner:{" "}
            <strong className="text-foreground">
              {l.owner_id ? (people.names.get(l.owner_id) ?? "…") : "Unassigned"}
            </strong>
            {reason && <> · Reason: {reason}</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {l.phone && (
            <Button asChild variant="outline" size="sm">
              <a href={`tel:${l.phone.replace(/\s/g, "")}`}>
                <Phone className="size-4" /> Call
              </a>
            </Button>
          )}
          {l.email && (
            <Button asChild variant="outline" size="sm">
              <a href={`mailto:${l.email}`}>
                <Mail className="size-4" /> Email
              </a>
            </Button>
          )}
          {role !== "executive" && (
            <Button
              variant="outline"
              size="sm"
              disabled={!canWrite}
              onClick={() => setAssigning(true)}
            >
              <UserRoundCog className="size-4" /> Reassign
            </Button>
          )}
          <Button variant="outline" size="sm" disabled={!canWrite} onClick={() => setEditing(true)}>
            <Pencil className="size-4" /> Edit
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ConvertButton lead={l} canWrite={canWrite} />
        <StatusActions lead={l} canWrite={canWrite} />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {details.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="text-sm break-words">{v || "—"}</dd>
                  </div>
                ))}
              </dl>
              {l.notes && (
                <div className="mt-4 rounded-md bg-muted/50 p-3 text-sm whitespace-pre-wrap">
                  <div className="mb-1 text-xs text-muted-foreground">Notes</div>
                  {l.notes}
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Deals</CardTitle>
            </CardHeader>
            <CardContent>
              <LeadDeals
                lead={l}
                role={role}
                canWrite={canWrite}
                currency={org.currency}
                timezone={org.timezone}
                stages={stages.data ?? []}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activities</CardTitle>
            </CardHeader>
            <CardContent>
              <LeadActivities lead={l} role={role} canWrite={canWrite} timeZone={org.timezone} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Field visits</CardTitle>
            </CardHeader>
            <CardContent>
              <LeadVisits
                lead={l}
                role={role}
                canWrite={canWrite}
                timeZone={org.timezone}
                currency={org.currency}
              />
            </CardContent>
          </Card>
        </div>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            {events.isPending ? (
              <Skeleton className="h-32 w-full" />
            ) : events.error ? (
              <p className="text-sm text-destructive">{errorMessage(events.error)}</p>
            ) : (
              <Timeline events={events.data} names={names} timezone={org.timezone} />
            )}
          </CardContent>
        </Card>
      </div>

      <LeadFormSheet
        orgId={org.id}
        role={role}
        currency={org.currency}
        open={editing}
        onOpenChange={setEditing}
        lead={l}
      />
      <AssignSheet
        orgId={org.id}
        role={role}
        leadIds={[l.id]}
        open={assigning}
        onOpenChange={setAssigning}
      />
    </div>
  );
}
