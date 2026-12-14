"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  getSupportedTimeZones,
  profileUpdateSchema,
  type ProfileUpdateInput,
} from "@/lib/schemas/profile";
import {
  settingsUpdateSchema,
  type SettingsUpdateInput,
} from "@/lib/schemas/settings";
import {
  changePasswordSchema,
  type ChangePasswordInput,
} from "@/lib/schemas/auth";
import { applyThemeClasses } from "@/components/providers/ThemeSyncProvider";
import type { ProfileRow, SettingsRow } from "@/types/database";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface SettingsClientProps {
  profile: ProfileRow;
  settings: SettingsRow;
  userEmail: string;
}

export function SettingsClient({
  profile,
  settings,
  userEmail,
}: SettingsClientProps) {
  const router = useRouter();
  const timezones = useMemo(() => getSupportedTimeZones(), []);

  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const profileForm = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      name: profile.name ?? "",
      timezone: profile.timezone,
      avatar_url: profile.avatar_url ?? "",
    },
  });

  const settingsForm = useForm<SettingsUpdateInput>({
    resolver: zodResolver(settingsUpdateSchema),
    defaultValues: {
      theme: settings.theme,
      week_start: settings.week_start,
      time_format: settings.time_format,
      default_view: settings.default_view,
      reduced_motion: settings.reduced_motion,
    },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  async function onSaveProfile(values: ProfileUpdateInput): Promise<void> {
    setProfileNotice(null);
    setProfileError(null);

    const response = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setProfileError(payload?.error ?? "Failed to update profile.");
      return;
    }

    setProfileNotice("Profile saved.");
    router.refresh();
  }

  async function onSaveSettings(values: SettingsUpdateInput): Promise<void> {
    setSettingsNotice(null);
    setSettingsError(null);

    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setSettingsError(payload?.error ?? "Failed to update preferences.");
      return;
    }

    applyThemeClasses(
      values.theme ?? settings.theme,
      values.reduced_motion ?? settings.reduced_motion
    );
    setSettingsNotice("Preferences saved.");
    router.refresh();
  }

  async function onChangePassword(values: ChangePasswordInput): Promise<void> {
    setPasswordNotice(null);
    setPasswordError(null);

    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.updateUser({
      password: values.newPassword,
    });

    if (error) {
      setPasswordError(error.message);
      return;
    }

    passwordForm.reset();
    setPasswordNotice("Password updated successfully.");
  }

  function detectBrowserTimezone(): void {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && timezones.includes(detected)) {
        profileForm.setValue("timezone", detected, { shouldValidate: true });
      }
    } catch {
      // Ignore if unsupported
    }
  }

  const reducedMotionValue = settingsForm.watch("reduced_motion") ?? false;

  return (
    <div className="space-y-6">
      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>
            Signed in as <span className="font-medium text-foreground">{userEmail}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={profileForm.handleSubmit(onSaveProfile)}
            className="space-y-4 max-w-lg"
            noValidate
          >
            {profileError ? (
              <p role="alert" className="text-xs text-destructive">
                {profileError}
              </p>
            ) : null}
            {profileNotice ? (
              <p role="status" className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                {profileNotice}
              </p>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="settings-name">Display name</Label>
              <Input id="settings-name" {...profileForm.register("name")} />
              {profileForm.formState.errors.name ? (
                <p className="text-xs text-destructive">
                  {profileForm.formState.errors.name.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="settings-timezone">Timezone</Label>
                <button
                  type="button"
                  onClick={detectBrowserTimezone}
                  className="text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  Use browser timezone
                </button>
              </div>
              <select
                id="settings-timezone"
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                {...profileForm.register("timezone")}
              >
                {timezones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
              {profileForm.formState.errors.timezone ? (
                <p className="text-xs text-destructive">
                  {profileForm.formState.errors.timezone.message}
                </p>
              ) : null}
            </div>

            <Button type="submit" disabled={profileForm.formState.isSubmitting}>
              {profileForm.formState.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save profile"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Appearance &amp; Calendar Preferences</CardTitle>
          <CardDescription>
            Customize theme, clock format, week start, and motion behavior
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={settingsForm.handleSubmit(onSaveSettings)}
            className="space-y-4 max-w-lg"
            noValidate
          >
            {settingsError ? (
              <p role="alert" className="text-xs text-destructive">
                {settingsError}
              </p>
            ) : null}
            {settingsNotice ? (
              <p role="status" className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                {settingsNotice}
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-theme">Theme</Label>
                <select
                  id="settings-theme"
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs"
                  {...settingsForm.register("theme")}
                >
                  <option value="system">System</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-time-format">Clock format</Label>
                <select
                  id="settings-time-format"
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs"
                  {...settingsForm.register("time_format")}
                >
                  <option value="24h">24-hour</option>
                  <option value="12h">12-hour (AM/PM)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-week-start">Week starts on</Label>
                <select
                  id="settings-week-start"
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs"
                  {...settingsForm.register("week_start")}
                >
                  <option value="monday">Monday</option>
                  <option value="sunday">Sunday</option>
                  <option value="saturday">Saturday</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-default-view">Default calendar view</Label>
                <select
                  id="settings-default-view"
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs"
                  {...settingsForm.register("default_view")}
                >
                  <option value="month">Month</option>
                  <option value="week">Week</option>
                  <option value="day">Day</option>
                  <option value="agenda">Agenda</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <Label htmlFor="settings-reduced-motion">Reduced motion</Label>
                <p className="text-xs text-muted-foreground">
                  Disables 3D Spline scenes and UI motion transitions
                </p>
              </div>
              <Switch
                id="settings-reduced-motion"
                checked={reducedMotionValue}
                onCheckedChange={(checked) =>
                  settingsForm.setValue("reduced_motion", checked)
                }
              />
            </div>

            <Button type="submit" disabled={settingsForm.formState.isSubmitting}>
              {settingsForm.formState.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save preferences"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
          <CardDescription>
            Update the password for your human account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={passwordForm.handleSubmit(onChangePassword)}
            className="space-y-4 max-w-lg"
            noValidate
          >
            {passwordError ? (
              <p role="alert" className="text-xs text-destructive">
                {passwordError}
              </p>
            ) : null}
            {passwordNotice ? (
              <p role="status" className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                {passwordNotice}
              </p>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="settings-new-password">New password</Label>
              <Input
                id="settings-new-password"
                type="password"
                autoComplete="new-password"
                {...passwordForm.register("newPassword")}
              />
              {passwordForm.formState.errors.newPassword ? (
                <p className="text-xs text-destructive">
                  {passwordForm.formState.errors.newPassword.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-confirm-password">Confirm new password</Label>
              <Input
                id="settings-confirm-password"
                type="password"
                autoComplete="new-password"
                {...passwordForm.register("confirmPassword")}
              />
              {passwordForm.formState.errors.confirmPassword ? (
                <p className="text-xs text-destructive">
                  {passwordForm.formState.errors.confirmPassword.message}
                </p>
              ) : null}
            </div>

            <Button type="submit" variant="outline" disabled={passwordForm.formState.isSubmitting}>
              {passwordForm.formState.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update password"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
