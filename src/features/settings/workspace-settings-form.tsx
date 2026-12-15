"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Field, selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/auth-provider";
import { currencies, industries, teamSizes, timezones } from "@/features/workspace/options";
import { myMembershipsKey, type Organization } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

const schema = z.object({
  name: z.string().trim().min(2, "Enter the company name.").max(100),
  industry: z.string(),
  team_size: z.string(),
  currency: z.string().length(3),
  timezone: z.string().min(1),
});

export function WorkspaceSettingsForm({ org, canWrite }: { org: Organization; canWrite: boolean }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: org.name,
      industry: org.industry ?? "",
      team_size: org.team_size ?? "",
      currency: org.currency,
      timezone: org.timezone,
    },
  });

  const save = useMutation({
    mutationFn: async (v: z.output<typeof schema>) => {
      const { data, error } = await getSupabase()
        .from("organizations")
        .update({ ...v, industry: v.industry || null, team_size: v.team_size || null })
        .eq("id", org.id)
        .select("id");
      if (error) throw error;
      // RLS silently skips rows you may not change, so check that one row was saved.
      if (!data?.length) throw new Error("Not saved. Only admins can edit an active workspace.");
    },
    onSuccess: () => {
      toast.success("Workspace settings saved.");
      queryClient.invalidateQueries({ queryKey: myMembershipsKey(user?.id) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const { errors } = form.formState;
  const withCurrent = (list: string[], value: string | null) =>
    value && !list.includes(value) ? [value, ...list] : list;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Workspace</CardTitle>
        <CardDescription>Company details used across the app.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={form.handleSubmit((v) => save.mutate(v))}
          className="grid gap-4 sm:grid-cols-2"
          noValidate
        >
          <fieldset disabled={!canWrite} className="contents">
            <div className="sm:col-span-2">
              <Field id="name" label="Company name" error={errors.name?.message}>
                <Input id="name" {...form.register("name")} />
              </Field>
            </div>
            <Field id="industry" label="Industry">
              <select id="industry" className={selectClass} {...form.register("industry")}>
                <option value="">Not set</option>
                {withCurrent(industries, org.industry).map((i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
            </Field>
            <Field id="team_size" label="Sales team size">
              <select id="team_size" className={selectClass} {...form.register("team_size")}>
                <option value="">Not set</option>
                {withCurrent(teamSizes, org.team_size).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field id="currency" label="Currency">
              <select id="currency" className={selectClass} {...form.register("currency")}>
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="timezone" label="Timezone">
              <select id="timezone" className={selectClass} {...form.register("timezone")}>
                {withCurrent(timezones, org.timezone).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Saving…" : "Save"}
              </Button>
            </div>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}
