"use client";

import { use, useEffect, useState, type FormEvent } from "react";
import { Calendar, CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function PublicBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [link, setLink] = useState<{
    slug: string;
    title: string;
    description: string | null;
    duration_minutes: number;
    hostName: string;
    timezone: string;
  } | null>(null);
  const [slots, setSlots] = useState<Array<{ startUtc: string; endUtc: string }>>([]);
  const [selectedStart, setSelectedStart] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/public/book?slug=${encodeURIComponent(slug)}`);
      if (!res.ok) {
        setError("This scheduling link does not exist or is inactive.");
        return;
      }
      const json = await res.json();
      setLink(json.link);
      setSlots(json.slots ?? []);
    })();
  }, [slug]);

  async function submitBooking(e: FormEvent) {
    e.preventDefault();
    if (!selectedStart || !guestName.trim() || !guestEmail.trim()) return;
    const res = await fetch("/api/public/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        guest_name: guestName.trim(),
        guest_email: guestEmail.trim(),
        start_at: selectedStart,
        notes: notes.trim() || undefined,
      }),
    });
    if (res.ok) {
      setDone(true);
    } else {
      setError("Could not confirm booking. Please pick another slot.");
    }
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background text-foreground">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background text-foreground">
        <div className="max-w-md w-full rounded-2xl border border-emerald-500/40 bg-card p-8 text-center space-y-3">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
          <h1 className="text-xl font-bold">Meeting Confirmed!</h1>
          <p className="text-sm text-muted-foreground">
            {link?.title} with {link?.hostName} scheduled for{" "}
            {new Date(selectedStart).toLocaleString()}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-4">
      <div className="max-w-xl w-full rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6">
        {link ? (
          <>
            <div className="space-y-1">
              <p className="text-xs text-primary font-semibold uppercase tracking-wider">
                IN NET Calendar Scheduling
              </p>
              <h1 className="text-2xl font-bold">{link.title}</h1>
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5" /> Host: {link.hostName}
                <Clock className="h-3.5 w-3.5 ml-2" /> {link.duration_minutes} minutes ({link.timezone})
              </p>
              {link.description ? <p className="text-sm text-muted-foreground pt-2">{link.description}</p> : null}
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Choose an available time slot</Label>
              <div className="grid gap-2 sm:grid-cols-2 max-h-48 overflow-y-auto">
                {slots.map((s) => (
                  <Button
                    key={s.startUtc}
                    type="button"
                    size="sm"
                    variant={selectedStart === s.startUtc ? "default" : "outline"}
                    onClick={() => setSelectedStart(s.startUtc)}
                    className="justify-start text-xs"
                  >
                    {new Date(s.startUtc).toLocaleString(undefined, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Button>
                ))}
              </div>
            </div>

            <form onSubmit={submitBooking} className="space-y-3 border-t border-border pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Your Name</Label>
                  <Input required value={guestName} onChange={(e) => setGuestName(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Email Address</Label>
                  <Input type="email" required value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} />
                </div>
              </div>
              <Input placeholder="Optional agenda or notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <Button type="submit" disabled={!selectedStart} className="w-full">
                Confirm Booking
              </Button>
            </form>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Loading scheduling availability...</p>
        )}
      </div>
    </div>
  );
}
