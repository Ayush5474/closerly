import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageSpinner } from "@/components/layout/app-gate";
import { OnboardingForm } from "@/features/workspace/onboarding-form";

export const metadata: Metadata = { title: "Set up your workspace" };

export default function Page() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <OnboardingForm />
    </Suspense>
  );
}
