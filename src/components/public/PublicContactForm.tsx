"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function PublicContactForm({
  sourcePage = "/contact",
  defaultSubject = "",
  defaultMessage = "",
}: {
  sourcePage?: string;
  defaultSubject?: string;
  defaultMessage?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState(defaultMessage);
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
          source_page: sourcePage,
          honeypot,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        message?: string;
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Unable to submit enquiry.");
        return;
      }
      setDone(json?.message ?? "Thank you! We received your enquiry.");
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch {
      setError("Network error while sending enquiry.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center space-y-2">
        <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
        <p className="text-sm font-medium text-foreground">{done}</p>
        <Button size="sm" variant="outline" onClick={() => setDone(null)}>
          Send Another Message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {/* Hidden spam honeypot */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="enq-name">Your Name</Label>
          <Input id="enq-name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="enq-email">Email Address</Label>
          <Input id="enq-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="enq-subject">Subject</Label>
        <Input id="enq-subject" required value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="enq-message">Message</Label>
        <Textarea id="enq-message" rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>

      <Button type="submit" disabled={busy}>
        <Send className="mr-2 h-4 w-4" />
        {busy ? "Sending..." : "Submit Enquiry"}
      </Button>
    </form>
  );
}
