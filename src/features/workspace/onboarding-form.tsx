"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { FullPageSpinner } from "@/components/layout/app-gate";
import { Field, selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import { useAuth } from "@/features/auth/auth-provider";
import { currencies, industries, teamSizes, timezones } from "@/features/workspace/options";
import { myMembershipsKey, useWorkspace } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your company name.").max(100),
  industry: z.string().min(1, "Pick an industry."),
  teamSize: z.string().min(1, "Pick a team size."),
  currency: z.string().length(3),
  timezone: z.string().min(1),
});

export function OnboardingForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, loading } = useAuth();
  const { memberships, setCurrentOrg } = useWorkspace();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      industry: "",
      teamSize: "",
      currency: "INR",
      timezone: "Asia/Kolkata",
    },
  });

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=%2Fonboarding");
  }, [loading, user, router]);

  const onSubmit = form.handleSubmit(async (v) => {
    setServerError(null);
    const { data: orgId, error } = await getSupabase().rpc("create_organization", {
      p_name: v.name,
      p_industry: v.industry,
      p_team_size: v.teamSize,
      p_currency: v.currency,
      p_timezone: v.timezone,
    });
    if (error || !orgId) return setServerError(errorMessage(error));
    setCurrentOrg(orgId);
    await queryClient.invalidateQueries({ queryKey: myMembershipsKey(user?.id) });
    router.replace("/app/dashboard");
  });

  if (loading || !user) return <FullPageSpinner />;
  const { errors, isSubmitting } = form.formState;

  return (
    <AuthCard
      title="Set up your workspace"
      description="Tell us about your company. You'll be the admin, and your 14-day free trial starts now."
      footer={
        memberships.length > 0 ? (
          <Link href="/app" className="underline underline-offset-4">
            Back to my workspace
          </Link>
        ) : undefined
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field id="name" label="Company name" error={errors.name?.message}>
          <Input id="name" autoComplete="organization" {...form.register("name")} />
        </Field>
        <Field id="industry" label="Industry" error={errors.industry?.message}>
          <select id="industry" className={selectClass} {...form.register("industry")}>
            <option value="">Choose…</option>
            {industries.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </Field>
        <Field id="teamSize" label="Sales team size" error={errors.teamSize?.message}>
          <select id="teamSize" className={selectClass} {...form.register("teamSize")}>
            <option value="">Choose…</option>
            {teamSizes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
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
              {timezones.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
        {serverError && (
          <p className="text-sm text-destructive" role="alert">
            {serverError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Creating workspace…" : "Create workspace"}
        </Button>
      </form>
    </AuthCard>
  );
}
