import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <PagePlaceholder
      title="Reports"
      description="Conversion, executive, activity and visit reports."
      phase={6}
      comingSoon={["Filters", "Charts", "CSV export"]}
    />
  );
}
