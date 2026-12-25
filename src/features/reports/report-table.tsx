"use client";

import { Bar } from "@/features/reports/bar";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Column<R> = {
  key: keyof R & string;
  label: string;
  kind?: "text" | "count" | "money" | "pct";
  /** Show a small bar under the number, scaled to the largest value in the column. */
  bar?: boolean;
};

export function formatCell(value: unknown, kind: Column<never>["kind"], currency: string): string {
  if (value === null || value === undefined) return "—";
  switch (kind) {
    case "money":
      return formatMoney(Number(value), currency);
    case "pct":
      return `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 1 })}%`;
    case "count":
      return Number(value).toLocaleString("en-IN");
    default:
      return String(value);
  }
}

/** Sum of a column, for the Total row (not for % columns). */
export function columnTotal<R>(rows: R[], key: keyof R): number {
  return rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);
}

export function ReportTable<R extends Record<string, unknown>>({
  caption,
  columns,
  rows,
  rowKey,
  currency,
  totals,
}: {
  caption: string;
  columns: Column<R>[];
  rows: R[];
  rowKey: (r: R, i: number) => string;
  currency: string;
  /** Values for the Total row. Omitted = no Total row. */
  totals?: Partial<Record<keyof R, number | string>>;
}) {
  const max = Object.fromEntries(
    columns.map((c) => [c.key, Math.max(0, ...rows.map((r) => Number(r[c.key] ?? 0)))]),
  );
  const numeric = (c: Column<R>) => c.kind && c.kind !== "text";
  return (
    // Focusable so keyboard users can scroll wide tables sideways on small screens.
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn("px-2 py-2 font-medium first:pl-0", numeric(c) && "text-right")}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={rowKey(r, i)}>
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn(
                    "px-2 py-2 align-top first:pl-0",
                    numeric(c) && "text-right tabular-nums",
                  )}
                >
                  {formatCell(r[c.key], c.kind, currency)}
                  {c.bar ? (
                    <div className="mt-1 ml-auto w-20">
                      <Bar
                        value={Number(r[c.key] ?? 0)}
                        max={max[c.key]}
                        label={`${c.label} bar`}
                      />
                    </div>
                  ) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {totals ? (
          <tfoot>
            <tr className="border-t-2 font-medium">
              {columns.map((c, i) => (
                <td
                  key={c.key}
                  className={cn("px-2 py-2 first:pl-0", numeric(c) && "text-right tabular-nums")}
                >
                  {i === 0
                    ? "Total"
                    : c.key in totals
                      ? formatCell(totals[c.key], c.kind, currency)
                      : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
