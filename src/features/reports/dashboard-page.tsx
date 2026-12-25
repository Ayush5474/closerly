"use client";

import { AlertTriangle, Briefcase, IndianRupee, Sparkles, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Bar } from "@/features/reports/bar";
import { PeriodPicker } from "@/features/reports/period-picker";
import { periodRange, periods, type Period } from "@/features/reports/periods";
import { useDashboard, type Dashboard, type DashboardMember } from "@/features/reports/queries";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export function DashboardPage() {
  const { org, role } = useCurrentOrg();
  const [period, setPeriod] = useState<Period>("month");
  const range = useMemo(() => periodRange(period, org.timezone), [period, org.timezone]);
  const dash = useDashboard(org.id, range);
  const label = periods.find((p) => p.value === period)!.label.toLowerCase();
  const money = (v: number) => formatMoney(v, org.currency);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {role === "admin" ? "The whole workspace" : "You and your team"}
          </p>
        </div>
        <PeriodPicker value={period} onChange={(p) => p !== "custom" && setPeriod(p)} />
      </div>

      {dash.isError ? (
        <Card>
          <CardContent className="flex items-center justify-between gap-3 text-sm">
            <span role="alert">{errorMessage(dash.error)}</span>
            <Button variant="outline" size="sm" onClick={() => dash.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : !dash.data ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <div className={cn("space-y-5", dash.isFetching && "opacity-70 transition-opacity")}>
          <StatCards data={dash.data} label={label} money={money} />
          <div className="grid gap-5 lg:grid-cols-2">
            <TargetCard team={dash.data.team} money={money} isAdmin={role === "admin"} />
            <StageCard data={dash.data} label={label} money={money} />
          </div>
          <TeamCard team={dash.data.team} label={label} money={money} />
        </div>
      )}
    </div>
  );
}

function Stat({
  title,
  value,
  sub,
  icon,
  href,
  tone,
}: {
  title: string;
  value: string;
  sub?: string;
  icon: ReactNode;
  href?: string;
  tone?: "danger";
}) {
  const body = (
    <Card
      className={cn(
        "h-full gap-1 py-4",
        href && "transition-colors hover:bg-muted/40",
        tone === "danger" && "border-red-200",
      )}
    >
      <CardContent className="space-y-1 px-4">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{title}</span>
          {icon}
        </div>
        <p
          className={cn("text-2xl font-semibold tabular-nums", tone === "danger" && "text-red-600")}
        >
          {value}
        </p>
        {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="block rounded-xl">
      {body}
    </Link>
  ) : (
    body
  );
}

function StatCards({
  data,
  label,
  money,
}: {
  data: Dashboard;
  label: string;
  money: (v: number) => string;
}) {
  const c = data.cards;
  const icon = "size-4";
  return (
    <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <Stat
        title="Total leads"
        value={c.total_leads.toLocaleString("en-IN")}
        sub={`${c.new_in_period} new ${label}`}
        icon={<Users className={icon} />}
        href="/app/leads"
      />
      <Stat
        title="New today"
        value={c.new_today.toLocaleString("en-IN")}
        sub="Leads added today"
        icon={<Sparkles className={icon} />}
      />
      <Stat
        title="Active deals"
        value={c.active_deals.toLocaleString("en-IN")}
        sub={`${money(c.active_value)} open`}
        icon={<Briefcase className={icon} />}
        href="/app/pipeline"
      />
      <Stat
        title="Won revenue"
        value={money(c.won_value)}
        sub={`${c.won_count} ${c.won_count === 1 ? "deal" : "deals"} won ${label}`}
        icon={<IndianRupee className={icon} />}
      />
      <Stat
        title="Overdue"
        value={c.overdue_activities.toLocaleString("en-IN")}
        sub="Activities past due"
        icon={<AlertTriangle className={icon} />}
        href="/app/activities?tab=overdue"
        tone={c.overdue_activities > 0 ? "danger" : undefined}
      />
    </section>
  );
}

function TargetCard({
  team,
  money,
  isAdmin,
}: {
  team: DashboardMember[];
  money: (v: number) => string;
  isAdmin: boolean;
}) {
  const withTarget = team.filter((m) => m.monthly_target > 0);
  // A manager's target already covers their team, so the total adds up everyone else's
  // targets (or only managers' when nobody else has one), to avoid counting twice.
  const people = withTarget.filter((m) => m.role !== "manager");
  const counted = people.length ? people : withTarget;
  const target = counted.reduce((s, m) => s + m.monthly_target, 0);
  const won = counted.reduce((s, m) => s + m.won_this_month, 0);
  const pct = target ? Math.round((won / target) * 100) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="size-4" /> Target progress
          <span className="text-sm font-normal text-muted-foreground">· this month</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {withTarget.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No monthly targets set yet.{" "}
            {isAdmin ? (
              <Link href="/app/team" className="text-primary underline-offset-4 hover:underline">
                Set targets on the Team page
              </Link>
            ) : (
              "Ask your admin to set targets on the Team page."
            )}
          </p>
        ) : (
          <>
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">Team total</span>
                <span className="tabular-nums">
                  {money(won)} of {money(target)} · <strong>{pct}%</strong>
                </span>
              </div>
              <Bar value={won} max={target} label="Team target progress" />
            </div>
            <ul className="space-y-3">
              {withTarget.map((m) => {
                const p = Math.round((m.won_this_month / m.monthly_target) * 100);
                return (
                  <li key={m.user_id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span>
                        {m.full_name}
                        {m.role === "manager" ? (
                          <span className="text-muted-foreground"> · team target</span>
                        ) : null}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        {money(m.won_this_month)} of {money(m.monthly_target)} · {p}%
                      </span>
                    </div>
                    <Bar
                      value={m.won_this_month}
                      max={m.monthly_target}
                      label={`${m.full_name} target progress`}
                      className={p >= 100 ? "bg-emerald-500" : undefined}
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function StageCard({
  data,
  label,
  money,
}: {
  data: Dashboard;
  label: string;
  money: (v: number) => string;
}) {
  const max = Math.max(0, ...data.stages.map((s) => s.value));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Stage breakdown</CardTitle>
      </CardHeader>
      <CardContent>
        {data.stages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pipeline stages yet.</p>
        ) : (
          <ul className="space-y-3">
            {data.stages.map((s) => (
              <li key={s.id} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span>
                    {s.name}
                    {s.is_won || s.is_lost ? (
                      <span className="text-muted-foreground"> · {label}</span>
                    ) : null}
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {s.count} {s.count === 1 ? "deal" : "deals"} · {money(s.value)}
                  </span>
                </div>
                <Bar
                  value={s.value}
                  max={max}
                  label={`${s.name} value`}
                  className={s.is_won ? "bg-emerald-500" : s.is_lost ? "bg-red-400" : undefined}
                />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted-foreground">
          Open stages show deals in them right now. Won and Lost show deals closed {label}.
        </p>
      </CardContent>
    </Card>
  );
}

function TeamCard({
  team,
  label,
  money,
}: {
  team: DashboardMember[];
  label: string;
  money: (v: number) => string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Team activity <span className="text-sm font-normal text-muted-foreground">· {label}</span>
        </CardTitle>
      </CardHeader>
      <CardContent
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Team activity table"
      >
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Person</th>
              <th className="px-3 py-2 text-right font-medium">Activities done</th>
              <th className="px-3 py-2 text-right font-medium">Visits done</th>
              <th className="px-3 py-2 text-right font-medium">Deals won</th>
              <th className="px-3 py-2 text-right font-medium">Won value</th>
              <th className="py-2 pl-3 text-right font-medium">Overdue</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {team.map((m) => (
              <tr key={m.user_id}>
                <td className="py-2 pr-3">
                  {m.full_name}
                  <span className="ml-1 text-xs text-muted-foreground capitalize">{m.role}</span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{m.activities_done}</td>
                <td className="px-3 py-2 text-right tabular-nums">{m.visits_done}</td>
                <td className="px-3 py-2 text-right tabular-nums">{m.deals_won}</td>
                <td className="px-3 py-2 text-right tabular-nums">{money(m.won_value)}</td>
                <td
                  className={cn(
                    "py-2 pl-3 text-right tabular-nums",
                    m.overdue > 0 && "font-medium text-red-600",
                  )}
                >
                  {m.overdue}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
