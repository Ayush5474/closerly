import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Pipeline" };

export default function PipelinePage() {
  return (
    <PagePlaceholder
      title="Pipeline"
      description="Deals by stage on a drag-and-drop board."
      phase={3}
      comingSoon={[
        "Drag-and-drop board by stage",
        "Column totals",
        "Owner filter",
        "Won / lost with lost reason",
        "Open / Won / Lost list view",
      ]}
    />
  );
}
