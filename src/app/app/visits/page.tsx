import type { Metadata } from "next";
import { Suspense } from "react";

import { VisitsPage } from "@/features/visits/visits-page";

export const metadata: Metadata = { title: "Visits" };

export default function Page() {
  return (
    <Suspense>
      <VisitsPage />
    </Suspense>
  );
}
