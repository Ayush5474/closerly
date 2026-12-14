import type { Metadata } from "next";
import { Suspense } from "react";

import { PagePlaceholder } from "@/components/layout/page-placeholder";
import { QueryParam } from "@/components/layout/query-param";

export const metadata: Metadata = { title: "Lead" };

export default function LeadPage() {
  return (
    <PagePlaceholder
      title="Lead profile"
      description="One lead, opened as /app/lead?id=..."
      phase={2}
      comingSoon={[
        "Profile and full timeline",
        "Activities, visits and deals",
        "Notes",
        "Reassign and convert to opportunity",
      ]}
    >
      <p className="text-sm">
        Lead id from the address bar:{" "}
        <Suspense fallback={<span>…</span>}>
          <QueryParam name="id" />
        </Suspense>
      </p>
    </PagePlaceholder>
  );
}
