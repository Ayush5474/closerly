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
import { signupSchema } from "@/features/auth/schemas";
import { errorMessage } from "@/lib/errors";
import { absoluteUrl, safeNext } from "@/lib/paths";
import { getSupabase } from "@/lib/supabase/client";
import { useHydrated } from "@/lib/use-hydrated";
import { useUrlParams } from "@/lib/use-url-params";

export function SignupForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const params = useUrlParams();
  // After sign-up: create a workspace, unless the person came from an invite link.
  const next = safeNext(params.get("next"), "/onboarding");
  const { user, loading } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);
  const form = useForm<z.input<typeof signupSchema>, unknown, z.output<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: "", email: "", password: "" },
  });
  // The address can carry the email (e.g. from an invite): fill it in once the page has loaded.
  const emailParam = params.get("email");
  useEffect(() => {
    if (emailParam && !form.getValues("email")) form.setValue("email", emailParam);
  }, [emailParam, form]);

  useEffect(() => {
    if (!loading && user && !checkEmail) router.replace(next);
  }, [loading, user, next, router, checkEmail]);

  const onSubmit = form.handleSubmit(async ({ fullName, email, password }) => {
    setServerError(null);
    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: absoluteUrl(next) },
    });
    if (error) return setServerError(errorMessage(error));
    if (data.session) return router.replace(next);
    // Email confirmation is switched on in Supabase: the user must click the link first.
    setCheckEmail(email);
  });

  const nextQuery = params.get("next") ? `?next=${encodeURIComponent(next)}` : "";
  const { errors, isSubmitting } = form.formState;

  if (checkEmail) {
    return (
      <AuthCard
        title="Check your email"
        description={`We sent a confirmation link to ${checkEmail}.`}
      >
        <p className="text-sm">Click the link in that email to finish creating your account.</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Start your free trial"
      description="14 days free. No card needed."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href={`/login${nextQuery}`}
            className="font-medium text-primary underline underline-offset-4"
          >
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field id="fullName" label="Your name" error={errors.fullName?.message}>
          <Input id="fullName" autoComplete="name" {...form.register("fullName")} />
        </Field>
        <Field id="email" label="Work email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
        </Field>
        <Field
          id="password"
          label="Password"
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
        {serverError && (
          <p className="text-sm text-destructive" role="alert">
            {serverError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={!hydrated || isSubmitting}>
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthCard>
  );
}
