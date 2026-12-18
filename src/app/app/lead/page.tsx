import type { Metadata } from "next";
import { Suspense } from "react";

import { LeadProfile } from "@/features/leads/lead-profile";

export const metadata: Metadata = { title: "Lead" };

export default function Page() {
  return (
    <Suspense>
      <LeadProfile />
    </Suspense>
  );
}
