"use client";

import { formatDistanceToNow } from "date-fns";

import { statusInfo } from "@/features/leads/constants";
import type { LeadEvent } from "@/features/leads/queries";
import { formatDate } from "@/lib/format";

type Names = {
  people: Map<string, string>;
  reasons: Map<string, string>;
  stages?: Map<string, string>;
};

function describe(e: LeadEvent, names: Names): string {
  const d = (e.data ?? {}) as Record<string, unknown>;
  const person = (id: unknown) =>
    typeof id === "string" ? (names.people.get(id) ?? "someone") : "nobody";
  const stage = (id: unknown) =>
    typeof id === "string" ? (names.stages?.get(id) ?? "a stage") : "a stage";
  switch (e.event_type) {
    case "created": {
      const via = d.via === "import" ? " (CSV import)" : "";
      return `Created as ${statusInfo(String(d.status)).label.toLowerCase()}${via}${d.owner_id ? `, assigned to ${person(d.owner_id)}` : ""}`;
    }
    case "assigned":
      return `Assigned to ${person(d.to)}${d.from ? ` (was ${person(d.from)})` : ""}${d.via === "round_robin" ? " by round-robin" : ""}`;
    case "status_changed": {
      const reason =
        typeof d.reason_id === "string" && d.to === "not_interested"
          ? ` – ${names.reasons.get(d.reason_id) ?? ""}`
          : "";
      const note = d.note ? `: “${d.note}”` : "";
      return `Status: ${statusInfo(String(d.from)).label} → ${statusInfo(String(d.to)).label}${reason}${note}`;
    }
    case "notes_updated":
      return d.notes ? `Notes updated: “${String(d.notes).slice(0, 140)}”` : "Notes cleared";
    case "updated":
      return `Updated ${Array.isArray(d.fields) ? d.fields.join(", ") : "details"}`;
    case "deal_created":
      return `Deal “${d.title}” created in ${stage(d.stage_id)}${d.owner_id ? `, owner ${person(d.owner_id)}` : ""}`;
    case "deal_stage_changed": {
      const reason =
        typeof d.reason_id === "string" ? ` – ${names.reasons.get(d.reason_id) ?? ""}` : "";
      const note = d.note ? `: “${d.note}”` : "";
      return `Deal “${d.title}”: ${stage(d.from)} → ${stage(d.to)}${reason}${note}`;
    }
    case "deal_assigned":
      return `Deal “${d.title}” assigned to ${person(d.to)}${d.from ? ` (was ${person(d.from)})` : ""}`;
    case "deal_updated":
      return `Deal “${d.title}”: updated ${Array.isArray(d.fields) ? d.fields.join(", ") : "details"}`;
    default:
      return e.event_type.replace(/_/g, " ");
  }
}

export function Timeline({
  events,
  names,
  timezone,
}: {
  events: LeadEvent[];
  names: Names;
  timezone: string;
}) {
  if (events.length === 0) return <p className="text-sm text-muted-foreground">No history yet.</p>;
  return (
    <ol className="relative space-y-4 border-l pl-5">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-background bg-primary" />
          <p className="text-sm">{describe(e, names)}</p>
          <p className="text-xs text-muted-foreground" title={formatDate(e.created_at, timezone)}>
            {e.actor_id ? `${names.people.get(e.actor_id) ?? "Someone"} · ` : ""}
            {formatDistanceToNow(new Date(e.created_at), { addSuffix: true })}
          </p>
        </li>
      ))}
    </ol>
  );
}
