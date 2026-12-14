"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Field, selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { teamKey, type TeamMember } from "@/features/team/queries";
import { roleLabel, roleOptions } from "@/features/team/roles";
import { myMembershipsKey, type Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

type Props = {
  orgId: string;
  currency: string;
  member: TeamMember | null;
  members: TeamMember[];
  isSelf: boolean;
  userId: string;
  onClose: () => void;
};

/** Admin edits role, reporting manager, target, round-robin and active status. */
export function EditMemberSheet({ member, ...rest }: Props) {
  return (
    <Sheet open={!!member} onOpenChange={(open) => !open && rest.onClose()}>
      <SheetContent className="overflow-y-auto">
        {member && <EditMemberForm key={member.membership_id} member={member} {...rest} />}
      </SheetContent>
    </Sheet>
  );
}

function EditMemberForm({
  orgId,
  currency,
  member,
  members,
  isSelf,
  userId,
  onClose,
}: Props & { member: TeamMember }) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<Role>(member.role as Role);
  const [managerId, setManagerId] = useState(member.manager_id ?? "");
  const [target, setTarget] = useState(String(member.monthly_target ?? 0));
  const [roundRobin, setRoundRobin] = useState(member.in_round_robin);
  const [active, setActive] = useState(member.is_active);

  const managers = members.filter(
    (m) =>
      m.is_active && m.user_id !== member.user_id && (m.role === "admin" || m.role === "manager"),
  );

  const save = useMutation({
    mutationFn: async () => {
      const amount = Number(target);
      if (!Number.isFinite(amount) || amount < 0)
        throw new Error("Monthly target must be 0 or more.");
      const { error } = await getSupabase().rpc("update_member", {
        p_membership_id: member.membership_id,
        p_role: role,
        // Generated types don't mark this argument nullable, but SQL accepts null (= no manager).
        p_manager_id: (managerId || null) as string,
        p_is_active: active,
        p_in_round_robin: roundRobin,
        p_monthly_target: amount,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`${member.full_name} updated.`);
      queryClient.invalidateQueries({ queryKey: teamKey(orgId) });
      queryClient.invalidateQueries({ queryKey: myMembershipsKey(userId) });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <form
      className="flex h-full flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <SheetHeader>
        <SheetTitle>{member.full_name}</SheetTitle>
        <SheetDescription>{member.email}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 px-4">
        <Field
          id="role"
          label="Role"
          hint={
            isSelf
              ? "You can't change your own role."
              : roleOptions.find((r) => r.value === role)?.help
          }
        >
          <select
            id="role"
            className={selectClass}
            value={role}
            disabled={isSelf}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            {roleOptions.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="manager" label="Reports to">
          <select
            id="manager"
            className={selectClass}
            value={managerId}
            onChange={(e) => setManagerId(e.target.value)}
          >
            <option value="">No one</option>
            {managers.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.full_name} ({roleLabel[m.role as Role]})
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="target"
          label={`Monthly target (${currency})`}
          hint="Sales value this person should close each month."
        >
          <Input
            id="target"
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </Field>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-primary"
            checked={roundRobin && active}
            disabled={!active}
            onChange={(e) => setRoundRobin(e.target.checked)}
          />
          <span>
            <span className="font-medium">Include in round-robin</span>
            <span className="block text-muted-foreground">
              New leads are shared in turn among these people.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-primary"
            checked={active}
            disabled={isSelf}
            onChange={(e) => setActive(e.target.checked)}
          />
          <span>
            <span className="font-medium">Active</span>
            <span className="block text-muted-foreground">
              {isSelf
                ? "You can't deactivate yourself."
                : "Inactive people can't log in to this workspace."}
            </span>
          </span>
        </label>
      </div>
      <SheetFooter>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save changes"}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </SheetFooter>
    </form>
  );
}
