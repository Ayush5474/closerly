"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";

import { selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { usePeople } from "@/features/leads/queries";
import { downloadCsv } from "@/features/reports/csv";
import { PeriodPicker } from "@/features/reports/period-picker";
import {
  dateInputRange,
  periodDays,
  periodRange,
  type Period,
  type Range,
} from "@/features/reports/periods";
import {
  reportKinds,
  useReport,
  type ActivitiesRow,
  type DealsRow,
  type LeadsRow,
  type LostRow,
  type ReportKind,
  type VisitsRow,
} from "@/features/reports/queries";
import { columnTotal, ReportTable, type Column } from "@/features/reports/report-table";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { formatInTimeZone } from "date-fns-tz";
import { addDays } from "date-fns";

type Filters = {
  orgId: string;
  range: Range | null;
  owner: string;
  currency: string;
  fileTag: string;
};

export function ReportsPage() {
  const param = useSearchParams().get("report");
  const kind = (reportKinds.find((r) => r.value === param)?.value ?? "leads") as ReportKind;
  const { org, role } = useCurrentOrg();
  const people = usePeople(org.id, role);
  const [period, setPeriod] = useState<Period | "custom">("month");
  const [days, setDays] = useState(() => periodDays("month", org.timezone));
  const [owner, setOwner] = useState("");

  const range = useMemo(
    () =>
      period === "custom"
        ? dateInputRange(days.from, days.to, org.timezone)
        : periodRange(period, org.timezone),
    [period, days, org.timezone],
  );
  const fileTag = range
    ? `${formatInTimeZone(new Date(range.from), org.timezone, "yyyy-MM-dd")}-to-${formatInTimeZone(
        addDays(new Date(range.to), -1),
        org.timezone,
        "yyyy-MM-dd",
      )}`
    : "";
  const filters: Filters = { orgId: org.id, range, owner, currency: org.currency, fileTag };

  function changePeriod(p: Period | "custom") {
    // Switching to custom starts from the dates of the period that was showing.
    if (p === "custom" && period !== "custom") setDays(periodDays(period, org.timezone));
    setPeriod(p);
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">
          {role === "executive"
            ? "Your own numbers."
            : role === "admin"
              ? "Numbers for the whole workspace."
              : "Numbers for you and your team."}
        </p>
      </div>

      <nav
        className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0"
        aria-label="Report tabs"
      >
        {reportKinds.map((r) => (
          <Link
            key={r.value}
            href={`/app/reports?report=${r.value}`}
            aria-current={r.value === kind ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap",
              r.value === kind
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {r.label}
          </Link>
        ))}
      </nav>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-3">
          <PeriodPicker value={period} onChange={changePeriod} extra />
          {period === "custom" ? (
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="report-from">From</Label>
                <Input
                  id="report-from"
                  type="date"
                  value={days.from}
                  max={days.to || undefined}
                  onChange={(e) => setDays((d) => ({ ...d, from: e.target.value }))}
                  className="w-44"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="report-to">To</Label>
                <Input
                  id="report-to"
                  type="date"
                  value={days.to}
                  min={days.from || undefined}
                  onChange={(e) => setDays((d) => ({ ...d, to: e.target.value }))}
                  className="w-44"
                />
              </div>
              {!range ? (
                <p className="pb-2 text-sm text-destructive" role="alert">
                  Pick a start and end date (end on or after start).
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        {role !== "executive" ? (
          <div className="space-y-1.5 lg:w-56">
            <Label htmlFor="report-owner">Filter by person</Label>
            <select
              id="report-owner"
              className={selectClass}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            >
              <option value="">Everyone</option>
              {people.visibleOwners.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {kind === "leads" ? <LeadsReport f={filters} /> : null}
      {kind === "deals" ? <DealsReport f={filters} /> : null}
      {kind === "activities" ? <ActivitiesReport f={filters} /> : null}
      {kind === "visits" ? <VisitsReport f={filters} /> : null}
    </div>
  );
}

/** Rows as CSV: column labels as headers, raw numbers (no ₹ or commas) so Excel can add them up. */
function toCsv<R extends Record<string, unknown>>(
  columns: Column<R>[],
  rows: R[],
  totals?: Partial<Record<keyof R, number | string>>,
) {
  const line = (r: Partial<Record<keyof R, unknown>>) =>
    Object.fromEntries(columns.map((c) => [c.label, r[c.key] ?? ""]));
  const out = rows.map(line);
  if (totals) out.push({ ...line(totals), [columns[0].label]: "Total" });
  return out;
}

function ReportCard<R extends Record<string, unknown>>({
  title,
  note,
  file,
  f,
  query,
  columns,
  rowKey,
  totals,
  empty,
  children,
}: {
  title: string;
  note: string;
  file: string;
  f: Filters;
  query: {
    data?: R[];
    isError: boolean;
    error: unknown;
    isFetching: boolean;
    refetch: () => unknown;
  };
  columns: Column<R>[];
  rowKey: (r: R, i: number) => string;
  totals?: (rows: R[]) => Partial<Record<keyof R, number | string>>;
  empty: string;
  children?: ReactNode;
}) {
  const rows = query.data;
  const t = rows && rows.length && totals ? totals(rows) : undefined;
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle className="text-base">{title}</CardTitle>
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={!rows?.length}
          onClick={() =>
            rows && downloadCsv(`closerly-${file}-${f.fileTag}.csv`, toCsv(columns, rows, t))
          }
        >
          <Download className="size-4" /> CSV
        </Button>
      </CardHeader>
      <CardContent className={cn(query.isFetching && "opacity-70 transition-opacity")}>
        {!f.range ? (
          <p className="text-sm text-muted-foreground">Pick a date range to see this report.</p>
        ) : query.isError ? (
          <div className="flex items-center justify-between gap-3 text-sm">
            <span role="alert">{errorMessage(query.error)}</span>
            <Button variant="outline" size="sm" onClick={() => query.refetch()}>
              Try again
            </Button>
          </div>
        ) : !rows ? (
          <Skeleton className="h-40" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ReportTable
            caption={title}
            columns={columns}
            rows={rows}
            rowKey={rowKey}
            currency={f.currency}
            totals={t}
          />
        )}
        {children}
      </CardContent>
    </Card>
  );
}

const pct = (part: number, whole: number) => (whole ? Math.round((1000 * part) / whole) / 10 : 0);

function sums<R>(rows: R[], keys: (keyof R)[]) {
  return Object.fromEntries(keys.map((k) => [k, columnTotal(rows, k)])) as Partial<
    Record<keyof R, number>
  >;
}

// ---------------------------------------------------------------------------
// 1. Leads by source and status
// ---------------------------------------------------------------------------
const leadCols: Column<LeadsRow>[] = [
  { key: "source_name", label: "Source" },
  { key: "total", label: "Total", kind: "count", bar: true },
  { key: "prospects", label: "Prospect", kind: "count" },
  { key: "new_leads", label: "New", kind: "count" },
  { key: "contacted", label: "Contacted", kind: "count" },
  { key: "qualified", label: "Qualified", kind: "count" },
  { key: "not_interested", label: "Not interested", kind: "count" },
  { key: "converted", label: "Converted", kind: "count" },
  { key: "conversion_pct", label: "Conversion", kind: "pct" },
];

function LeadsReport({ f }: { f: Filters }) {
  const q = useReport<LeadsRow>("report_leads_by_source", f.orgId, f.range, f.owner);
  return (
    <ReportCard
      title="Leads by source and status"
      note="Leads and prospects added in this period, by where they came from and where they are now. Conversion = converted ÷ total."
      file="leads-by-source"
      f={f}
      query={q}
      columns={leadCols}
      rowKey={(r) => r.source_id ?? "none"}
      empty="No leads were added in this period."
      totals={(rows) => {
        const t = sums(rows, [
          "total",
          "prospects",
          "new_leads",
          "contacted",
          "qualified",
          "not_interested",
          "converted",
        ]);
        return { ...t, conversion_pct: pct(t.converted ?? 0, t.total ?? 0) };
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// 2. Won and lost deals
// ---------------------------------------------------------------------------
const dealCols: Column<DealsRow>[] = [
  { key: "owner_name", label: "Person" },
  { key: "won_count", label: "Won", kind: "count" },
  { key: "won_value", label: "Won value", kind: "money", bar: true },
  { key: "lost_count", label: "Lost", kind: "count" },
  { key: "lost_value", label: "Lost value", kind: "money" },
  { key: "win_rate_pct", label: "Win rate", kind: "pct" },
];
const lostCols: Column<LostRow>[] = [
  { key: "reason_name", label: "Lost reason" },
  { key: "lost_count", label: "Deals", kind: "count", bar: true },
  { key: "lost_value", label: "Value", kind: "money" },
];

function DealsReport({ f }: { f: Filters }) {
  const q = useReport<DealsRow>("report_deals_by_owner", f.orgId, f.range, f.owner);
  const lost = useReport<LostRow>("report_lost_reasons", f.orgId, f.range, f.owner);
  return (
    <div className="space-y-4">
      <ReportCard
        title="Won and lost deals"
        note="Deals closed in this period, by deal owner. Win rate = won ÷ (won + lost)."
        file="won-lost-deals"
        f={f}
        query={q}
        columns={dealCols}
        rowKey={(r) => r.owner_id ?? "none"}
        empty="No deals were won or lost in this period."
        totals={(rows) => {
          const t = sums(rows, ["won_count", "won_value", "lost_count", "lost_value"]);
          return {
            ...t,
            win_rate_pct: pct(t.won_count ?? 0, (t.won_count ?? 0) + (t.lost_count ?? 0)),
          };
        }}
      />
      <ReportCard
        title="Why deals were lost"
        note="Deals lost in this period, by the reason picked when they were marked Lost."
        file="lost-reasons"
        f={f}
        query={lost}
        columns={lostCols}
        rowKey={(r) => r.reason_id ?? "none"}
        empty="No deals were lost in this period."
        totals={(rows) => sums(rows, ["lost_count", "lost_value"])}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Activities per person
// ---------------------------------------------------------------------------
const activityCols: Column<ActivitiesRow>[] = [
  { key: "owner_name", label: "Person" },
  { key: "calls", label: "Calls", kind: "count" },
  { key: "whatsapp", label: "WhatsApp", kind: "count" },
  { key: "emails", label: "Emails", kind: "count" },
  { key: "meetings", label: "Meetings", kind: "count" },
  { key: "demos", label: "Demos", kind: "count" },
  { key: "tasks", label: "Tasks", kind: "count" },
  { key: "completed", label: "Total done", kind: "count", bar: true },
  { key: "pending", label: "Pending", kind: "count" },
  { key: "overdue", label: "Overdue now", kind: "count" },
];

function ActivitiesReport({ f }: { f: Filters }) {
  const q = useReport<ActivitiesRow>("report_activities_by_owner", f.orgId, f.range, f.owner);
  return (
    <ReportCard
      title="Activities per person"
      note="Done = completed in this period, by type. Pending = due in this period and not done yet. Overdue now = past due and not done, whatever the period."
      file="activities"
      f={f}
      query={q}
      columns={activityCols}
      rowKey={(r) => r.owner_id ?? "none"}
      empty="No activities in this period."
      totals={(rows) =>
        sums(rows, [
          "calls",
          "whatsapp",
          "emails",
          "meetings",
          "demos",
          "tasks",
          "completed",
          "pending",
          "overdue",
        ])
      }
    />
  );
}

// ---------------------------------------------------------------------------
// 4. Field visits per person
// ---------------------------------------------------------------------------
const visitCols: Column<VisitsRow>[] = [
  { key: "owner_name", label: "Person" },
  { key: "planned", label: "Planned", kind: "count" },
  { key: "done", label: "Done", kind: "count", bar: true },
  { key: "missed", label: "Missed", kind: "count" },
  { key: "upcoming", label: "Still to do", kind: "count" },
  { key: "expenses", label: "Expenses", kind: "money" },
];

function VisitsReport({ f }: { f: Filters }) {
  const q = useReport<VisitsRow>("report_visits_by_owner", f.orgId, f.range, f.owner);
  return (
    <ReportCard
      title="Field visits per person"
      note="Visits planned for this period. Done = checked in. Missed = planned before today and never checked in. Expenses = amounts entered at check-out."
      file="field-visits"
      f={f}
      query={q}
      columns={visitCols}
      rowKey={(r) => r.owner_id ?? "none"}
      empty="No visits were planned for this period."
      totals={(rows) => sums(rows, ["planned", "done", "missed", "upcoming", "expenses"])}
    />
  );
}
