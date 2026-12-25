"use client";

import { formatInTimeZone } from "date-fns-tz";
import { CalendarClock, LogIn, LogOut, MapPin, MapPinOff, Receipt } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDue, todayRange } from "@/features/activities/time";
import { useAuth } from "@/features/auth/auth-provider";
import { CheckOutSheet } from "@/features/visits/check-out-sheet";
import { locationText, mapLink, type LocationStatus } from "@/features/visits/geo";
import { useCheckIn, usePhotoUrl, type Visit } from "@/features/visits/queries";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export type VisitState = "planned" | "in_progress" | "done" | "missed";

export function visitState(v: Visit, timeZone: string): VisitState {
  if (v.check_out_at) return "done";
  if (v.check_in_at) return "in_progress";
  // Missed = planned for an earlier day and never started (same rule as the Missed tab).
  return new Date(v.planned_at) < new Date(todayRange(timeZone).start) ? "missed" : "planned";
}

const stateBadge: Record<VisitState, { label: string; className: string }> = {
  planned: { label: "Planned", className: "bg-blue-100 text-blue-800" },
  in_progress: { label: "In progress", className: "bg-amber-100 text-amber-800" },
  done: { label: "Done", className: "bg-emerald-100 text-emerald-800" },
  missed: { label: "Missed", className: "bg-red-100 text-red-800" },
};

/** One field visit with its check-in/out details and the next action for its owner. */
export function VisitCard({
  visit: v,
  timeZone,
  currency,
  canWrite,
  ownerName,
  showLead = true,
  onReschedule,
}: {
  visit: Visit;
  timeZone: string;
  currency: string;
  canWrite: boolean;
  ownerName?: string;
  showLead?: boolean;
  onReschedule?: (v: Visit) => void;
}) {
  const { user } = useAuth();
  const checkIn = useCheckIn();
  const [checkingOut, setCheckingOut] = useState(false);
  const state = visitState(v, timeZone);
  const mine = v.owner_id === user?.id;
  const time = (iso: string) => formatInTimeZone(new Date(iso), timeZone, "h:mm a").toLowerCase();
  const minutes =
    v.check_in_at && v.check_out_at
      ? Math.round((new Date(v.check_out_at).getTime() - new Date(v.check_in_at).getTime()) / 60000)
      : null;

  return (
    <li className="space-y-2 py-3" data-testid="visit-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {showLead && v.lead ? (
              <Link href={`/app/lead?id=${v.lead_id}`} className="font-medium hover:underline">
                {v.lead.name}
                {v.lead.company && (
                  <span className="font-normal text-muted-foreground"> · {v.lead.company}</span>
                )}
              </Link>
            ) : (
              <span className="font-medium">{v.purpose ?? "Field visit"}</span>
            )}
            <Badge variant="outline" className={cn("border-0", stateBadge[state].className)}>
              {stateBadge[state].label}
            </Badge>
          </div>
          <p className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
            <CalendarClock className="size-3" />
            {formatDue(v.planned_at, timeZone)}
            {showLead && v.purpose && <> · {v.purpose}</>}
            {v.lead?.city && <> · {v.lead.city}</>}
            {ownerName && <> · {ownerName}</>}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {state !== "done" && state !== "in_progress" && onReschedule && (
            <Button variant="ghost" size="sm" disabled={!canWrite} onClick={() => onReschedule(v)}>
              Reschedule
            </Button>
          )}
          {mine && !v.check_in_at && (
            <Button
              size="sm"
              disabled={!canWrite || checkIn.isPending}
              onClick={() => checkIn.mutate(v)}
            >
              <LogIn className="size-4" /> {checkIn.isPending ? "Getting location…" : "Check in"}
            </Button>
          )}
          {mine && state === "in_progress" && (
            <Button size="sm" disabled={!canWrite} onClick={() => setCheckingOut(true)}>
              <LogOut className="size-4" /> Check out
            </Button>
          )}
        </div>
      </div>

      {v.check_in_at && (
        <div className="space-y-1 rounded-md bg-muted/40 p-2.5 text-xs">
          <p className="flex flex-wrap items-center gap-1">
            <LogIn className="size-3" /> In {time(v.check_in_at)}
            {v.check_out_at && (
              <>
                {" · "}
                <LogOut className="size-3" /> Out {time(v.check_out_at)} ({minutes} min)
              </>
            )}
          </p>
          {v.check_in_location_status === "ok" &&
          v.check_in_lat != null &&
          v.check_in_lng != null ? (
            <a
              href={mapLink(v.check_in_lat, v.check_in_lng)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
            >
              <MapPin className="size-3" /> Check-in location on map
              {v.check_in_accuracy_m != null && ` (within ${Math.round(v.check_in_accuracy_m)} m)`}
            </a>
          ) : (
            <p className="flex items-center gap-1 font-medium text-amber-700">
              <MapPinOff className="size-3" />
              {
                locationText[
                  (v.check_in_location_status ?? "unavailable") as Exclude<LocationStatus, "ok">
                ]
              }
            </p>
          )}
          {v.outcome && (
            <p>
              <span className="text-muted-foreground">Outcome:</span> {v.outcome}
            </p>
          )}
          {v.mom && (
            <p className="whitespace-pre-wrap">
              <span className="text-muted-foreground">MOM:</span> {v.mom}
            </p>
          )}
          {v.next_step && (
            <p>
              <span className="text-muted-foreground">Next step:</span> {v.next_step}
            </p>
          )}
          {v.expense_amount != null && (
            <p className="flex items-center gap-1">
              <Receipt className="size-3" /> Expense {formatMoney(v.expense_amount, currency)}
              {v.expense_note && <span className="text-muted-foreground">({v.expense_note})</span>}
            </p>
          )}
          {v.photo_url && <VisitPhoto path={v.photo_url} />}
        </div>
      )}

      {mine && state === "in_progress" && (
        <CheckOutSheet
          visit={v}
          currency={currency}
          open={checkingOut}
          onOpenChange={setCheckingOut}
        />
      )}
    </li>
  );
}

function VisitPhoto({ path }: { path: string }) {
  const url = usePhotoUrl(path);
  if (!url.data)
    return (
      <p className="text-muted-foreground">
        {url.isError ? "Photo can't be shown." : "Loading photo…"}
      </p>
    );
  return (
    <a href={url.data} target="_blank" rel="noreferrer" className="block w-fit">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url.data}
        alt="Visit photo"
        className="mt-1 h-28 rounded-md border object-cover"
        data-testid="visit-photo"
      />
    </a>
  );
}
