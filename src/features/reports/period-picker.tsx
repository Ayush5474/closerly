"use client";

import { periods, type Period } from "@/features/reports/periods";
import { cn } from "@/lib/utils";

/** Today / This week / This month / Last month, as a row of buttons. */
export function PeriodPicker({
  value,
  onChange,
  extra,
}: {
  value: Period | "custom";
  onChange: (p: Period | "custom") => void;
  /** Adds a "Custom dates" option (used on Reports). */
  extra?: boolean;
}) {
  const options = extra
    ? [...periods, { value: "custom" as const, label: "Custom dates" }]
    : [...periods];
  return (
    <div
      role="radiogroup"
      aria-label="Period"
      className="inline-flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1"
    >
      {options.map((p) => (
        <button
          key={p.value}
          type="button"
          role="radio"
          aria-checked={value === p.value}
          onClick={() => onChange(p.value)}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm whitespace-nowrap",
            value === p.value
              ? "bg-background font-medium text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
