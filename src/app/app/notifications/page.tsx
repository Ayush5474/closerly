import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/layout/page-placeholder";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <PagePlaceholder
      title="Notifications"
      description="Things that need your attention."
      phase={4}
      comingSoon={["Assigned to you", "Due today", "Overdue", "Unread count on the bell"]}
    />
  );
}
