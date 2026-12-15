"use client";

import { Pencil, Users } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-provider";
import { EditMemberSheet } from "@/features/team/edit-member-sheet";
import { InvitePanel } from "@/features/team/invite-panel";
import { useTeam, type TeamMember } from "@/features/team/queries";
import { roleLabel } from "@/features/team/roles";
import { useCurrentOrg, type Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatMoney } from "@/lib/format";

export function TeamPage() {
  const { org, role, canWrite } = useCurrentOrg();
  const { user } = useAuth();
  const team = useTeam(org.id);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const isAdmin = role === "admin";

  if (role === "executive") {
    return (
      <p className="text-sm text-muted-foreground">Only admins and managers can see the team.</p>
    );
  }

  const members = team.data ?? [];
  const activeCount = members.filter((m) => m.is_active).length;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
          <p className="text-muted-foreground">
            {team.isPending
              ? "Loading…"
              : `${activeCount} active member${activeCount === 1 ? "" : "s"}`}
            {!isAdmin && " · Only admins can make changes."}
          </p>
        </div>
      </div>

      {isAdmin && (
        <InvitePanel orgId={org.id} timezone={org.timezone} members={members} canWrite={canWrite} />
      )}

      {team.error ? (
        <p className="text-sm text-destructive">{errorMessage(team.error)}</p>
      ) : team.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : members.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <Users className="size-6" />
            No members yet.
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3">
          {members.map((m) => (
            <li key={m.membership_id}>
              <Card className={m.is_active ? "" : "opacity-60"}>
                <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{m.full_name}</span>
                      {m.user_id === user?.id && (
                        <span className="text-xs text-muted-foreground">(you)</span>
                      )}
                      <Badge variant={m.role === "admin" ? "default" : "secondary"}>
                        {roleLabel[m.role as Role]}
                      </Badge>
                      {!m.is_active && <Badge variant="outline">Inactive</Badge>}
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{m.email}</p>
                  </div>
                  <dl className="grid grid-cols-3 gap-3 text-xs sm:w-[26rem]">
                    <div>
                      <dt className="text-muted-foreground">Reports to</dt>
                      <dd className="truncate font-medium">{m.manager_name ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Monthly target</dt>
                      <dd className="font-medium">{formatMoney(m.monthly_target, org.currency)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Round-robin</dt>
                      <dd className="font-medium">{m.in_round_robin ? "On" : "Off"}</dd>
                    </div>
                  </dl>
                  {isAdmin && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!canWrite}
                      onClick={() => setEditing(m)}
                      className="self-start sm:self-center"
                    >
                      <Pencil className="size-4" /> Edit
                    </Button>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <EditMemberSheet
        orgId={org.id}
        currency={org.currency}
        member={editing}
        members={members}
        isSelf={editing?.user_id === user?.id}
        userId={user?.id ?? ""}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
