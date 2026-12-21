import { cn } from "@/lib/utils";

/** A simple horizontal bar: no chart library needed, light on phones. */
export function Bar({
  value,
  max,
  className,
  label,
}: {
  value: number;
  max: number;
  className?: string;
  label: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <div
        className={cn("h-full rounded-full bg-primary", className)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
