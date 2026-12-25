"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Field } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import { useAuth } from "@/features/auth/auth-provider";
import { loginSchema } from "@/features/auth/schemas";
import { errorMessage } from "@/lib/errors";
import { safeNext } from "@/lib/paths";
import { getSupabase } from "@/lib/supabase/client";
import { useHydrated } from "@/lib/use-hydrated";
import { useUrlParams } from "@/lib/use-url-params";

export function LoginForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const params = useUrlParams();
  const next = safeNext(params.get("next"));
  const { user, loading } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<z.input<typeof loginSchema>, unknown, z.output<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  // The address can carry the email (e.g. from an invite): fill it in once the page has loaded.
  const emailParam = params.get("email");
  useEffect(() => {
    if (emailParam && !form.getValues("email")) form.setValue("email", emailParam);
  }, [emailParam, form]);

  // Already logged in? Go straight on.
  useEffect(() => {
    if (!loading && user) router.replace(next);
  }, [loading, user, next, router]);

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const { error } = await getSupabase().auth.signInWithPassword(values);
    if (error) return setServerError(errorMessage(error));
    router.replace(next);
  });

  const nextQuery = params.get("next") ? `?next=${encodeURIComponent(next)}` : "";
  const { errors, isSubmitting } = form.formState;

  return (
    <AuthCard
      title="Log in"
      description="Welcome back. Log in to your workspace."
      footer={
        <>
          New to Closerly?{" "}
          <Link
            href={`/signup${nextQuery}`}
            className="font-medium text-primary underline underline-offset-4"
          >
            Start a free trial
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            {...form.register("password")}
          />
        </Field>
        {serverError && (
          <p className="text-sm text-destructive" role="alert">
            {serverError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={!hydrated || isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
        <p className="text-center text-sm">
          <Link
            href="/forgot-password"
            className="text-muted-foreground underline underline-offset-4"
          >
            Forgot password?
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
