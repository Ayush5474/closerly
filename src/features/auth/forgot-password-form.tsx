"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Field } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import { forgotSchema } from "@/features/auth/schemas";
import { errorMessage } from "@/lib/errors";
import { absoluteUrl } from "@/lib/paths";
import { getSupabase } from "@/lib/supabase/client";
import { useHydrated } from "@/lib/use-hydrated";

export function ForgotPasswordForm() {
  const hydrated = useHydrated();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<z.input<typeof forgotSchema>, unknown, z.output<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = form.handleSubmit(async ({ email }) => {
    setServerError(null);
    const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: absoluteUrl("/reset-password"),
    });
    if (error) return setServerError(errorMessage(error));
    setSentTo(email);
  });

  const footer = (
    <Link href="/login" className="underline underline-offset-4">
      Back to log in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthCard title="Check your email" footer={footer}>
        <p className="text-sm">
          If an account exists for <strong>{sentTo}</strong>, we&apos;ve sent a link to set a new
          password. It can take a minute to arrive. Check your spam folder too.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Forgot password"
      description="We'll email you a link to set a new password."
      footer={footer}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field id="email" label="Email" error={form.formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
        </Field>
        {serverError && (
          <p className="text-sm text-destructive" role="alert">
            {serverError}
          </p>
        )}
        <Button
          type="submit"
          className="w-full"
          disabled={!hydrated || form.formState.isSubmitting}
        >
          Send reset link
        </Button>
      </form>
    </AuthCard>
  );
}
