import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageSpinner } from "@/components/layout/app-gate";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function Page() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
