import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageSpinner } from "@/components/layout/app-gate";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <LoginForm />
    </Suspense>
  );
}
