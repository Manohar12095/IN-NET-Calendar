import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe2, Layers, MapPin, Palette, Plane, Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const LAYER_LABELS: Array<{ key: string; label: string; desc: string }> = [
  { key: "international_events", label: "International Events", desc: "UN & UNESCO observances" },
  { key: "global_awareness_days", label: "Global Awareness Days", desc: "Health, science & civic campaigns" },
  { key: "country_holidays", label: "Country Holidays", desc: "National days & statutory closures" },
  { key: "state_holidays", label: "State / Provincial Holidays", desc: "Notified state & UT holidays" },
  { key: "district_festivals", label: "District Festivals", desc: "Signature district celebrations" },
  { key: "city_festivals", label: "City & Local Festivals", desc: "Local fair & town programmes" },
  { key: "religious_events", label: "Religious Observances (Opt-in)", desc: "Islamic, Hindu, Christian, Hebrew, Buddhist traditions" },
  { key: "cultural_festivals", label: "Cultural Festivals", desc: "Harvest, heritage & traditional festivals" },
  { key: "sports_entertainment", label: "Sports & Arts Series", desc: "Olympics, World Cups, film & book fairs" },
  { key: "astronomy_seasonal", label: "Astronomy & Seasonal", desc: "Equinoxes, solstices & seasonal windows" },
  { key: "user_events", label: "Personal Events", desc: "Your private events & synced meetings" },
];

export function RegionPersonalizationPanel() {
  const [bundle, setBundle] = useState<{
    locationPrefs: Record<string, string | null> | null;
    savedLocations: Array<{
      id: string;
      label: string;
      country_code: string | null;
      state_name: string | null;
      city: string | null;
      active_from: string | null;
      active_to: string | null;
    }>;
    calendarPrefs: {
      enabled_layers: Record<string, boolean>;
      selected_theme_id: string | null;
      allow_festival_auto_theme: boolean;
    };
    availableThemes?: Array<{ id: string; name: string; slug: string; mode: string }>;
    activeTheme?: { id: string; name: string; slug: string } | null;
    activeThemeRuleName?: string | null;
    consentState?: {
      analytics: boolean;
      announcements: boolean;
      location_device: boolean;
    };
    recommendations?: Array<{
      instanceId: string;
      canonicalName: string;
      startDate: string;
      sourceLocationLabel: string;
    }>;
  } | null>(null);
  const router = useRouter();

  const [countries, setCountries] = useState<Array<{ code: string; name: string }>>([]);
  const [regions, setRegions] = useState<Array<{ code: string; name: string }>>([]);
  const [districts, setDistricts] = useState<Array<{ code: string; name: string }>>([]);
  const [countryCode, setCountryCode] = useState("IN");
  const [stateCode, setStateCode] = useState("TN");
  const [districtName, setDistrictName] = useState("");
  const [city, setCity] = useState("");
  const [travelForm, setTravelForm] = useState({
    label: "",
    country_code: "US",
    city: "",
    active_from: "",
    active_to: "",
  });
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/personalization");
    if (res.ok) {
      const json = await res.json();
      setBundle(json);
      if (json.locationPrefs) {
        setCountryCode(json.locationPrefs.country_code || "IN");
        setStateCode(json.locationPrefs.admin1_code || "");
        setDistrictName(json.locationPrefs.district_name || "");
        setCity(json.locationPrefs.city || "");
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      const res = await fetch(
        `/api/geography?country=${encodeURIComponent(countryCode)}&state=${encodeURIComponent(stateCode)}`
      );
      if (res.ok) {
        const json = await res.json();
        setCountries(json.countries ?? []);
        setRegions(json.regions ?? []);
        setDistricts(json.districts ?? []);
      }
    })();
  }, [countryCode, stateCode]);

  async function saveLocation() {
    const matchedCountry = countries.find((c) => c.code === countryCode);
    const matchedRegion = regions.find(
      (r) => r.code === stateCode || r.name === stateCode
    );
    const res = await fetch("/api/personalization", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        country_code: countryCode || null,
        country_name: matchedCountry?.name ?? countryCode,
        admin1_code: stateCode || null,
        state_name: matchedRegion?.name ?? (stateCode || null),
        district_name: districtName || null,
        city: city || null,
      }),
    });
    if (res.ok) {
      setNotice("Home region updated! Regional holidays & festivals refreshed without changing personal events.");
      await load();
    }
  }

  async function toggleLayer(key: string, checked: boolean) {
    if (!bundle) return;
    const nextLayers = { ...bundle.calendarPrefs.enabled_layers, [key]: checked };
    setBundle({
      ...bundle,
      calendarPrefs: { ...bundle.calendarPrefs, enabled_layers: nextLayers },
    });
    await fetch("/api/personalization", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled_layers: { [key]: checked } }),
    });
  }

  async function addTravel() {
    if (!travelForm.label.trim() || !travelForm.country_code.trim()) return;
    await fetch("/api/personalization", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_travel_location",
        label: travelForm.label.trim(),
        country_code: travelForm.country_code.trim().toUpperCase(),
        city: travelForm.city.trim() || undefined,
        active_from: travelForm.active_from || null,
        active_to: travelForm.active_to || null,
      }),
    });
    setTravelForm({ label: "", country_code: "US", city: "", active_from: "", active_to: "" });
    setNotice("Travel destination added cleanly.");
    await load();
  }

  return (
    <div className="space-y-6">
      {notice ? (
        <div className="rounded-lg border border-primary/40 bg-primary/10 px-4 py-2 text-xs text-primary">
          {notice}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MapPin className="h-4 w-4 text-primary" />
            Home Location & Regional Holiday Profile
          </CardTitle>
          <CardDescription>
            Change your country, state/province, district, or city anytime. Personal events stay safe.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label className="text-xs">Country</Label>
              <select
                value={countryCode}
                onChange={(e) => {
                  setCountryCode(e.target.value);
                  setStateCode("");
                  setDistrictName("");
                }}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-xs"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">State / Province</Label>
              <select
                value={stateCode}
                onChange={(e) => {
                  setStateCode(e.target.value);
                  setDistrictName("");
                }}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-xs"
              >
                <option value="">All States</option>
                {regions.map((r) => (
                  <option key={r.code} value={r.code}>{r.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">District / County</Label>
              {districts.length > 0 ? (
                <select
                  value={districtName}
                  onChange={(e) => setDistrictName(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-xs"
                >
                  <option value="">All Districts</option>
                  {districts.map((d) => (
                    <option key={d.code} value={d.name}>{d.name}</option>
                  ))}
                </select>
              ) : (
                <Input value={districtName} onChange={(e) => setDistrictName(e.target.value)} placeholder="District" className="text-xs" />
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">City / Locality</Label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Optional city" className="text-xs" />
            </div>
          </div>
          <Button size="sm" onClick={() => void saveLocation()}>
            <Globe2 className="mr-1.5 h-3.5 w-3.5" />
            Update Home Region
          </Button>
        </CardContent>
      </Card>

      {/* Travel Locations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plane className="h-4 w-4 text-primary" />
            Saved & Travel Locations
          </CardTitle>
          <CardDescription>
            View regional festivals and holidays for trip destinations without changing your home profile.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-5">
            <Input placeholder="Trip Label (London)" value={travelForm.label} onChange={(e) => setTravelForm({ ...travelForm, label: e.target.value })} className="text-xs" />
            <Input placeholder="Country (GB)" value={travelForm.country_code} onChange={(e) => setTravelForm({ ...travelForm, country_code: e.target.value })} className="text-xs" />
            <Input type="date" value={travelForm.active_from} onChange={(e) => setTravelForm({ ...travelForm, active_from: e.target.value })} className="text-xs" />
            <Input type="date" value={travelForm.active_to} onChange={(e) => setTravelForm({ ...travelForm, active_to: e.target.value })} className="text-xs" />
            <Button size="sm" onClick={() => void addTravel()}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Add Trip
            </Button>
          </div>
          <div className="space-y-1.5">
            {(bundle?.savedLocations ?? []).map((sl) => (
              <div key={sl.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                <span>
                  <strong>{sl.label}</strong> ({sl.country_code}) {sl.active_from ? `· ${sl.active_from} → ${sl.active_to ?? "ongoing"}` : ""}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await fetch("/api/personalization", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "remove_saved_location", id: sl.id }),
                    });
                    await load();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 11 Personalized Calendar Layers + Theme Override */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Layers className="h-4 w-4 text-primary" />
            Calendar Visibility Layers & Festival Theme Automation
          </CardTitle>
          <CardDescription>
            Independently control which global, regional, religious, or personal layers appear across your calendar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {LAYER_LABELS.map((item) => (
              <div key={item.key} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="pr-3">
                  <p className="text-xs font-medium">{item.label}</p>
                  <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                </div>
                <Switch
                  checked={Boolean(bundle?.calendarPrefs.enabled_layers[item.key])}
                  onCheckedChange={(checked) => void toggleLayer(item.key, checked)}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
            <div>
              <p className="text-xs font-medium flex items-center gap-1.5">
                <Palette className="h-3.5 w-3.5 text-primary" />
                Workspace Theme Preset
                {bundle?.activeTheme ? (
                  <Badge variant="outline" className="text-[10px]">
                    Active: {bundle.activeTheme.name}
                    {bundle.activeThemeRuleName ? ` (${bundle.activeThemeRuleName})` : ""}
                  </Badge>
                ) : null}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Override Admin/Festival theme rules or keep automatic seasonal switching
              </p>
            </div>
            <select
              value={bundle?.calendarPrefs.selected_theme_id ?? ""}
              onChange={async (e) => {
                const nextId = e.target.value || null;
                await fetch("/api/personalization", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ selected_theme_id: nextId }),
                });
                setNotice(
                  nextId
                    ? "Personal theme override applied."
                    : "Restored automatic Admin & Festival theme."
                );
                await load();
                router.refresh();
              }}
              className="flex h-9 rounded-lg border border-input bg-background px-3 text-xs"
            >
              <option value="">Automatic (Admin &amp; Festival Theme)</option>
              {(bundle?.availableThemes ?? []).map((th) => (
                <option key={th.id} value={th.id}>
                  {th.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-xs font-medium flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Allow Automatic Festival Themes
              </p>
              <p className="text-[11px] text-muted-foreground">
                Automatically highlight Pongal, Diwali, Eid, Christmas or New Year visual accents when active
              </p>
            </div>
            <Switch
              checked={bundle?.calendarPrefs.allow_festival_auto_theme ?? true}
              onCheckedChange={async (checked) => {
                await fetch("/api/personalization", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ allow_festival_auto_theme: checked }),
                });
                await load();
                router.refresh();
              }}
            />
          </div>

          {/* Privacy & Communication Consents */}
          <div className="rounded-lg border border-border p-3.5 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Privacy &amp; Notification Consents
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded border border-border/70 px-3 py-2 text-xs">
                <div>
                  <p className="font-medium">Festival &amp; Regional Announcements</p>
                  <p className="text-[11px] text-muted-foreground">Receive holiday notices from Admin</p>
                </div>
                <Switch
                  checked={bundle?.consentState?.announcements ?? true}
                  onCheckedChange={async (checked) => {
                    await fetch("/api/personalization", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "record_consent",
                        consent_type: "announcements",
                        granted: checked,
                        purpose: "Workspace announcement delivery preference",
                      }),
                    });
                    setNotice(checked ? "Regional announcements enabled." : "Opted out of optional announcements.");
                    await load();
                  }}
                />
              </div>
              <div className="flex items-center justify-between rounded border border-border/70 px-3 py-2 text-xs">
                <div>
                  <p className="font-medium">Usage Analytics Consent</p>
                  <p className="text-[11px] text-muted-foreground">Privacy-safe feature telemetry (no fingerprinting)</p>
                </div>
                <Switch
                  checked={bundle?.consentState?.analytics ?? true}
                  onCheckedChange={async (checked) => {
                    await fetch("/api/personalization", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "record_consent",
                        consent_type: "analytics",
                        granted: checked,
                        purpose: "Signed-in analytics preference",
                      }),
                    });
                    setNotice(checked ? "Analytics consent granted." : "Analytics tracking opted out.");
                    await load();
                  }}
                />
              </div>
            </div>
            {bundle?.locationPrefs?.location_permission_status === "granted" ? (
              <div className="flex items-center justify-between rounded border border-border/70 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  Device-assisted geolocation is active for regional setup.
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await fetch("/api/personalization", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        location_permission_status: "manual",
                        source_kind: "user_selected",
                      }),
                    });
                    await fetch("/api/personalization", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "record_consent",
                        consent_type: "location_device",
                        granted: false,
                        purpose: "Revoked browser geolocation permission",
                      }),
                    });
                    setNotice("Switched location mode back to manual region selection.");
                    await load();
                  }}
                >
                  Revoke Device Location
                </Button>
              </div>
            ) : null}
          </div>

          {(bundle?.recommendations ?? []).length > 0 ? (
            <div className="pt-2 space-y-2">
              <p className="text-xs font-semibold">Upcoming Personalized Events Near Your Region</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {bundle?.recommendations?.slice(0, 4).map((rec) => (
                  <div key={rec.instanceId} className="rounded-lg border border-border px-3 py-2 text-xs flex justify-between gap-2">
                    <span className="truncate font-medium">{rec.canonicalName}</span>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {rec.startDate} · {rec.sourceLocationLabel}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
