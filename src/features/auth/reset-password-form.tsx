"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

import { FullPageSpinner } from "@/components/layout/app-gate";
import { Field } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import { useAuth } from "@/features/auth/auth-provider";
import { resetSchema } from "@/features/auth/schemas";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";
import { useHydrated } from "@/lib/use-hydrated";

/** Opened from the reset email. The link logs the user in; here they choose a new password. */
export function ResetPasswordForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<z.input<typeof resetSchema>, unknown, z.output<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const onSubmit = form.handleSubmit(async ({ password }) => {
    setServerError(null);
    const { error } = await getSupabase().auth.updateUser({ password });
    if (error) return setServerError(errorMessage(error));
    toast.success("Password updated.");
    router.replace("/app");
  });

  if (loading) return <FullPageSpinner />;
  if (!user) {
    return (
      <AuthCard title="Link expired" description="This reset link is invalid or has expired.">
        <Button asChild className="w-full">
          <Link href="/forgot-password">Send a new link</Link>
        </Button>
      </AuthCard>
    );
  }

  const { errors, isSubmitting } = form.formState;
  return (
    <AuthCard title="Set a new password" description={`For ${user.email}`}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field
          id="password"
          label="New password"
          error={errors.password?.message}
          hint="At least 8 characters."
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            {...form.register("password")}
          />
        </Field>
        <Field id="confirm" label="Repeat new password" error={errors.confirm?.message}>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            {...form.register("confirm")}
          />
        </Field>
        {serverError && (
          <p className="text-sm text-destructive" role="alert">
            {serverError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={!hydrated || isSubmitting}>
          Save new password
        </Button>
      </form>
    </AuthCard>
  );
}
