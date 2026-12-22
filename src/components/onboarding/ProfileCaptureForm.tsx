"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarClock,
  CheckCircle2,
  Globe,
  Loader2,
  MapPin,
  Navigation,
} from "lucide-react";
import { DICTIONARIES, type SupportedLocale } from "@/lib/i18n/dictionaries";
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

interface GeoItem {
  code: string;
  name: string;
  default_timezone?: string | null;
}

export function ProfileCaptureForm({
  defaultName,
  defaultTimezone,
}: ProfileCaptureFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [lang, setLang] = useState<SupportedLocale>("en");
  const t = DICTIONARIES[lang];
  const timezones = useMemo(() => getSupportedTimeZones(), []);

  const [countries, setCountries] = useState<GeoItem[]>([]);
  const [regions, setRegions] = useState<GeoItem[]>([]);
  const [districts, setDistricts] = useState<GeoItem[]>([]);
  const [countryCode, setCountryCode] = useState("IN");
  const [stateCode, setStateCode] = useState("TN");
  const [districtName, setDistrictName] = useState("");
  const [cityName, setCityName] = useState("");
  const [locationPerm, setLocationPerm] = useState<
    "manual" | "granted" | "denied" | "skipped"
  >("manual");
  const [permMessage, setPermMessage] = useState<string | null>(null);

  const form = useForm<ProfileOnboardingInput>({
    resolver: zodResolver(profileOnboardingSchema) as never,
    defaultValues: {
      name: defaultName,
      timezone: defaultTimezone || "Asia/Kolkata",
      language: "en",
      country_code: "IN",
      country_name: "India",
      admin1_code: "TN",
      state_name: "Tamil Nadu",
      district_name: "",
      city: "",
      location_permission_status: "manual",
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
      // Fall back to default
    }
  }, [defaultTimezone, form, timezones]);

  useEffect(() => {
    void (async () => {
      const res = await fetch(
        `/api/geography?country=${encodeURIComponent(countryCode)}&state=${encodeURIComponent(stateCode)}`
      );
      if (res.ok) {
        const json = (await res.json()) as {
          countries: GeoItem[];
          regions: GeoItem[];
          districts: GeoItem[];
        };
        setCountries(json.countries ?? []);
        setRegions(json.regions ?? []);
        setDistricts(json.districts ?? []);
      }
    })();
  }, [countryCode, stateCode]);

  function handleAllowDeviceLocation() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationPerm("skipped");
      setPermMessage("Device geolocation is not available in this browser; using your manual selection.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationPerm("granted");
        setPermMessage(
          "Permission recorded cleanly! Nearby regional suggestions will prioritize your selected country/state/district."
        );
      },
      () => {
        setLocationPerm("denied");
        setPermMessage(
          "Device location declined — you stay in full control using manual location selection."
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  async function onSubmit(values: ProfileOnboardingInput): Promise<void> {
    setServerError(null);
    const matchedCountry = countries.find((c) => c.code === countryCode);
    const matchedRegion = regions.find(
      (r) => r.code === stateCode || r.name === stateCode
    );

    const payload = {
      ...values,
      language: lang,
      country_code: countryCode || null,
      country_name: matchedCountry?.name ?? countryCode,
      admin1_code: stateCode || null,
      state_name: matchedRegion?.name ?? (stateCode || null),
      district_name: districtName || null,
      city: cityName.trim() || null,
      location_permission_status: locationPerm,
    };

    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errJson = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setServerError(errJson?.error ?? "Unable to save profile.");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-xl space-y-6 rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shrink-0">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-foreground">
                {t.onboarding.welcomeTitle}
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t.onboarding.welcomeBody}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLang(lang === "en" ? "ta" : "en")}
            className="text-xs shrink-0"
          >
            {lang === "en" ? "தமிழ்" : "English"}
          </Button>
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
          <div className="grid gap-4 sm:grid-cols-2">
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
              <Label htmlFor="onboarding-language">{t.onboarding.language}</Label>
              <select
                id="onboarding-language"
                value={lang}
                onChange={(e) => setLang(e.target.value as SupportedLocale)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground"
              >
                <option value="en">English (EN)</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              Regional Calendar Personalization
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="onboarding-country" className="text-xs">{t.onboarding.country}</Label>
                <select
                  id="onboarding-country"
                  value={countryCode}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setCountryCode(nextCode);
                    setStateCode("");
                    setDistrictName("");
                    const found = countries.find((c) => c.code === nextCode);
                    if (found?.default_timezone && timezones.includes(found.default_timezone)) {
                      form.setValue("timezone", found.default_timezone);
                    }
                  }}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground"
                >
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="onboarding-state" className="text-xs">{t.onboarding.state}</Label>
                <select
                  id="onboarding-state"
                  value={stateCode}
                  onChange={(e) => {
                    setStateCode(e.target.value);
                    setDistrictName("");
                  }}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground"
                >
                  <option value="">All States / Regions</option>
                  {regions.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="onboarding-district" className="text-xs">{t.onboarding.district}</Label>
                {districts.length > 0 ? (
                  <select
                    id="onboarding-district"
                    value={districtName}
                    onChange={(e) => setDistrictName(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground"
                  >
                    <option value="">All Districts</option>
                    {districts.map((d) => (
                      <option key={d.code} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id="onboarding-district"
                    value={districtName}
                    onChange={(e) => setDistrictName(e.target.value)}
                    placeholder="Optional district / county"
                    className="text-xs"
                  />
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="onboarding-city" className="text-xs">{t.onboarding.city}</Label>
                <Input
                  id="onboarding-city"
                  value={cityName}
                  onChange={(e) => setCityName(e.target.value)}
                  placeholder="Optional city / locality"
                  className="text-xs"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onboarding-timezone" className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              {t.onboarding.timezone}
            </Label>
            <select
              id="onboarding-timezone"
              className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs"
              {...form.register("timezone")}
            >
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          {/* Transparent Location Permission Prompt */}
          <div className="rounded-xl border border-border bg-muted/15 p-3.5 space-y-2">
            <p className="text-xs font-semibold text-foreground">
              {t.onboarding.locationPermissionTitle}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t.onboarding.locationPermissionBody}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={locationPerm === "granted" ? "default" : "outline"}
                onClick={handleAllowDeviceLocation}
                className="text-xs"
              >
                <Navigation className="mr-1.5 h-3 w-3" />
                {t.onboarding.allowLocation}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={locationPerm === "manual" ? "default" : "outline"}
                onClick={() => {
                  setLocationPerm("manual");
                  setPermMessage("Using your selected location manually.");
                }}
                className="text-xs"
              >
                {t.onboarding.useManualLocation}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={locationPerm === "skipped" ? "default" : "ghost"}
                onClick={() => {
                  setLocationPerm("skipped");
                  setPermMessage("Precise location skipped; you can change this anytime in Settings.");
                }}
                className="text-xs"
              >
                {t.onboarding.skipPreciseLocation}
              </Button>
            </div>
            {permMessage ? (
              <p className="text-[11px] text-primary flex items-center gap-1 pt-1">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                {permMessage}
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
              t.onboarding.completeSetup
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
