import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "My Day" };

export default function MyDayPage() {
  return (
    <PagePlaceholder
      title="My Day"
      description="Your plan for today: follow-ups, overdue work and visits."
      phase={4}
      comingSoon={[
        "Today's follow-ups",
        "Overdue items",
        "Planned visits",
        "Quick log call",
        "Progress bar for the day",
      ]}
    />
  );
}
