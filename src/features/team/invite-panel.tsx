"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, selectClass } from "@/components/form/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CopyButton } from "@/features/team/copy-button";
import { invitesKey, usePendingInvites, type TeamMember } from "@/features/team/queries";
import { roleLabel, roleOptions } from "@/features/team/roles";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { absoluteUrl } from "@/lib/paths";
import { getSupabase } from "@/lib/supabase/client";

const inviteUrl = (token: string) => absoluteUrl(`/invite?token=${token}`);

/** Admins create invite links here and copy them. No emails are sent. */
export function InvitePanel({
  orgId,
  timezone,
  members,
  canWrite,
}: {
  orgId: string;
  timezone: string;
  members: TeamMember[];
  canWrite: boolean;
}) {
  const queryClient = useQueryClient();
  const invites = usePendingInvites(orgId, true);
  const [role, setRole] = useState<Role>("executive");
  const [managerId, setManagerId] = useState("");
  const [email, setEmail] = useState("");
  const [newLink, setNewLink] = useState<string | null>(null);

  const managers = members.filter(
    (m) => m.is_active && (m.role === "admin" || m.role === "manager"),
  );

  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await getSupabase().rpc("create_invitation", {
        p_org: orgId,
        p_role: role,
        p_manager_id: managerId || undefined,
        p_email: email.trim() || undefined,
      });
      if (error) throw error;
      return data?.[0];
    },
    onSuccess: (row) => {
      if (row) setNewLink(inviteUrl(row.token));
      setEmail("");
      queryClient.invalidateQueries({ queryKey: invitesKey(orgId) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getSupabase().rpc("revoke_invitation", { p_invitation_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Invite link cancelled.");
      queryClient.invalidateQueries({ queryKey: invitesKey(orgId) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Link2 className="size-4" /> Invite people
        </CardTitle>
        <CardDescription>
          Create a link and send it on WhatsApp or email. Each link works once and expires in 7
          days.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Field id="invite-role" label="Role">
            <select
              id="invite-role"
              className={selectClass}
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              disabled={!canWrite}
            >
              {roleOptions.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="invite-manager" label="Reports to">
            <select
              id="invite-manager"
              className={selectClass}
              value={managerId}
              onChange={(e) => setManagerId(e.target.value)}
              disabled={!canWrite}
            >
              <option value="">No one</option>
              {managers.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name} ({roleLabel[m.role as Role]})
                </option>
              ))}
            </select>
          </Field>
          <Field id="invite-email" label="Email (optional)">
            <Input
              id="invite-email"
              type="email"
              placeholder="Only this email can use it"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={!canWrite}
            />
          </Field>
          <Button type="submit" disabled={!canWrite || create.isPending}>
            {create.isPending ? "Creating…" : "Create invite link"}
          </Button>
        </form>

        {newLink && (
          <div className="space-y-2 rounded-md border border-primary/40 bg-accent p-3">
            <p className="text-sm font-medium">New invite link</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="min-w-0 flex-1 truncate rounded bg-background px-2 py-1.5 text-xs">
                {newLink}
              </code>
              <CopyButton text={newLink} />
            </div>
          </div>
        )}

        {(invites.data?.length ?? 0) > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Waiting to be used</p>
            <ul className="divide-y rounded-md border">
              {invites.data!.map((inv) => {
                const expired = new Date(inv.expires_at) <= new Date();
                return (
                  <li key={inv.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                    <Badge variant="secondary">{roleLabel[inv.role as Role]}</Badge>
                    <span className="min-w-0 flex-1 truncate">
                      {inv.email ?? "Anyone with the link"}
                    </span>
                    <span className={expired ? "text-destructive" : "text-muted-foreground"}>
                      {expired ? "Expired" : `Expires ${formatDate(inv.expires_at, timezone)}`}
                    </span>
                    {!expired && <CopyButton text={inviteUrl(inv.token)} label="Copy" />}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Cancel invite"
                      disabled={!canWrite || revoke.isPending}
                      onClick={() => revoke.mutate(inv.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
