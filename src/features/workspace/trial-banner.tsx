"use client";

import Link from "next/link";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { cn } from "@/lib/utils";

/** Shows trial days left, or that the workspace is read-only after the trial. */
export function TrialBanner() {
  const { org, canWrite, trialDaysLeft, role } = useWorkspace();
  if (!org || org.status === "active") return null;

  if (!canWrite) {
    return (
      <div
        className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-900 md:px-8"
        role="alert"
      >
        <strong>Your free trial has ended.</strong> This workspace is read-only: you can view data
        but not change it.{" "}
        {role === "admin" ? (
          <Link
            href="/app/settings?tab=billing"
            className="font-medium underline underline-offset-4"
          >
            Go to Billing
          </Link>
        ) : (
          <span>Ask your admin to choose a plan.</span>
        )}
      </div>
    );
  }

  const days = trialDaysLeft ?? 0;
  const urgent = days <= 3;
  return (
    <div
      className={cn(
        "border-b px-4 py-2 text-sm md:px-8",
        urgent ? "border-amber-200 bg-amber-50 text-amber-900" : "bg-accent text-accent-foreground",
      )}
    >
      Free trial:{" "}
      <strong>{days <= 0 ? "ends today" : `${days} day${days === 1 ? "" : "s"} left`}</strong>.{" "}
      {role === "admin" && (
        <Link href="/app/settings?tab=billing" className="font-medium underline underline-offset-4">
          See plans
        </Link>
      )}
    </div>
  );
}
