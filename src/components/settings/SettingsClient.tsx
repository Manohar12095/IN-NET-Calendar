"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2, LogOut, ShieldAlert, Sparkles, Trash2 } from "lucide-react";
import { FREE_PLAN } from "@/lib/commercial/plans";
import { DeveloperAccessPanel } from "@/components/settings/DeveloperAccessPanel";
import { RegionPersonalizationPanel } from "@/components/settings/RegionPersonalizationPanel";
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

  const initialThresholds =
    settings.urgency_thresholds && typeof settings.urgency_thresholds === "object" && !Array.isArray(settings.urgency_thresholds)
      ? (settings.urgency_thresholds as Record<string, unknown>)
      : {};
  const initialColors =
    settings.urgency_colors && typeof settings.urgency_colors === "object" && !Array.isArray(settings.urgency_colors)
      ? (settings.urgency_colors as Record<string, unknown>)
      : {};
  const initialAutoApply =
    settings.ai_auto_apply && typeof settings.ai_auto_apply === "object" && !Array.isArray(settings.ai_auto_apply)
      ? (settings.ai_auto_apply as Record<string, unknown>)
      : {};

  const [accentColor, setAccentColor] = useState(settings.accent_color || "#3b82f6");
  const [density, setDensity] = useState<"compact" | "comfortable">(settings.density || "comfortable");
  const [quietStart, setQuietStart] = useState(settings.quiet_hours_start ?? "");
  const [quietEnd, setQuietEnd] = useState(settings.quiet_hours_end ?? "");
  const [emergencyHours, setEmergencyHours] = useState(Number(initialThresholds.emergencyHours) || 6);
  const [highHours, setHighHours] = useState(Number(initialThresholds.highHours) || 24);
  const [mediumHours, setMediumHours] = useState(Number(initialThresholds.mediumHours) || 72);
  const [urgencyColors, setUrgencyColors] = useState({
    emergency: String(initialColors.emergency || "#ef4444"),
    high: String(initialColors.high || "#f97316"),
    medium: String(initialColors.medium || "#eab308"),
    low: String(initialColors.low || "#22c55e"),
  });
  const [aiAutoApply, setAiAutoApply] = useState({
    create: typeof initialAutoApply.create === "boolean" ? initialAutoApply.create : true,
    complete: typeof initialAutoApply.complete === "boolean" ? initialAutoApply.complete : true,
    update: typeof initialAutoApply.update === "boolean" ? initialAutoApply.update : false,
    delete: typeof initialAutoApply.delete === "boolean" ? initialAutoApply.delete : false,
  });
  const [advancedNotice, setAdvancedNotice] = useState<string | null>(null);
  const [advancedError, setAdvancedError] = useState<string | null>(null);
  const [savingAdvanced, setSavingAdvanced] = useState(false);

  const [confirmDeleteEmail, setConfirmDeleteEmail] = useState("");
  const [accountStatus, setAccountStatus] = useState<string | null>(null);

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

  async function onSavePlanningRules(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSavingAdvanced(true);
    setAdvancedNotice(null);
    setAdvancedError(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accent_color: accentColor,
          density,
          quiet_hours_start: quietStart.trim() ? quietStart.trim().slice(0, 5) : null,
          quiet_hours_end: quietEnd.trim() ? quietEnd.trim().slice(0, 5) : null,
          urgency_thresholds: {
            emergencyHours: Number(emergencyHours),
            highHours: Number(highHours),
            mediumHours: Number(mediumHours),
          },
          urgency_colors: urgencyColors,
          ai_auto_apply: aiAutoApply,
        }),
      });
      if (!response.ok) {
        const d = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(d?.error ?? "Failed to update planning rules");
      }
      setAdvancedNotice("Urgency rules, quiet hours, and AI safety settings saved.");
      router.refresh();
    } catch (err) {
      setAdvancedError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingAdvanced(false);
    }
  }

  async function onSignOutAllDevices(): Promise<void> {
    setAccountStatus(null);
    const res = await fetch("/api/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sign_out_all" }),
    });
    if (res.ok) {
      router.push("/login");
      router.refresh();
    } else {
      setAccountStatus("Could not sign out active sessions.");
    }
  }

  async function onDeleteAccount(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setAccountStatus(null);
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmEmail: confirmDeleteEmail.trim() }),
    });
    if (res.ok) {
      router.push("/login");
      router.refresh();
    } else {
      const d = (await res.json().catch(() => null)) as { error?: string } | null;
      setAccountStatus(d?.error ?? "Account deletion failed.");
    }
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
      {/* Free Plan & Policies */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Your Plan &amp; Policies
          </CardTitle>
          <CardDescription>
            IN NET Calendar is free to use — all core features are included
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold">Free plan</p>
              <p className="text-xs text-muted-foreground">
                {FREE_PLAN.tagline}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {FREE_PLAN.priceNote} · {FREE_PLAN.supportTarget}
              </p>
            </div>
            <Link href="/pricing">
              <Button variant="outline" size="sm">
                Plan details
              </Button>
            </Link>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <Link href="/pricing" className="hover:text-foreground hover:underline">
              Pricing &amp; plans
            </Link>
            <Link href="/terms" className="hover:text-foreground hover:underline">
              Terms of Service
            </Link>
            <Link href="/refund-policy" className="hover:text-foreground hover:underline">
              Refund &amp; Cancellation
            </Link>
            <Link href="/support" className="hover:text-foreground hover:underline">
              Support &amp; SLA
            </Link>
            <Link href="/privacy" className="hover:text-foreground hover:underline">
              Privacy Policy
            </Link>
            <Link href="/cookies" className="hover:text-foreground hover:underline">
              Cookie Policy
            </Link>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            No payment is required to use IN NET Calendar. For support, privacy
            or policy questions, use the contact form or email
            innetcreations@gmail.com.
          </p>
        </CardContent>
      </Card>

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
                  <option value="day">Day</option>
                  <option value="work_week">Work Week</option>
                  <option value="week">Week</option>
                  <option value="month">Month</option>
                  <option value="year">Year</option>
                  <option value="agenda">Agenda</option>
                  <option value="schedule">Schedule</option>
                  <option value="list">List</option>
                  <option value="custom_range">Custom Range</option>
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

      {/* Urgency, Quiet Hours, Density & AI Auto-Apply */}
      <Card>
        <CardHeader>
          <CardTitle>Urgency Rules, Quiet Hours &amp; AI Safety</CardTitle>
          <CardDescription>
            Customize automatic deadline urgency thresholds, color coding, quiet hours, and which AI actions require a confirmation card
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSavePlanningRules} className="space-y-5 max-w-2xl">
            {advancedError ? (
              <p role="alert" className="text-xs text-destructive">
                {advancedError}
              </p>
            ) : null}
            {advancedNotice ? (
              <p role="status" className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                {advancedNotice}
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-accent-color">Brand accent color</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="settings-accent-color"
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded border border-border bg-background p-0.5"
                  />
                  <Input
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-density">Interface density</Label>
                <select
                  id="settings-density"
                  value={density}
                  onChange={(e) => setDensity(e.target.value === "compact" ? "compact" : "comfortable")}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs"
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-quiet-start">Quiet hours start (Do Not Disturb)</Label>
                <Input
                  id="settings-quiet-start"
                  type="time"
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-quiet-end">Quiet hours end</Label>
                <Input
                  id="settings-quiet-end"
                  type="time"
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 rounded-xl border border-border p-3.5 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="thresh-emergency" className="text-xs">
                  Emergency within (hrs)
                </Label>
                <Input
                  id="thresh-emergency"
                  type="number"
                  min={1}
                  max={168}
                  value={emergencyHours}
                  onChange={(e) => setEmergencyHours(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="thresh-high" className="text-xs">
                  High within (hrs)
                </Label>
                <Input
                  id="thresh-high"
                  type="number"
                  min={2}
                  max={336}
                  value={highHours}
                  onChange={(e) => setHighHours(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="thresh-medium" className="text-xs">
                  Medium within (hrs)
                </Label>
                <Input
                  id="thresh-medium"
                  type="number"
                  min={4}
                  max={720}
                  value={mediumHours}
                  onChange={(e) => setMediumHours(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid gap-3 rounded-xl border border-border p-3.5 sm:grid-cols-4">
              {(["emergency", "high", "medium", "low"] as const).map((lvl) => (
                <div key={lvl} className="space-y-1">
                  <Label className="text-xs capitalize">{lvl} color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={urgencyColors[lvl]}
                      onChange={(e) =>
                        setUrgencyColors((prev) => ({
                          ...prev,
                          [lvl]: e.target.value,
                        }))
                      }
                      className="h-8 w-10 cursor-pointer rounded border border-border"
                    />
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {urgencyColors[lvl]}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-xl border border-border p-3.5">
              <p className="text-xs font-semibold">AI Auto-Apply Behavior</p>
              <p className="text-[11px] text-muted-foreground">
                By default, AI edits &amp; deletes display a confirmation card before changing your schedule.
              </p>
              <div className="grid gap-2 pt-1 sm:grid-cols-2">
                {(
                  [
                    ["create", "Auto-apply new items (with Undo)"],
                    ["complete", "Auto-apply mark complete (with Undo)"],
                    ["update", "Auto-apply edits without confirmation"],
                    ["delete", "Auto-apply soft deletes without confirmation"],
                  ] as const
                ).map(([key, label]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 text-xs"
                  >
                    <span>{label}</span>
                    <Switch
                      checked={aiAutoApply[key]}
                      onCheckedChange={(checked) =>
                        setAiAutoApply((prev) => ({ ...prev, [key]: checked }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            <Button type="submit" disabled={savingAdvanced}>
              {savingAdvanced ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save planning & AI rules"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Location, Travel Locations & Calendar Layers */}
      <RegionPersonalizationPanel />

      {/* Developer, MCP & Backups */}
      <DeveloperAccessPanel initialFeedToken={settings.ics_feed_token} />

      {/* Sessions & Danger Zone */}
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-4 w-4" />
            Sessions &amp; Account Danger Zone
          </CardTitle>
          <CardDescription>
            Sign out everywhere or permanently remove your account and calendar data
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {accountStatus && (
            <p role="alert" className="text-xs text-destructive">
              {accountStatus}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3">
            <div className="text-xs">
              <p className="font-semibold">Sign out all active sessions</p>
              <p className="text-muted-foreground">
                Revokes your human auth sessions across all browsers and devices
              </p>
            </div>
            <Button type="button" variant="outline" onClick={onSignOutAllDevices}>
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Sign out everywhere
            </Button>
          </div>

          <form onSubmit={onDeleteAccount} className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3">
            <p className="text-xs font-semibold text-destructive">
              Permanently Delete Account
            </p>
            <p className="text-[11px] text-muted-foreground">
              Type <code className="font-mono">{userEmail}</code> to permanently erase your tasks, events, keys, and profile.
            </p>
            <div className="flex flex-wrap gap-2">
              <Input
                placeholder={userEmail}
                value={confirmDeleteEmail}
                onChange={(e) => setConfirmDeleteEmail(e.target.value)}
                className="max-w-xs text-xs"
              />
              <Button
                type="submit"
                variant="destructive"
                disabled={
                  !userEmail ||
                  confirmDeleteEmail.trim().toLowerCase() !== userEmail.toLowerCase()
                }
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete account
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
