"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { FullPageSpinner } from "@/components/layout/app-gate";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/auth-card";
import { useAuth } from "@/features/auth/auth-provider";
import { myMembershipsKey, useWorkspace } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

const roleLabel: Record<string, string> = {
  admin: "Admin",
  manager: "Manager",
  executive: "Sales Executive",
};

export function InviteView() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, loading, signOut } = useAuth();
  const { setCurrentOrg } = useWorkspace();
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const invite = useQuery({
    queryKey: ["invitation", token],
    enabled: token.length > 0,
    queryFn: async () => {
      const { data, error } = await getSupabase().rpc("get_invitation", { p_token: token });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  if (!token) {
    return (
      <AuthCard title="Invalid link" description="This invitation link is missing its code." />
    );
  }
  if (loading || invite.isPending) return <FullPageSpinner />;
  if (invite.error)
    return <AuthCard title="Something went wrong" description={errorMessage(invite.error)} />;

  const inv = invite.data;
  if (!inv) {
    return (
      <AuthCard
        title="Invalid link"
        description="This invitation link is not valid. Ask your admin for a new one."
      />
    );
  }
  if (inv.status === "expired") {
    return (
      <AuthCard
        title="Link expired"
        description="This invitation has expired. Ask your admin for a new link."
      />
    );
  }
  if (inv.status === "accepted") {
    return (
      <AuthCard title="Already used" description="This invitation has already been used.">
        <Button asChild className="w-full">
          <Link href="/login">Log in</Link>
        </Button>
      </AuthCard>
    );
  }

  const next = `/invite?token=${encodeURIComponent(token)}`;
  const emailQuery = inv.email ? `&email=${encodeURIComponent(inv.email)}` : "";
  const description = (
    <>
      {inv.invited_by ? `${inv.invited_by} invited you` : "You're invited"} to join{" "}
      <strong>{inv.org_name}</strong> as <strong>{roleLabel[inv.role] ?? inv.role}</strong>.
    </>
  );

  if (!user) {
    return (
      <AuthCard title="You're invited" description={description}>
        {inv.email && <p className="text-sm">This invite is for {inv.email}.</p>}
        <Button asChild className="w-full">
          <Link href={`/signup?next=${encodeURIComponent(next)}${emailQuery}`}>
            Create my account
          </Link>
        </Button>
        <Button asChild variant="outline" className="w-full">
          <Link href={`/login?next=${encodeURIComponent(next)}${emailQuery}`}>
            I already have an account
          </Link>
        </Button>
      </AuthCard>
    );
  }

  const join = async () => {
    setJoining(true);
    setJoinError(null);
    const { data: orgId, error } = await getSupabase().rpc("accept_invitation", { p_token: token });
    if (error || !orgId) {
      setJoining(false);
      return setJoinError(errorMessage(error));
    }
    setCurrentOrg(orgId);
    await queryClient.invalidateQueries({ queryKey: myMembershipsKey(user.id) });
    router.replace("/app");
  };

  return (
    <AuthCard title="You're invited" description={description}>
      <p className="text-sm">
        You&apos;re logged in as <strong>{user.email}</strong>.
      </p>
      {joinError && (
        <p className="text-sm text-destructive" role="alert">
          {joinError}
        </p>
      )}
      <Button className="w-full" onClick={join} disabled={joining}>
        {joining ? "Joining…" : `Join ${inv.org_name}`}
      </Button>
      <Button variant="ghost" className="w-full" onClick={() => signOut()}>
        Not you? Log out
      </Button>
    </AuthCard>
  );
}
