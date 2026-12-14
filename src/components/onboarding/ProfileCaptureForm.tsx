"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarClock, Globe, Loader2 } from "lucide-react";
import {
  getSupportedTimeZones,
  profileOnboardingSchema,
  type ProfileOnboardingInput,
} from "@/lib/schemas/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ProfileCaptureFormProps {
  defaultName: string;
  defaultTimezone: string;
}

export function ProfileCaptureForm({
  defaultName,
  defaultTimezone,
}: ProfileCaptureFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const timezones = useMemo(() => getSupportedTimeZones(), []);

  const form = useForm<ProfileOnboardingInput>({
    resolver: zodResolver(profileOnboardingSchema),
    defaultValues: {
      name: defaultName,
      timezone: defaultTimezone || "UTC",
    },
  });

  useEffect(() => {
    if (defaultTimezone && defaultTimezone !== "UTC") return;
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && timezones.includes(detected)) {
        form.setValue("timezone", detected, { shouldValidate: true });
      }
    } catch {
      // Fall back to UTC if browser timezone lookup fails.
    }
  }, [defaultTimezone, form, timezones]);

  async function onSubmit(values: ProfileOnboardingInput): Promise<void> {
    setServerError(null);

    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setServerError(payload?.error ?? "Unable to save profile.");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              Finish your setup
            </h1>
            <p className="text-xs text-muted-foreground">
              IN NET Calendar stores timestamps in UTC and renders them in your
              local timezone.
            </p>
          </div>
        </div>

        {serverError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {serverError}
          </div>
        ) : null}

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="onboarding-name">Your name</Label>
            <Input
              id="onboarding-name"
              placeholder="e.g., Manohar"
              autoFocus
              {...form.register("name")}
            />
            {form.formState.errors.name ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onboarding-timezone" className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              Timezone
            </Label>
            <select
              id="onboarding-timezone"
              className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
              {...form.register("timezone")}
            >
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
            {form.formState.errors.timezone ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.timezone.message}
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
                Saving profile...
              </>
            ) : (
              "Continue to Dashboard"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
