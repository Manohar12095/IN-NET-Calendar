"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Plus, Save, SlidersHorizontal } from "lucide-react";
import type { ResolvedPortalConfig } from "@/lib/admin/portal-config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const GROUPS = [
  { id: "business", label: "1. Business & App" },
  { id: "branding", label: "2. Branding & Logos" },
  { id: "contact", label: "3. Contact Details" },
  { id: "social", label: "4. Social Links" },
  { id: "seo", label: "5. SEO & Analytics" },
  { id: "privacy", label: "6. Cookies & Privacy" },
  { id: "visual", label: "7. Visual & Sound" },
  { id: "email", label: "8. Forms & Email" },
  { id: "ai", label: "9. AI Assistant" },
  { id: "languages", label: "10. Languages" },
  { id: "security", label: "11. Security & Portal" },
  { id: "maintenance", label: "12. Maintenance Mode" },
  { id: "custom_code", label: "13. Custom Code (Superadmin)" },
] as const;

export function AdminSettingsWorkspace({ portalSlug }: { portalSlug: string }) {
  const [group, setGroup] = useState<(typeof GROUPS)[number]["id"]>("business");
  const [cfg, setCfg] = useState<ResolvedPortalConfig | null>(null);
  const [languages, setLanguages] = useState<Array<{ code: string; name: string; native_name: string; enabled: boolean; is_default: boolean }>>([]);
  const [newLang, setNewLang] = useState({ code: "", name: "", native_name: "" });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [setRes, langRes] = await Promise.all([
      fetch("/api/admin/settings"),
      fetch("/api/admin/languages"),
    ]);
    if (setRes.ok) {
      const sJson = (await setRes.json()) as { settings: ResolvedPortalConfig };
      setCfg(sJson.settings);
    }
    if (langRes.ok) {
      const lJson = (await langRes.json()) as { languages: typeof languages };
      setLanguages(lJson.languages ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveGroup(payload: Record<string, unknown>) {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        settings?: ResolvedPortalConfig;
        error?: string;
      } | null;
      if (!res.ok) {
        setNotice(json?.error ?? "Save failed");
        return;
      }
      if (json?.settings) {
        setCfg(json.settings);
        if (json.settings.adminPortalSlug !== portalSlug) {
          window.location.href = `/${json.settings.adminPortalSlug}/settings`;
          return;
        }
      }
      setNotice("Settings saved and cache invalidated cleanly.");
    } finally {
      setSaving(false);
    }
  }

  if (!cfg) {
    return <p className="text-xs text-zinc-400">Loading settings...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <SlidersHorizontal className="h-6 w-6 text-indigo-400" />
          General Settings Centre (13 Groups)
        </h1>
        <p className="text-xs text-zinc-400">
          Central configuration for business profile, public `/` landing toggle, hidden admin portal URL, maintenance mode, languages & custom code
        </p>
      </div>

      {notice ? (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-xs text-indigo-200 flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-400" />
          {notice}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-2 space-y-0.5 h-fit">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium ${
                group === g.id
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 space-y-5">
          {group === "business" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">1. Business, App & Public Home Mode</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-400">Application Name</Label>
                  <Input value={cfg.businessDetails.appName} onChange={(e) => setCfg({ ...cfg, businessDetails: { ...cfg.businessDetails, appName: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-400">Company Name</Label>
                  <Input value={cfg.businessDetails.companyName} onChange={(e) => setCfg({ ...cfg, businessDetails: { ...cfg.businessDetails, companyName: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-400">Website URL</Label>
                  <Input value={cfg.businessDetails.website} onChange={(e) => setCfg({ ...cfg, businessDetails: { ...cfg.businessDetails, website: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-400">Public Root `/` Behavior (Signed-Out Visitors)</Label>
                  <select
                    value={cfg.publicHomeMode}
                    onChange={(e) => setCfg({ ...cfg, publicHomeMode: e.target.value as "cms_home" | "redirect_login" })}
                    className="h-9 w-full rounded border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                  >
                    <option value="cms_home">Show CMS Home Page (/blog, /faq, /contact + Sign In)</option>
                    <option value="redirect_login">Direct Redirect to /login</option>
                  </select>
                </div>
              </div>
              <Textarea rows={2} value={cfg.businessDetails.description} onChange={(e) => setCfg({ ...cfg, businessDetails: { ...cfg.businessDetails, description: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
              <Button disabled={saving} onClick={() => void saveGroup({ business_details: cfg.businessDetails, public_home_mode: cfg.publicHomeMode })} className="bg-indigo-600 text-white">
                <Save className="mr-1.5 h-3.5 w-3.5" /> Save Business Settings
              </Button>
            </div>
          ) : null}

          {group === "branding" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">2. Branding & Logos</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["mainLogoUrl", "altLogoUrl", "faviconUrl", "appIconUrl", "socialImageUrl", "emailLogoUrl"] as const).map((field) => (
                  <div key={field} className="space-y-1">
                    <Label className="text-xs text-zinc-400">{field}</Label>
                    <Input value={cfg.branding[field]} onChange={(e) => setCfg({ ...cfg, branding: { ...cfg.branding, [field]: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
                  </div>
                ))}
              </div>
              <Button disabled={saving} onClick={() => void saveGroup({ branding: cfg.branding })} className="bg-indigo-600 text-white">Save Branding</Button>
            </div>
          ) : null}

          {group === "contact" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">3. Contact Details</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["supportEmail", "contactEmail", "phone", "supportUrl", "helpCentreUrl"] as const).map((field) => (
                  <div key={field} className="space-y-1">
                    <Label className="text-xs text-zinc-400">{field}</Label>
                    <Input value={cfg.contactDetails[field]} onChange={(e) => setCfg({ ...cfg, contactDetails: { ...cfg.contactDetails, [field]: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
                  </div>
                ))}
              </div>
              <Button disabled={saving} onClick={() => void saveGroup({ contact_details: cfg.contactDetails })} className="bg-indigo-600 text-white">Save Contact Details</Button>
            </div>
          ) : null}

          {group === "social" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">4. Social Links</h2>
              {cfg.socialLinks.map((s, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2">
                  <Input value={s.label} onChange={(e) => {
                    const next = [...cfg.socialLinks];
                    next[idx] = { ...s, label: e.target.value };
                    setCfg({ ...cfg, socialLinks: next });
                  }} placeholder="Label" className="bg-zinc-950 border-zinc-700 text-white" />
                  <Input value={s.url} onChange={(e) => {
                    const next = [...cfg.socialLinks];
                    next[idx] = { ...s, url: e.target.value };
                    setCfg({ ...cfg, socialLinks: next });
                  }} placeholder="https://..." className="col-span-2 bg-zinc-950 border-zinc-700 text-white" />
                </div>
              ))}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setCfg({ ...cfg, socialLinks: [...cfg.socialLinks, { label: "Website", url: "https://", visible: true }] })} className="border-zinc-700 text-zinc-200">
                  <Plus className="mr-1 h-3.5 w-3.5" /> Add Social Link
                </Button>
                <Button disabled={saving} onClick={() => void saveGroup({ social_links: cfg.socialLinks })} className="bg-indigo-600 text-white">Save Social Links</Button>
              </div>
            </div>
          ) : null}

          {group === "seo" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">5. SEO & Analytics Defaults</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input value={cfg.seoDefaults.defaultTitle} onChange={(e) => setCfg({ ...cfg, seoDefaults: { ...cfg.seoDefaults, defaultTitle: e.target.value } })} placeholder="Default Title" className="bg-zinc-950 border-zinc-700 text-white" />
                <Input value={cfg.seoDefaults.analyticsId} onChange={(e) => setCfg({ ...cfg, seoDefaults: { ...cfg.seoDefaults, analyticsId: e.target.value } })} placeholder="Analytics ID" className="bg-zinc-950 border-zinc-700 text-white" />
              </div>
              <Textarea rows={2} value={cfg.seoDefaults.defaultDescription} onChange={(e) => setCfg({ ...cfg, seoDefaults: { ...cfg.seoDefaults, defaultDescription: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
              <div className="flex gap-4 text-xs text-zinc-300">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={cfg.seoDefaults.enableSitemap} onChange={(e) => setCfg({ ...cfg, seoDefaults: { ...cfg.seoDefaults, enableSitemap: e.target.checked } })} /> Enable Sitemap</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={cfg.seoDefaults.allowIndexing} onChange={(e) => setCfg({ ...cfg, seoDefaults: { ...cfg.seoDefaults, allowIndexing: e.target.checked } })} /> Allow Search Indexing</label>
              </div>
              <Button disabled={saving} onClick={() => void saveGroup({ seo_defaults: cfg.seoDefaults })} className="bg-indigo-600 text-white">Save SEO Defaults</Button>
            </div>
          ) : null}

          {group === "privacy" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">6. Cookies & Privacy Consent</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-400">Retention Window (Days)</Label>
                  <Input type="number" value={cfg.privacyCookies.retentionDays} onChange={(e) => setCfg({ ...cfg, privacyCookies: { ...cfg.privacyCookies, retentionDays: Number(e.target.value) } })} className="bg-zinc-950 border-zinc-700 text-white" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-400">Privacy Policy Path</Label>
                  <Input value={cfg.privacyCookies.privacyPolicyUrl} onChange={(e) => setCfg({ ...cfg, privacyCookies: { ...cfg.privacyCookies, privacyPolicyUrl: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input type="checkbox" checked={cfg.privacyCookies.cookieConsentEnabled} onChange={(e) => setCfg({ ...cfg, privacyCookies: { ...cfg.privacyCookies, cookieConsentEnabled: e.target.checked } })} />
                Require explicit Analytics & Cookie Consent Banner
              </label>
              <Button disabled={saving} onClick={() => void saveGroup({ privacy_cookies: cfg.privacyCookies })} className="bg-indigo-600 text-white">Save Privacy Config</Button>
            </div>
          ) : null}

          {group === "visual" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">7. Visual Effects & Notification Sounds</h2>
              <div className="grid gap-2 sm:grid-cols-2 text-xs text-zinc-300">
                {(["animationsEnabled", "transitionsEnabled", "soundEffectsEnabled", "notificationSoundsEnabled", "respectReducedMotion"] as const).map((k) => (
                  <label key={k} className="flex items-center gap-2">
                    <input type="checkbox" checked={cfg.visualSound[k]} onChange={(e) => setCfg({ ...cfg, visualSound: { ...cfg.visualSound, [k]: e.target.checked } })} />
                    {k}
                  </label>
                ))}
              </div>
              <Button disabled={saving} onClick={() => void saveGroup({ visual_sound: cfg.visualSound })} className="bg-indigo-600 text-white">Save Visual & Sound</Button>
            </div>
          ) : null}

          {group === "email" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">8. Forms & Email Configuration</h2>
              <p className="text-xs text-zinc-400">API keys and SMTP passwords remain server-side in environment variables and are never exposed here.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input value={cfg.formsEmail.fromName} onChange={(e) => setCfg({ ...cfg, formsEmail: { ...cfg.formsEmail, fromName: e.target.value } })} placeholder="From Name" className="bg-zinc-950 border-zinc-700 text-white" />
                <Input value={cfg.formsEmail.fromEmail} onChange={(e) => setCfg({ ...cfg, formsEmail: { ...cfg.formsEmail, fromEmail: e.target.value } })} placeholder="From Email" className="bg-zinc-950 border-zinc-700 text-white" />
              </div>
              <Button disabled={saving} onClick={() => void saveGroup({ forms_email: cfg.formsEmail })} className="bg-indigo-600 text-white">Save Email Settings</Button>
            </div>
          ) : null}

          {group === "ai" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">9. AI Assistant Behavior</h2>
              <Input value={cfg.aiConfig.personality} onChange={(e) => setCfg({ ...cfg, aiConfig: { ...cfg.aiConfig, personality: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
              <Textarea rows={3} value={cfg.aiConfig.systemInstructions} onChange={(e) => setCfg({ ...cfg, aiConfig: { ...cfg.aiConfig, systemInstructions: e.target.value } })} placeholder="Custom assistant instructions..." className="bg-zinc-950 border-zinc-700 text-white" />
              <Button disabled={saving} onClick={() => void saveGroup({ ai_config: cfg.aiConfig })} className="bg-indigo-600 text-white">Save AI Settings</Button>
            </div>
          ) : null}

          {group === "languages" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">10. Supported Languages</h2>
              <div className="space-y-2">
                {languages.map((l) => (
                  <div key={l.code} className="flex items-center justify-between rounded bg-zinc-950 px-3 py-2 text-xs">
                    <span className="text-white">{l.name} ({l.native_name}) [{l.code}]</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await fetch("/api/admin/languages", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ code: l.code, enabled: !l.enabled }),
                        });
                        await load();
                      }}
                      className="h-7 text-xs border-zinc-700"
                    >
                      {l.enabled ? "Enabled" : "Disabled"}
                    </Button>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input placeholder="Code (fr)" value={newLang.code} onChange={(e) => setNewLang({ ...newLang, code: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
                <Input placeholder="Name (French)" value={newLang.name} onChange={(e) => setNewLang({ ...newLang, name: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
                <Input placeholder="Native (Français)" value={newLang.native_name} onChange={(e) => setNewLang({ ...newLang, native_name: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
              </div>
              <Button
                size="sm"
                onClick={async () => {
                  if (!newLang.code || !newLang.name) return;
                  await fetch("/api/admin/languages", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newLang),
                  });
                  setNewLang({ code: "", name: "", native_name: "" });
                  await load();
                }}
                className="bg-indigo-600 text-white"
              >
                Add Language
              </Button>
            </div>
          ) : null}

          {group === "security" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">11. Hidden Admin Portal URL & Access Controls</h2>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Secret Admin Portal URL Slug (Currently /{cfg.adminPortalSlug})</Label>
                <Input value={cfg.adminPortalSlug} onChange={(e) => setCfg({ ...cfg, adminPortalSlug: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white font-mono" />
                <p className="text-[11px] text-amber-300">Note: Whenever this slug is not &apos;admin&apos;, /admin returns 404 Not Found. Bookmark your new secret URL before saving!</p>
              </div>
              <Button disabled={saving} onClick={() => void saveGroup({ admin_portal_slug: cfg.adminPortalSlug })} className="bg-indigo-600 text-white">Update Secret Portal URL</Button>
            </div>
          ) : null}

          {group === "maintenance" ? (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-white">12. Maintenance Mode (Admin Always Bypasses)</h2>
              <label className="flex items-center gap-2 text-xs text-amber-300">
                <input type="checkbox" checked={cfg.maintenanceMode.enabled} onChange={(e) => setCfg({ ...cfg, maintenanceMode: { ...cfg.maintenanceMode, enabled: e.target.checked } })} />
                Enable Maintenance Mode Across Public App
              </label>
              <Textarea rows={2} value={cfg.maintenanceMode.message} onChange={(e) => setCfg({ ...cfg, maintenanceMode: { ...cfg.maintenanceMode, message: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white" />
              <Input placeholder="Expected restoration notice (e.g. Back at 18:00 IST)" value={cfg.maintenanceMode.expected_restore ?? ""} onChange={(e) => setCfg({ ...cfg, maintenanceMode: { ...cfg.maintenanceMode, expected_restore: e.target.value || null } })} className="bg-zinc-950 border-zinc-700 text-white" />
              <Button disabled={saving} onClick={() => void saveGroup({ maintenance_mode: cfg.maintenanceMode })} className="bg-amber-600 text-white">Save Maintenance Mode</Button>
            </div>
          ) : null}

          {group === "custom_code" ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-3 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>Only Superadmin may publish executable header/footer scripts or custom CSS. Avoid untrusted third-party scripts.</span>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Custom CSS</Label>
                <Textarea rows={3} value={cfg.customCode.css} onChange={(e) => setCfg({ ...cfg, customCode: { ...cfg.customCode, css: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white font-mono text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Approved Analytics / Footer Snippets</Label>
                <Textarea rows={3} value={cfg.customCode.analyticsScripts} onChange={(e) => setCfg({ ...cfg, customCode: { ...cfg.customCode, analyticsScripts: e.target.value } })} className="bg-zinc-950 border-zinc-700 text-white font-mono text-xs" />
              </div>
              <Button disabled={saving} onClick={() => void saveGroup({ custom_code: cfg.customCode })} className="bg-indigo-600 text-white">Publish Custom Code</Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
