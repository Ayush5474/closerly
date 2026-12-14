import type { Metadata } from "next";
import Link from "next/link";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage() {
  return (
    <PagePlaceholder
      title="Leads"
      description="Prospects and leads, with search, filters and bulk actions."
      phase={2}
      comingSoon={[
        "Tabs: Prospects | Leads",
        "Search, filters and pagination",
        "Bulk assign and round-robin",
        "CSV import with preview and duplicate check",
      ]}
    >
      <p className="text-sm">
        Example lead profile link:{" "}
        <Link href="/app/lead?id=demo-lead-1" className="text-primary underline underline-offset-4">
          /app/lead?id=demo-lead-1
        </Link>
      </p>
    </PagePlaceholder>
  );
}
