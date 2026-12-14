import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <PagePlaceholder
      title="Dashboard"
      description="How the team is doing at a glance."
      phase={6}
      comingSoon={[
        "Total leads and new today",
        "Active deals and won revenue",
        "Target progress",
        "Stage breakdown",
        "Team activity",
      ]}
    />
  );
}
