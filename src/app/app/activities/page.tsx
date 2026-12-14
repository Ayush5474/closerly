import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Activities" };

export default function ActivitiesPage() {
  return (
    <PagePlaceholder
      title="Activities"
      description="Calls, meetings, demos and tasks."
      phase={4}
      comingSoon={[
        "Today / Upcoming / Overdue / Completed",
        "Call Log",
        "Tap-to-call and WhatsApp buttons that ask for the outcome",
      ]}
    />
  );
}
