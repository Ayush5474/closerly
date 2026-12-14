import type { Metadata } from "next";

import { PublicPlaceholder } from "@/components/layout/public-placeholder";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <PublicPlaceholder
      title="Start your free trial"
      description="Sign up, then create your workspace. 14-day free trial, no card needed. Built in Phase 1."
      phase={1}
      links={[
        { href: "/login", label: "Already have an account? Log in" },
        { href: "/onboarding", label: "Next step: onboarding" },
      ]}
    />
  );
}
