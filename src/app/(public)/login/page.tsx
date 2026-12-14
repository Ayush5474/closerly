import type { Metadata } from "next";

import { PublicPlaceholder } from "@/components/layout/public-placeholder";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <PublicPlaceholder
      title="Log in"
      description="Email and password login, logout and forgot password arrive in Phase 1."
      phase={1}
      links={[
        { href: "/signup", label: "Create a workspace" },
        { href: "/app/my-day", label: "Preview the app" },
      ]}
    />
  );
}
