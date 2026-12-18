import type { Metadata } from "next";
import { Suspense } from "react";

import { ActivitiesPage } from "@/features/activities/activities-page";

export const metadata: Metadata = { title: "Activities" };

export default function Page() {
  return (
    <Suspense>
      <ActivitiesPage />
    </Suspense>
  );
}
