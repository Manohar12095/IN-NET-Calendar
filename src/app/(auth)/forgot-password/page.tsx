"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { describeAuthError } from "@/lib/auth-errors";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/lib/schemas/auth";
import { LoginShell } from "@/components/auth/LoginShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ForgotPasswordFormInner() {
  const searchParams = useSearchParams();
  const initialError =
    searchParams.get("error") === "recovery_required"
      ? "Open the password reset link sent to your email to set a new password."
      : null;

  const [serverError, setServerError] = useState<string | null>(initialError);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput): Promise<void> {
    setServerError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const origin = window.location.origin;

      const { error } = await supabase.auth.resetPasswordForEmail(
        values.email,
        {
          redirectTo: `${origin}/auth/confirm?next=/reset-password`,
        }
      );

      if (error) {
        setServerError(describeAuthError(error).message);
        return;
      }

      setSentTo(values.email);
    } catch (err) {
      setServerError(
        describeAuthError(
          err instanceof Error
            ? err
            : { message: "Unable to send a reset email right now." }
        ).message
      );
    }
  }

  if (sentTo) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-muted/40 p-5 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary">
          <MailCheck className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold">Reset email sent</h3>
          <p className="text-sm text-muted-foreground">
            If an account exists for{" "}
            <span className="font-medium text-foreground">{sentTo}</span>, a
            password recovery link is on its way.
          </p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to sign in
      </Link>

      {serverError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {serverError}
        </div>
      ) : null}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">Account email</Label>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            {...form.register("email")}
          />
          {form.formState.errors.email ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.email.message}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending reset link...
            </>
          ) : (
            "Send reset link"
          )}
        </Button>
      </form>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <LoginShell
      supabaseConfigured={true}
      title="Reset Password"
      subtitle="Enter your email address to receive a recovery link"
    >
      <Suspense fallback={null}>
        <ForgotPasswordFormInner />
      </Suspense>
    </LoginShell>
  );
}
