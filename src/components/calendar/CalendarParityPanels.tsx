"use client";

import { useCallback, useEffect, useState } from "react";
import * as chrono from "chrono-node";
import {
  CalendarPlus,
  Clock,
  Copy,
  Link2,
  Plus,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface UserCalendarItem {
  id: string;
  name: string;
  color: string;
  calendar_kind: string;
  is_visible: boolean;
  is_favorite: boolean;
  is_default: boolean;
}

export interface EventTemplateItem {
  id: string;
  name: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  location: string | null;
  meeting_link: string | null;
  color: string | null;
  availability: string;
}

interface CalendarSidebarStripProps {
  calendars: UserCalendarItem[];
  onRefreshCalendars: () => Promise<void>;
  onSelectTemplate?: (tpl: EventTemplateItem) => void;
  onQuickCreateNatural: (parsed: {
    title: string;
    startIso: string;
    endIso: string;
  }) => Promise<void>;
}

export function CalendarParityControls({
  calendars,
  onRefreshCalendars,
  onQuickCreateNatural,
}: CalendarSidebarStripProps) {
  const [nlpText, setNlpText] = useState("");
  const [nlpBusy, setNlpBusy] = useState(false);
  const [showCalManager, setShowCalManager] = useState(false);
  const [newCalName, setNewCalName] = useState("");
  const [newCalKind, setNewCalKind] = useState("work");
  const [newCalColor, setNewCalColor] = useState("#10b981");

  const [shareCalId, setShareCalId] = useState("");
  const [shareEmail, setShareEmail] = useState("");
  const [sharePerm, setSharePerm] = useState<"free_busy" | "read" | "edit" | "manage">("read");
  const [sharesSent, setSharesSent] = useState<
    Array<{ id: string; calendar_id: string; shared_with_email: string; permission: string }>
  >([]);
  const [sharedWithMe, setSharedWithMe] = useState<
    Array<{ id: string; permission: string; calendar: { id: string; name: string; color: string } | null }>
  >([]);

  const [showAssistant, setShowAssistant] = useState(false);
  const [participantInput, setParticipantInput] = useState("");
  const [durationMin, setDurationMin] = useState(30);
  const [suggestedSlots, setSuggestedSlots] = useState<
    Array<{ startUtc: string; endUtc: string }>
  >([]);

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [links, setLinks] = useState<
    Array<{ id: string; slug: string; title: string; duration_minutes: number }>
  >([]);
  const [linkTitle, setLinkTitle] = useState("30-Minute Meeting");
  const [linkSlug, setLinkSlug] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const loadMeta = useCallback(async () => {
    const [calRes, linkRes] = await Promise.all([
      fetch("/api/calendars"),
      fetch("/api/scheduling/links"),
    ]);
    if (calRes.ok) {
      const c = await calRes.json();
      setSharesSent(c.sharesSent ?? []);
      setSharedWithMe(c.sharedWithMe ?? []);
      if (c.calendars?.[0]?.id && !shareCalId) setShareCalId(c.calendars[0].id);
    }
    if (linkRes.ok) {
      const l = await linkRes.json();
      setLinks(l.links ?? []);
    }
  }, [shareCalId]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  async function handleNaturalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nlpText.trim()) return;
    setNlpBusy(true);
    try {
      const parsed = chrono.parse(nlpText.trim(), new Date(), {
        forwardDate: true,
      });
      const hit = parsed[0];
      const startDt = hit ? hit.start.date() : new Date(Date.now() + 3_600_000);
      const endDt = hit?.end ? hit.end.date() : new Date(startDt.getTime() + 3_600_000);
      const strippedTitle = hit
        ? nlpText.replace(hit.text, "").replace(/\s+/g, " ").trim() || nlpText.trim()
        : nlpText.trim();
      await onQuickCreateNatural({
        title: strippedTitle,
        startIso: startDt.toISOString(),
        endIso: endDt.toISOString(),
      });
      setNlpText("");
      setNotice(`Scheduled "${strippedTitle}" (${startDt.toLocaleString()}).`);
    } finally {
      setNlpBusy(false);
    }
  }

  async function createCalendar() {
    if (!newCalName.trim()) return;
    await fetch("/api/calendars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newCalName.trim(),
        calendar_kind: newCalKind,
        color: newCalColor,
      }),
    });
    setNewCalName("");
    await Promise.all([onRefreshCalendars(), loadMeta()]);
  }

  async function toggleCalendarVisibility(cal: UserCalendarItem) {
    await fetch("/api/calendars", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cal.id, is_visible: !cal.is_visible }),
    });
    await onRefreshCalendars();
  }

  async function toggleFavorite(cal: UserCalendarItem) {
    await fetch("/api/calendars", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cal.id, is_favorite: !cal.is_favorite }),
    });
    await onRefreshCalendars();
  }

  async function shareCalendar() {
    if (!shareCalId || !shareEmail.trim()) return;
    const res = await fetch("/api/calendars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "share",
        calendar_id: shareCalId,
        shared_with_email: shareEmail.trim(),
        permission: sharePerm,
      }),
    });
    if (res.ok) {
      setShareEmail("");
      setNotice("Calendar shared cleanly.");
      await loadMeta();
    }
  }

  async function runFindTime() {
    const emails = participantInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const start = new Date();
    const end = new Date(Date.now() + 7 * 86_400_000);
    const res = await fetch("/api/scheduling/find-time", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rangeStart: start.toISOString(),
        rangeEnd: end.toISOString(),
        durationMinutes: durationMin,
        participantEmails: emails,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setSuggestedSlots(json.slots ?? []);
    }
  }

  async function importIcsFile(file: File) {
    const text = await file.text();
    const res = await fetch("/api/calendar/import-ics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ icsContent: text }),
    });
    const json = (await res.json().catch(() => null)) as {
      importedCount?: number;
      error?: string;
    } | null;
    if (res.ok) {
      setNotice(`Imported ${json?.importedCount ?? 0} event(s) from ICS.`);
      await onRefreshCalendars();
    } else {
      setNotice(json?.error ?? "Failed to import ICS file.");
    }
  }

  return (
    <div className="space-y-3">
      {/* Quick Natural-Language Creator + Tools Strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <form onSubmit={handleNaturalSubmit} className="flex flex-1 min-w-[260px] gap-2">
          <div className="relative flex-1">
            <Sparkles className="h-3.5 w-3.5 text-primary absolute left-2.5 top-2.5" />
            <Input
              value={nlpText}
              onChange={(e) => setNlpText(e.target.value)}
              placeholder='Quick schedule: e.g., "Design sync tomorrow 3pm"'
              className="h-8 pl-8 text-xs"
            />
          </div>
          <Button type="submit" size="sm" disabled={nlpBusy} className="h-8 text-xs">
            Quick Add
          </Button>
        </form>

        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowCalManager((s) => !s)}
          className="h-8 text-xs"
        >
          <CalendarPlus className="mr-1 h-3.5 w-3.5" />
          My Calendars ({calendars.length})
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowAssistant((s) => !s)}
          className="h-8 text-xs"
        >
          <Users className="mr-1 h-3.5 w-3.5" />
          Scheduling Assistant
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowBookingModal((s) => !s)}
          className="h-8 text-xs"
        >
          <Link2 className="mr-1 h-3.5 w-3.5" />
          Booking Links
        </Button>

        <label className="cursor-pointer inline-flex items-center px-2.5 h-8 rounded-md border border-border bg-background text-xs hover:bg-muted">
          <Upload className="mr-1 h-3.5 w-3.5" />
          Import ICS
          <input
            type="file"
            accept=".ics,text/calendar"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importIcsFile(f);
            }}
          />
        </label>
      </div>

      {/* Multi-Calendar Toggle Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {calendars.map((c) => (
          <div
            key={c.id}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs"
          >
            <input
              type="checkbox"
              checked={c.is_visible}
              onChange={() => void toggleCalendarVisibility(c)}
              aria-label={`Show ${c.name}`}
            />
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: c.color }}
            />
            <span className={c.is_visible ? "font-medium" : "text-muted-foreground line-through"}>
              {c.name}
            </span>
            <button
              type="button"
              onClick={() => void toggleFavorite(c)}
              className="text-muted-foreground hover:text-amber-500"
              title="Favorite calendar"
            >
              <Star className={`h-3 w-3 ${c.is_favorite ? "fill-amber-400 text-amber-400" : ""}`} />
            </button>
          </div>
        ))}
        {sharedWithMe.map((sh) =>
          sh.calendar ? (
            <Badge key={sh.id} variant="outline" className="text-[11px]">
              Shared: {sh.calendar.name} ({sh.permission})
            </Badge>
          ) : null
        )}
      </div>

      {notice ? (
        <div className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs text-primary">
          {notice}
        </div>
      ) : null}

      {/* My Calendars + Sharing Panel */}
      {showCalManager ? (
        <div className="rounded-xl border border-border bg-card p-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold">Create Calendar</h3>
            <div className="grid grid-cols-3 gap-2">
              <Input
                placeholder="Calendar name (Work)"
                value={newCalName}
                onChange={(e) => setNewCalName(e.target.value)}
                className="text-xs"
              />
              <select
                value={newCalKind}
                onChange={(e) => setNewCalKind(e.target.value)}
                className="h-9 rounded border border-input bg-background px-2 text-xs"
              >
                <option value="work">Work</option>
                <option value="college">College</option>
                <option value="business">Business</option>
                <option value="family">Family</option>
                <option value="birthdays">Birthdays</option>
                <option value="projects">Projects</option>
                <option value="travel">Travel</option>
                <option value="custom">Custom</option>
              </select>
              <div className="flex gap-1.5">
                <Input
                  type="color"
                  value={newCalColor}
                  onChange={(e) => setNewCalColor(e.target.value)}
                  className="h-9 w-12 p-1"
                />
                <Button size="sm" onClick={() => void createCalendar()} className="flex-1 text-xs">
                  Add
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold flex items-center gap-1.5">
              <Share2 className="h-3.5 w-3.5 text-primary" />
              Share a Calendar
            </h3>
            <div className="grid grid-cols-4 gap-2">
              <select
                value={shareCalId}
                onChange={(e) => setShareCalId(e.target.value)}
                className="h-9 rounded border border-input bg-background px-2 text-xs"
              >
                {calendars.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <Input
                placeholder="Recipient email"
                value={shareEmail}
                onChange={(e) => setShareEmail(e.target.value)}
                className="text-xs"
              />
              <select
                value={sharePerm}
                onChange={(e) => setSharePerm(e.target.value as typeof sharePerm)}
                className="h-9 rounded border border-input bg-background px-2 text-xs"
              >
                <option value="free_busy">Free/Busy Only</option>
                <option value="read">View Details</option>
                <option value="edit">Edit Events</option>
                <option value="manage">Manage Sharing</option>
              </select>
              <Button size="sm" onClick={() => void shareCalendar()} className="text-xs">
                Share
              </Button>
            </div>
            {sharesSent.map((s) => (
              <div key={s.id} className="flex justify-between text-[11px] text-muted-foreground">
                <span>{s.shared_with_email} ({s.permission})</span>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/calendars?shareId=${s.id}`, { method: "DELETE" });
                    await loadMeta();
                  }}
                  className="text-destructive hover:underline"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Scheduling Assistant */}
      {showAssistant ? (
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 space-y-3">
          <h3 className="text-xs font-semibold flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-primary" />
            Scheduling Assistant (Multi-Attendee Free/Busy Availability)
          </h3>
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Participant emails (comma separated)"
              value={participantInput}
              onChange={(e) => setParticipantInput(e.target.value)}
              className="flex-1 min-w-[220px] h-8 text-xs"
            />
            <select
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
              className="h-8 rounded border border-input bg-background px-2 text-xs"
            >
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
              <option value={60}>60 min</option>
              <option value={90}>90 min</option>
            </select>
            <Button size="sm" onClick={() => void runFindTime()} className="h-8 text-xs">
              Find Common Free Slots
            </Button>
          </div>
          {suggestedSlots.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {suggestedSlots.slice(0, 8).map((slot) => (
                <Button
                  key={slot.startUtc}
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void onQuickCreateNatural({
                      title: "Scheduled Meeting",
                      startIso: slot.startUtc,
                      endIso: slot.endUtc,
                    })
                  }
                  className="h-7 text-xs"
                >
                  {new Date(slot.startUtc).toLocaleString(undefined, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Booking Links Manager */}
      {showBookingModal ? (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h3 className="text-xs font-semibold">Public Meeting Scheduling Links (/book/slug)</h3>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input
              placeholder="Meeting Title"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              className="h-8 text-xs"
            />
            <Input
              placeholder="Custom slug (e.g., coffee-chat)"
              value={linkSlug}
              onChange={(e) =>
                setLinkSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))
              }
              className="h-8 text-xs"
            />
            <Button
              size="sm"
              onClick={async () => {
                if (!linkSlug.trim()) return;
                await fetch("/api/scheduling/links", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    title: linkTitle,
                    slug: linkSlug.trim(),
                    duration_minutes: 30,
                  }),
                });
                setLinkSlug("");
                await loadMeta();
              }}
              className="h-8 text-xs"
            >
              <Plus className="mr-1 h-3.5 w-3.5" /> Create Booking Link
            </Button>
          </div>
          <div className="space-y-1.5">
            {links.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded border border-border px-3 py-1.5 text-xs">
                <span>
                  <strong>{l.title}</strong> → <code className="text-primary">/book/{l.slug}</code> ({l.duration_minutes}m)
                </span>
                <div className="flex gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => {
                      void navigator.clipboard.writeText(`${window.location.origin}/book/${l.slug}`);
                      setNotice(`Copied booking link /book/${l.slug}`);
                    }}
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 text-destructive"
                    onClick={async () => {
                      await fetch(`/api/scheduling/links?id=${l.id}`, { method: "DELETE" });
                      await loadMeta();
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
