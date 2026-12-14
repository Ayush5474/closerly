import type { Metadata } from "next";

import { PublicPlaceholder } from "@/components/layout/public-placeholder";

export const metadata: Metadata = { title: "Set up your workspace" };

export default function OnboardingPage() {
  return (
    <PublicPlaceholder
      title="Set up your workspace"
      description="Company name, industry and team size. Creates the workspace and makes you its admin (Phase 1)."
      phase={1}
      links={[{ href: "/app/dashboard", label: "Go to the app" }]}
    />
  );
}
