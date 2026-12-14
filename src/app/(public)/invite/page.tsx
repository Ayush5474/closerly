import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageSpinner } from "@/components/layout/app-gate";
import { InviteView } from "@/features/invite/invite-view";

export const metadata: Metadata = { title: "Join workspace" };

export default function Page() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <InviteView />
    </Suspense>
  );
}
