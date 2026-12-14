import type { Metadata } from "next";
import { Suspense } from "react";

import { PublicPlaceholder } from "@/components/layout/public-placeholder";
import { QueryParam } from "@/components/layout/query-param";

export const metadata: Metadata = { title: "Join workspace" };

export default function InvitePage() {
  return (
    <PublicPlaceholder
      title="You're invited"
      description="Sign up or log in to join the workspace. The app then calls accept_invitation(token). Built in Phase 1."
      phase={1}
      links={[
        { href: "/signup", label: "Sign up" },
        { href: "/login", label: "Log in" },
      ]}
    >
      <p>
        Invite token from the link:{" "}
        <Suspense fallback={<span>…</span>}>
          <QueryParam name="token" />
        </Suspense>
      </p>
    </PublicPlaceholder>
  );
}
