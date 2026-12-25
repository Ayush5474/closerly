"use client";

import { CalendarPlus, MapPin, PhoneCall } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ActivityFormSheet,
  type ActivityFormMode,
} from "@/features/activities/activity-form-sheet";
import { ActivityItem } from "@/features/activities/activity-item";
import { useMyDay, type Activity } from "@/features/activities/queries";
import { useAuth } from "@/features/auth/auth-provider";
import { nameMap, useMaster } from "@/features/masters/queries";
import { useMyVisitsToday } from "@/features/visits/queries";
import { VisitCard } from "@/features/visits/visit-card";
import { InstallHint } from "@/features/pwa/install-hint";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatInTimeZone } from "date-fns-tz";

export function MyDay() {
  const { org, role, canWrite } = useCurrentOrg();
  const { user } = useAuth();
  const day = useMyDay(org.id, user?.id ?? "", org.timezone);
  const visits = useMyVisitsToday(org.id, user?.id ?? "", org.timezone);
  const outcomes = useMaster(org.id, "activity_outcomes");
  const outcomeNames = nameMap(outcomes.data);
  const [form, setForm] = useState<{ mode: ActivityFormMode; type?: string } | null>(null);
  const [editing, setEditing] = useState<Activity | null>(null);

  const firstName = String(user?.user_metadata?.full_name ?? "").split(" ")[0];
  const progress = day.data?.progress ?? { done: 0, total: 0 };
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  const list = (items: Activity[], empty: string) =>
    items.length === 0 ? (
      <p className="text-sm text-muted-foreground">{empty}</p>
    ) : (
      <ul className="divide-y">
        {items.map((a) => (
          <ActivityItem
            key={a.id}
            activity={a}
            timeZone={org.timezone}
            canWrite={canWrite}
            outcomeName={a.outcome_id ? outcomeNames.get(a.outcome_id) : undefined}
            onEdit={setEditing}
          />
        ))}
      </ul>
    );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {formatInTimeZone(new Date(), org.timezone, "EEEE, d MMMM")}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Good {greeting(org.timezone)}
            {firstName ? `, ${firstName}` : ""}
          </h1>
        </div>
        <div className="flex gap-2">
          <Button disabled={!canWrite} onClick={() => setForm({ mode: "log", type: "call" })}>
            <PhoneCall className="size-4" /> Quick log call
          </Button>
          <Button variant="outline" disabled={!canWrite} onClick={() => setForm({ mode: "plan" })}>
            <CalendarPlus className="size-4" /> Plan
          </Button>
        </div>
      </div>

      <InstallHint />

      <Card>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Today&apos;s progress</span>
            <span className="text-muted-foreground" data-testid="progress-text">
              {progress.done} of {progress.total} done
            </span>
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Today's progress"
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {day.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : day.error ? (
        <p className="text-sm text-destructive">{errorMessage(day.error)}</p>
      ) : (
        <>
          {day.data.overdue.length > 0 && (
            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="text-base text-destructive">
                  Overdue ({day.data.overdue.length})
                </CardTitle>
              </CardHeader>
              <CardContent>{list(day.data.overdue, "")}</CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Today&apos;s follow-ups ({day.data.today.length})
              </CardTitle>
            </CardHeader>
            <CardContent>{list(day.data.today, "Nothing else planned for today.")}</CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MapPin className="size-4" /> Today&apos;s visits ({visits.data?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {visits.isPending ? (
            <Skeleton className="h-16 w-full" />
          ) : visits.error ? (
            <p className="text-sm text-destructive">{errorMessage(visits.error)}</p>
          ) : visits.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No visits today.{" "}
              <Link
                href="/app/visits?tab=upcoming"
                className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
              >
                See upcoming visits
              </Link>
            </p>
          ) : (
            <ul className="divide-y">
              {visits.data.map((v) => (
                <VisitCard
                  key={v.id}
                  visit={v}
                  timeZone={org.timezone}
                  currency={org.currency}
                  canWrite={canWrite}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ActivityFormSheet
        orgId={org.id}
        role={role}
        timeZone={org.timezone}
        open={!!form}
        onOpenChange={(o) => !o && setForm(null)}
        mode={form?.mode}
        defaultType={form?.type}
      />
      <ActivityFormSheet
        orgId={org.id}
        role={role}
        timeZone={org.timezone}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        activity={editing}
      />
    </div>
  );
}

function greeting(timeZone: string) {
  const h = Number(formatInTimeZone(new Date(), timeZone, "H"));
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}
