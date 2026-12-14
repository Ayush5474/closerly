import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PagePlaceholder
      title="Settings"
      description="Workspace settings, masters and billing."
      phase={2}
      comingSoon={[
        "Workspace name, currency and timezone (Phase 1)",
        "Masters: sources, industries, products, stages, lost reasons, outcomes (Phase 2)",
        "Billing placeholder (Phase 7)",
      ]}
    />
  );
}
