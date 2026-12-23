"use client";

import { useCallback, useEffect, useState } from "react";
import { Globe, Plus, RefreshCw, Search, Trash2, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface GlobalEvent {
  id: string;
  event_key: string;
  canonical_name: string;
  local_name: string | null;
  description: string | null;
  country_code: string | null;
  state_or_province: string | null;
  district_or_county: string | null;
  locality: string | null;
  time_zone: string;
  calendar_system: string;
  date_rule: string;
  category_slug: string | null;
  official_status: string;
  event_visibility: "published" | "hidden" | "draft" | "discontinued";
  is_published: boolean;
  source_volume: string | null;
  instances?: Array<{
    id: string;
    calendar_year: number;
    local_start_date: string;
    local_end_date: string;
    confirmation_status: string;
  }>;
}

interface GlobalCal {
  id: string;
  slug: string;
  name: string;
  calendar_type: string;
  default_calendar_system: string;
  country_code: string | null;
  is_active: boolean;
}

export function AdminGlobalCalendarWorkspace({
  mode,
}: {
  mode: "calendars" | "events";
}) {
  const [events, setEvents] = useState<GlobalEvent[]>([]);
  const [calendars, setCalendars] = useState<GlobalCal[]>([]);
  const [categories, setCategories] = useState<Array<{ slug: string; name: string }>>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [system, setSystem] = useState("");
  const [editing, setEditing] = useState<GlobalEvent | null>(null);
  const [updateScope, setUpdateScope] = useState<
    "entire_rule" | "this_year" | "future_instances" | "special_exception" | "discontinue"
  >("entire_rule");
  const [overrideDate, setOverrideDate] = useState("");
  const [reason, setReason] = useState("Official verification update");
  const [showCalForm, setShowCalForm] = useState(false);
  const [calName, setCalName] = useState("");
  const [calSlug, setCalSlug] = useState("");
  const [calType, setCalType] = useState("global");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    batchId: string;
    totalDetected: number;
    totalNew: number;
    totalUpdated: number;
    totalManualReview: number;
    duplicatesSkipped: number;
    correctionsApplied: number;
  } | null>(null);

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set("q", search.trim());
    if (country.trim()) p.set("country", country.trim().toUpperCase());
    if (category) p.set("category", category);
    if (system) p.set("system", system);
    const res = await fetch(`/api/admin/global-events?${p.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as {
        events: GlobalEvent[];
        total: number;
        calendars: GlobalCal[];
        categories: Array<{ slug: string; name: string }>;
      };
      setEvents(json.events ?? []);
      setTotal(json.total ?? 0);
      setCalendars(json.calendars ?? []);
      setCategories(json.categories ?? []);
    }
  }, [category, country, search, system]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveEvent() {
    if (!editing || !editing.canonical_name.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const isCreate = !editing.id;
      const payload = isCreate
        ? {
            canonical_name: editing.canonical_name,
            local_name: editing.local_name || null,
            description: editing.description || null,
            country_code: editing.country_code || null,
            state_or_province: editing.state_or_province || null,
            district_or_county: editing.district_or_county || null,
            locality: editing.locality || null,
            time_zone: editing.time_zone || "UTC",
            calendar_system: editing.calendar_system || "gregorian",
            date_rule: editing.date_rule || "Jan 1 (Fixed)",
            category_slug: editing.category_slug || "cultural_festival",
            official_status: editing.official_status || "TRADITIONAL_COMMUNITY_EVENT",
            sample_year_start_date: overrideDate || undefined,
          }
        : {
            id: editing.id,
            update_scope: updateScope,
            reason,
            local_start_date: overrideDate || undefined,
            target_year: overrideDate ? Number(overrideDate.slice(0, 4)) : undefined,
            canonical_name: editing.canonical_name,
            local_name: editing.local_name,
            description: editing.description,
            date_rule: editing.date_rule,
            calendar_system: editing.calendar_system,
            category_slug: editing.category_slug,
            country_code: editing.country_code,
            state_or_province: editing.state_or_province,
            district_or_county: editing.district_or_county,
            locality: editing.locality,
            event_visibility: editing.event_visibility,
            is_published: editing.is_published,
          };

      const res = await fetch("/api/admin/global-events", {
        method: isCreate ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        globalCalendarVersion?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        setNotice(json?.error ?? "Save failed");
        return;
      }
      setEditing(null);
      setOverrideDate("");
      setNotice(
        `Saved & propagated across app (Global Calendar v${json?.globalCalendarVersion ?? "?"}). Personal user events untouched.`
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  type ImportAction = "preview" | "approve" | "commit" | "reject";
  interface ImportResponse {
    message?: string;
    error?: string;
    batch?: { id: string; status: string };
    summary?: {
      totalDetected?: number;
      totalNew?: number;
      totalUpdated?: number;
      totalManualReview?: number;
      duplicatesSkipped?: number;
      correctionsApplied?: number;
    };
  }

  async function runEncyclopediaImport(
    action: ImportAction,
    batchId?: string
  ): Promise<ImportResponse | null> {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/global-events/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(batchId ? { action, batchId } : { action }),
      });
      const json = (await res.json().catch(() => null)) as ImportResponse | null;
      if (!res.ok) {
        setNotice(json?.error ?? "Import request failed");
        return null;
      }
      if (action === "preview" && json?.batch?.id) {
        const summary = json.summary ?? {};
        setImportPreview({
          batchId: json.batch.id,
          totalDetected: summary.totalDetected ?? 0,
          totalNew: summary.totalNew ?? 0,
          totalUpdated: summary.totalUpdated ?? 0,
          totalManualReview: summary.totalManualReview ?? 0,
          duplicatesSkipped: summary.duplicatesSkipped ?? 0,
          correctionsApplied: summary.correctionsApplied ?? 0,
        });
        setNotice(json.message ?? "Preview ready. Review and approve to commit.");
      } else {
        setNotice(json?.message ?? `Import action "${action}" completed.`);
      }
      return json;
    } finally {
      setBusy(false);
    }
  }

  async function commitImportPreview() {
    if (!importPreview) return;
    const batchId = importPreview.batchId;
    setBusy(true);
    setNotice(null);
    try {
      const approveRes = await fetch("/api/admin/global-events/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", batchId }),
      });
      const approveJson = (await approveRes
        .json()
        .catch(() => null)) as ImportResponse | null;
      if (!approveRes.ok) {
        setNotice(approveJson?.error ?? "Preview approval failed");
        return;
      }

      const commitRes = await fetch("/api/admin/global-events/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "commit", batchId }),
      });
      const commitJson = (await commitRes
        .json()
        .catch(() => null)) as ImportResponse | null;
      if (!commitRes.ok) {
        setNotice(commitJson?.error ?? "Encyclopedia import commit failed");
        setImportPreview(null);
        await load();
        return;
      }
      setNotice(commitJson?.message ?? "Encyclopedia import completed.");
      setImportPreview(null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function rejectImportPreview() {
    if (!importPreview) return;
    const result = await runEncyclopediaImport("reject", importPreview.batchId);
    if (result) setImportPreview(null);
  }

  async function createCalendar() {
    if (!calName.trim() || !calSlug.trim()) return;
    await fetch("/api/admin/global-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "global_calendar",
        name: calName.trim(),
        slug: calSlug.trim().toLowerCase(),
        calendar_type: calType,
      }),
    });
    setShowCalForm(false);
    setCalName("");
    setCalSlug("");
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Globe className="h-6 w-6 text-indigo-400" />
            {mode === "calendars"
              ? "Calendar Management & Layers"
              : `Global Events & Festivals (${total} Records)`}
          </h1>
          <p className="text-xs text-zinc-400">
            Centralized authoritative records. Administrative edits bump Global Calendar Version and propagate instantly without altering user personal events.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy || importPreview !== null}
            onClick={() => void runEncyclopediaImport("preview")}
            className="border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
          >
            <UploadCloud className="mr-1.5 h-3.5 w-3.5" />
            Preview V1 + V2 + V3 Import
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowCalForm(true)}
            className="border-zinc-700 text-zinc-200"
          >
            Add Global Collection
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditing({
                id: "",
                event_key: "",
                canonical_name: "",
                local_name: "",
                description: "",
                country_code: "IN",
                state_or_province: "Tamil Nadu",
                district_or_county: "",
                locality: "",
                time_zone: "Asia/Kolkata",
                calendar_system: "gregorian",
                date_rule: "",
                category_slug: "cultural_festival",
                official_status: "TRADITIONAL_COMMUNITY_EVENT",
                event_visibility: "published",
                is_published: true,
                source_volume: "ADMIN",
              });
              setOverrideDate("");
            }}
            className="bg-indigo-600 text-white"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Global Event
          </Button>
        </div>
      </div>

      {notice ? (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2.5 text-xs text-indigo-200">
          {notice}
        </div>
      ) : null}

      {importPreview ? (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-semibold text-emerald-200">
                Preview batch {importPreview.batchId.slice(0, 8)}… ready for approval
              </p>
              <p className="text-emerald-100/80">
                {importPreview.totalDetected} detected · {importPreview.totalNew} new ·{" "}
                {importPreview.totalUpdated} updates · {importPreview.totalManualReview} manual review ·{" "}
                {importPreview.duplicatesSkipped} duplicates skipped ·{" "}
                {importPreview.correctionsApplied} corrections
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={() => void commitImportPreview()}
                className="bg-emerald-600 text-white hover:bg-emerald-500"
              >
                Approve &amp; Commit Import
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void rejectImportPreview()}
                className="border-zinc-600 text-zinc-200"
              >
                Reject Preview
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Global Collections Strip */}
      {mode === "calendars" || calendars.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {calendars.map((c) => (
            <div key={c.id} className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">{c.name}</span>
                <Badge className="text-[10px] bg-indigo-500/20 text-indigo-300">
                  {c.calendar_type}
                </Badge>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                System: {c.default_calendar_system} · {c.country_code || "Global"}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search event, district, state..."
            className="pl-9 bg-zinc-900 border-zinc-700 text-white"
          />
        </div>
        <Input
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          placeholder="Country (e.g. IN, US)"
          className="w-36 bg-zinc-900 border-zinc-700 text-white"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.slug} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          value={system}
          onChange={(e) => setSystem(e.target.value)}
          className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
        >
          <option value="">All Calendar Systems</option>
          <option value="gregorian">Gregorian</option>
          <option value="hindu_lunisolar">Hindu Lunisolar</option>
          <option value="tamil">Tamil Solar</option>
          <option value="hijri">Islamic (Hijri)</option>
          <option value="hebrew">Hebrew</option>
          <option value="chinese_lunisolar">Chinese Lunisolar</option>
          <option value="christian">Christian Movable</option>
          <option value="buddhist">Buddhist</option>
          <option value="sikh">Sikh</option>
        </select>
        <Button size="sm" variant="outline" onClick={() => void load()} className="border-zinc-700 text-zinc-200">
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Events Table */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-800 text-zinc-400">
            <tr>
              <th className="p-3">Event Name</th>
              <th className="p-3">Geography</th>
              <th className="p-3">System & Rule</th>
              <th className="p-3">Upcoming Date</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {events.map((ev) => {
              const inst = ev.instances?.[0];
              return (
                <tr key={ev.id} className="hover:bg-zinc-950/50">
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(ev);
                        setOverrideDate(inst?.local_start_date ?? "");
                      }}
                      className="font-medium text-white hover:text-indigo-400 text-left"
                    >
                      {ev.canonical_name}
                    </button>
                    {ev.local_name ? (
                      <p className="text-[11px] text-violet-300">{ev.local_name}</p>
                    ) : null}
                  </td>
                  <td className="p-3 text-zinc-300">
                    {[ev.country_code, ev.state_or_province, ev.district_or_county, ev.locality]
                      .filter(Boolean)
                      .join(" · ") || "Global"}
                  </td>
                  <td className="p-3 text-zinc-400">
                    <span className="text-zinc-200">{ev.calendar_system}</span>
                    <p className="text-[11px] line-clamp-1">{ev.date_rule}</p>
                  </td>
                  <td className="p-3 text-zinc-300">
                    {inst ? `${inst.local_start_date} (${inst.confirmation_status})` : "Rule / Pending"}
                  </td>
                  <td className="p-3">
                    <Badge
                      className={
                        ev.is_published && ev.event_visibility === "published"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-zinc-800 text-zinc-400"
                      }
                    >
                      {ev.event_visibility}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await fetch(`/api/admin/global-events?id=${ev.id}`, { method: "DELETE" });
                        await load();
                      }}
                      className="h-7 w-7 text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              );
            })}
            {events.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-zinc-500">
                  No global events imported yet. Click &ldquo;Import V1 + V2 + V3 Encyclopedias&rdquo; above after completing database migrations!
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Global Event Edit Modal with Explicit Update Scope */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-zinc-800 bg-zinc-900 p-6 space-y-4 my-6">
            <h2 className="text-lg font-semibold text-white">
              {editing.id ? `Edit Global Event: ${editing.canonical_name}` : "Create Global Event"}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Canonical Name</Label>
                <Input
                  value={editing.canonical_name}
                  onChange={(e) => setEditing({ ...editing, canonical_name: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Local / Tamil Name</Label>
                <Input
                  value={editing.local_name ?? ""}
                  onChange={(e) => setEditing({ ...editing, local_name: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Country Code</Label>
                <Input
                  value={editing.country_code ?? ""}
                  onChange={(e) => setEditing({ ...editing, country_code: e.target.value })}
                  placeholder="IN, US, GB..."
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">State / Province</Label>
                <Input
                  value={editing.state_or_province ?? ""}
                  onChange={(e) => setEditing({ ...editing, state_or_province: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">District / County</Label>
                <Input
                  value={editing.district_or_county ?? ""}
                  onChange={(e) => setEditing({ ...editing, district_or_county: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Locality / Town</Label>
                <Input
                  value={editing.locality ?? ""}
                  onChange={(e) => setEditing({ ...editing, locality: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Calendar System</Label>
                <Input
                  value={editing.calendar_system}
                  onChange={(e) => setEditing({ ...editing, calendar_system: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Date / Recurrence Rule</Label>
                <Input
                  value={editing.date_rule}
                  onChange={(e) => setEditing({ ...editing, date_rule: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-zinc-300">Description</Label>
              <Textarea
                rows={3}
                value={editing.description ?? ""}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="bg-zinc-950 border-zinc-700 text-white"
              />
            </div>

            {/* Update Scope & Date Override */}
            <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/20 p-3 grid gap-3 sm:grid-cols-3">
              {editing.id ? (
                <div className="space-y-1">
                  <Label className="text-xs text-indigo-200">Update Scope</Label>
                  <select
                    value={updateScope}
                    onChange={(e) =>
                      setUpdateScope(e.target.value as typeof updateScope)
                    }
                    className="h-9 w-full rounded border border-indigo-500/40 bg-zinc-950 px-2 text-xs text-white"
                  >
                    <option value="entire_rule">Entire recurrence rule</option>
                    <option value="this_year">Only this year&apos;s instance</option>
                    <option value="future_instances">All future instances</option>
                    <option value="special_exception">Special exception</option>
                    <option value="discontinue">Discontinue event</option>
                  </select>
                </div>
              ) : null}
              <div className="space-y-1">
                <Label className="text-xs text-indigo-200">Instance Date (YYYY-MM-DD)</Label>
                <Input
                  type="date"
                  value={overrideDate}
                  onChange={(e) => setOverrideDate(e.target.value)}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-indigo-200">Audit Reason</Label>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)} className="border-zinc-700 text-zinc-300">
                Cancel
              </Button>
              <Button onClick={() => void saveEvent()} disabled={busy} className="bg-indigo-600 text-white">
                {busy ? "Propagating..." : "Save & Propagate Globally"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {showCalForm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-3">
            <h3 className="text-base font-semibold text-white">Add Global Calendar Collection</h3>
            <Input
              placeholder="Collection Name (e.g. Tamil Nadu Government Holidays)"
              value={calName}
              onChange={(e) => setCalName(e.target.value)}
              className="bg-zinc-950 border-zinc-700 text-white"
            />
            <Input
              placeholder="Slug (e.g. in-tn-govt)"
              value={calSlug}
              onChange={(e) => setCalSlug(e.target.value)}
              className="bg-zinc-950 border-zinc-700 text-white"
            />
            <select
              value={calType}
              onChange={(e) => setCalType(e.target.value)}
              className="h-9 w-full rounded border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
            >
              <option value="global">Global</option>
              <option value="country">Country</option>
              <option value="state">State</option>
              <option value="district">District</option>
              <option value="religious">Religious</option>
              <option value="cultural">Cultural</option>
            </select>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCalForm(false)} className="border-zinc-700 text-zinc-300">
                Cancel
              </Button>
              <Button onClick={() => void createCalendar()} className="bg-indigo-600 text-white">
                Create Collection
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
