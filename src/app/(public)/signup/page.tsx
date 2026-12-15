import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageSpinner } from "@/components/layout/app-gate";
import { SignupForm } from "@/features/auth/signup-form";

export const metadata: Metadata = { title: "Sign up" };

export default function Page() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <SignupForm />
    </Suspense>
  );
}
