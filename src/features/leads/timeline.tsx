"use client";

import { formatDistanceToNow } from "date-fns";

import { statusInfo } from "@/features/leads/constants";
import type { LeadEvent } from "@/features/leads/queries";
import { formatDate } from "@/lib/format";

type Names = {
  people: Map<string, string>;
  reasons: Map<string, string>;
  stages?: Map<string, string>;
  outcomes?: Map<string, string>;
};

const typeLabel = (t: unknown) =>
  ({
    call: "Call",
    whatsapp: "WhatsApp",
    email: "Email",
    meeting: "Meeting",
    demo: "Demo",
    task: "Task",
  })[String(t)] ?? "Activity";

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
    case "activity_planned":
      return `${typeLabel(d.type)} planned: “${d.title}”${d.owner_id ? ` for ${person(d.owner_id)}` : ""}`;
    case "activity_logged":
    case "activity_completed": {
      const outcome =
        typeof d.outcome_id === "string" ? ` – ${names.outcomes?.get(d.outcome_id) ?? ""}` : "";
      const call =
        d.call_direction && typeof d.call_duration_sec === "number"
          ? ` (${d.call_direction}, ${Math.floor(d.call_duration_sec / 60)}m ${d.call_duration_sec % 60}s)`
          : d.call_direction
            ? ` (${d.call_direction})`
            : "";
      const note = d.notes ? `: “${String(d.notes).slice(0, 140)}”` : "";
      return `${typeLabel(d.type)} done: “${d.title}”${call}${outcome}${note}`;
    }
    case "visit_planned":
      return `Visit planned${d.purpose ? `: “${d.purpose}”` : ""}${d.owner_id ? ` for ${person(d.owner_id)}` : ""}`;
    case "visit_rescheduled":
      return "Visit rescheduled";
    case "visit_checked_in":
      return d.location === "ok"
        ? `Checked in at the visit (location saved${typeof d.accuracy_m === "number" ? `, within ${d.accuracy_m} m` : ""})`
        : "Checked in at the visit (location not available)";
    case "visit_checked_out": {
      const extra = [
        typeof d.minutes === "number" ? `${d.minutes} min` : null,
        d.outcome ? `“${d.outcome}”` : null,
        d.next_step ? `next: ${d.next_step}` : null,
      ].filter(Boolean);
      return `Visit finished${extra.length ? `: ${extra.join(" · ")}` : ""}`;
    }
    case "activity_reopened":
      return `${typeLabel(d.type)} reopened: “${d.title}”`;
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
