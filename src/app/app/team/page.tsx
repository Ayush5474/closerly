import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <PagePlaceholder
      title="Team"
      description="People in your workspace and who reports to whom."
      phase={1}
      comingSoon={[
        "Roles and reporting manager",
        "Deactivate a member",
        "Round-robin on/off and monthly target",
        "Invite links",
      ]}
    />
  );
}
