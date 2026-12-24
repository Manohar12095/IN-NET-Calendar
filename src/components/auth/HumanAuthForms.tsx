"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MailCheck, RefreshCw } from "lucide-react";
import { getPublicEnv } from "@/lib/env";
import { describeAuthError } from "@/lib/auth-errors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSafeRedirectPath } from "@/lib/auth-redirect";
import { LEGAL_VERSION } from "@/lib/commercial/legal";
import {
  humanLoginSchema,
  humanSignupSchema,
  type HumanLoginInput,
  type HumanSignupInput,
} from "@/lib/schemas/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface HumanAuthFormsProps {
  supabaseConfigured: boolean;
  nextPath?: string;
  initialError?: string;
  initialMode?: "signin" | "signup";
}

export function HumanAuthForms({
  supabaseConfigured,
  nextPath,
  initialError,
  initialMode = "signin",
}: HumanAuthFormsProps) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [serverError, setServerError] = useState<string | null>(
    initialError ?? null
  );
  const [verificationEmail, setVerificationEmail] = useState<string | null>(
    null
  );
  const [verificationPending, setVerificationPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [oauthPending, setOauthPending] = useState(false);

  const loginForm = useForm<HumanLoginInput>({
    resolver: zodResolver(humanLoginSchema),
    defaultValues: { email: "", password: "" },
  });

  const signupForm = useForm<HumanSignupInput>({
    resolver: zodResolver(humanSignupSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });

  const safeNext = getSafeRedirectPath(nextPath, "/dashboard");

  async function onSignIn(values: HumanLoginInput): Promise<void> {
    if (!supabaseConfigured) return;
    setServerError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });

      if (error) {
        const friendly = describeAuthError(error);
        if (friendly.emailUnconfirmed) {
          setVerificationEmail(values.email);
          setVerificationPending(true);
          setResendSent(false);
          setResendError(null);
          return;
        }
        setServerError(friendly.message);
        return;
      }

      // Full navigation ensures fresh Supabase SSR auth cookies hit middleware cleanly.
      window.location.assign(safeNext);
    } catch (err) {
      setServerError(
        describeAuthError(
          err instanceof Error ? err : { message: "Unable to sign in right now." }
        ).message
      );
    }
  }

  async function onSignUp(values: HumanSignupInput): Promise<void> {
    if (!supabaseConfigured) return;
    setServerError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const origin = window.location.origin;

      const acceptedAt = new Date().toISOString();
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          emailRedirectTo: `${origin}/auth/confirm?next=/onboarding`,
          data: {
            terms_accepted: true,
            terms_accepted_at: acceptedAt,
            terms_version: LEGAL_VERSION,
            privacy_version: LEGAL_VERSION,
          },
        },
      });

      if (error) {
        setServerError(describeAuthError(error).message);
        return;
      }

      if (data.session) {
        window.location.assign("/onboarding");
        return;
      }

      setVerificationEmail(values.email);
      setVerificationPending(false);
      setResendSent(false);
      setResendError(null);
    } catch (err) {
      setServerError(
        describeAuthError(
          err instanceof Error
            ? err
            : { message: "Unable to create account right now." }
        ).message
      );
    }
  }

  async function resendConfirmation(): Promise<void> {
    if (!verificationEmail || resending) return;
    setResending(true);
    setResendError(null);
    setResendSent(false);

    try {
      const supabase = createSupabaseBrowserClient();
      const origin = window.location.origin;
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: verificationEmail,
        options: {
          emailRedirectTo: `${origin}/auth/confirm?next=/onboarding`,
        },
      });

      if (error) {
        setResendError(describeAuthError(error).message);
        return;
      }

      setResendSent(true);
    } catch (err) {
      setResendError(
        describeAuthError(
          err instanceof Error
            ? err
            : { message: "Unable to resend the email right now." }
        ).message
      );
    } finally {
      setResending(false);
    }
  }

  async function onGoogleLogin(): Promise<void> {
    if (!supabaseConfigured) return;
    setServerError(null);
    setOauthPending(true);

    try {
      const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
      // Check Supabase auth settings first so disabled Google OAuth never strands the user on a raw JSON error page
      const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
        },
      }).catch(() => null);

      if (settingsRes?.ok) {
        const authSettings = (await settingsRes.json().catch(() => null)) as {
          external?: { google?: boolean };
        } | null;
        if (authSettings?.external && authSettings.external.google === false) {
          setOauthPending(false);
          setServerError(
            "Google Sign-In is disabled in your Supabase project right now. Use Email & Password above, or enable Google in Supabase → Authentication → Providers."
          );
          return;
        }
      }

      const supabase = createSupabaseBrowserClient();
      const origin = window.location.origin;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });

      if (error) {
        setOauthPending(false);
        setServerError(describeAuthError(error).message);
      }
    } catch (err) {
      setOauthPending(false);
      setServerError(
        describeAuthError(
          err instanceof Error
            ? err
            : { message: "Unable to start Google sign-in right now." }
        ).message
      );
    }
  }

  if (verificationEmail) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-muted/40 p-5 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary">
          <MailCheck className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-foreground">
            Verify your email
          </h3>
          <p className="text-sm text-muted-foreground">
            {verificationPending ? (
              <>
                Your email address isn&apos;t confirmed yet. Send a new
                confirmation link to{" "}
                <span className="font-medium text-foreground">
                  {verificationEmail}
                </span>{" "}
                and open it to finish signing in.
              </>
            ) : (
              <>
                We sent a confirmation link to{" "}
                <span className="font-medium text-foreground">
                  {verificationEmail}
                </span>
                . Open it to activate your account and complete setup.
              </>
            )}
          </p>
        </div>

        {resendSent ? (
          <div
            role="status"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
          >
            New confirmation email sent. Check your inbox and spam folder.
          </div>
        ) : null}

        {resendError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {resendError}
          </div>
        ) : null}

        <div className="space-y-2">
          <Button
            type="button"
            variant={verificationPending ? "default" : "outline"}
            className="w-full"
            disabled={resending}
            onClick={() => void resendConfirmation()}
          >
            {resending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                {resendSent
                  ? "Resend confirmation email again"
                  : "Resend confirmation email"}
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              setVerificationEmail(null);
              setVerificationPending(false);
              setResendSent(false);
              setResendError(null);
              setServerError(null);
              setMode("signin");
            }}
          >
            Back to sign in
          </Button>
        </div>
      </div>
    );
  }

  const isBusy =
    loginForm.formState.isSubmitting ||
    signupForm.formState.isSubmitting ||
    oauthPending;

  return (
    <div className="space-y-4">
      <div className="flex rounded-lg border border-border bg-background/60 p-0.5 text-xs font-medium">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setServerError(null);
          }}
          className={cn(
            "flex-1 rounded-md py-1.5 transition-colors cursor-pointer",
            mode === "signin"
              ? "bg-secondary text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setServerError(null);
          }}
          className={cn(
            "flex-1 rounded-md py-1.5 transition-colors cursor-pointer",
            mode === "signup"
              ? "bg-secondary text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Create account
        </button>
      </div>

      {serverError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {serverError}
        </div>
      ) : null}

      {mode === "signin" ? (
        <form
          onSubmit={loginForm.handleSubmit(onSignIn)}
          className="space-y-3.5"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="signin-email">Email</Label>
            <Input
              id="signin-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              disabled={!supabaseConfigured || isBusy}
              {...loginForm.register("email")}
            />
            {loginForm.formState.errors.email ? (
              <p className="text-xs text-destructive">
                {loginForm.formState.errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="signin-password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="signin-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              disabled={!supabaseConfigured || isBusy}
              {...loginForm.register("password")}
            />
            {loginForm.formState.errors.password ? (
              <p className="text-xs text-destructive">
                {loginForm.formState.errors.password.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!supabaseConfigured || isBusy}
          >
            {loginForm.formState.isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>
      ) : (
        <form
          onSubmit={signupForm.handleSubmit(onSignUp)}
          className="space-y-3.5"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              disabled={!supabaseConfigured || isBusy}
              {...signupForm.register("email")}
            />
            {signupForm.formState.errors.email ? (
              <p className="text-xs text-destructive">
                {signupForm.formState.errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-password">Password</Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              disabled={!supabaseConfigured || isBusy}
              {...signupForm.register("password")}
            />
            {signupForm.formState.errors.password ? (
              <p className="text-xs text-destructive">
                {signupForm.formState.errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-confirm">Confirm password</Label>
            <Input
              id="signup-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat password"
              disabled={!supabaseConfigured || isBusy}
              {...signupForm.register("confirmPassword")}
            />
            {signupForm.formState.errors.confirmPassword ? (
              <p className="text-xs text-destructive">
                {signupForm.formState.errors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-start gap-2">
              <input
                id="signup-terms"
                type="checkbox"
                disabled={!supabaseConfigured || isBusy}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-input accent-primary"
                {...signupForm.register("acceptTerms")}
              />
              <Label
                htmlFor="signup-terms"
                className="text-xs font-normal leading-relaxed text-muted-foreground"
              >
                I agree to the{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Terms of Service
                </Link>{" "}
                and acknowledge the{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Privacy Policy
                </Link>
                .
              </Label>
            </div>
            {signupForm.formState.errors.acceptTerms ? (
              <p className="text-xs text-destructive">
                {signupForm.formState.errors.acceptTerms.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!supabaseConfigured || isBusy}
          >
            {signupForm.formState.isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account...
              </>
            ) : (
              "Create account"
            )}
          </Button>
        </form>
      )}

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-2 text-muted-foreground">or</span>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={!supabaseConfigured || isBusy}
        onClick={onGoogleLogin}
      >
        {oauthPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Connecting Google...
          </>
        ) : (
          "Continue with Google"
        )}
      </Button>
      <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
        By continuing with Google you agree to our{" "}
        <Link href="/terms" target="_blank" rel="noreferrer" className="underline hover:text-foreground">
          Terms of Service
        </Link>{" "}
        and acknowledge our{" "}
        <Link href="/privacy" target="_blank" rel="noreferrer" className="underline hover:text-foreground">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
