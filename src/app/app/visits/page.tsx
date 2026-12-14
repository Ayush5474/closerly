import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Field visits" };

export default function VisitsPage() {
  return (
    <PagePlaceholder
      title="Field visits"
      description="Plan and record visits to customers."
      phase={5}
      comingSoon={[
        "Plan a visit",
        "GPS check-in and check-out",
        "Outcome, minutes of meeting and next step",
        "Expense and photo",
      ]}
    />
  );
}
