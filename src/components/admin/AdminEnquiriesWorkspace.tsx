"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Mail, Search, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface EnquiryItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  spam_score: number;
  source_page: string | null;
  internal_notes: Array<{ id: string; adminLoginId: string; note: string; createdAt: string }>;
  replies: Array<{ id: string; body: string; sent_via_email: boolean; created_at: string }>;
  created_at: string;
}

const TABS = [
  "all",
  "new",
  "read",
  "in_progress",
  "replied",
  "resolved",
  "spam",
  "deleted",
] as const;

export function AdminEnquiriesWorkspace() {
  const [tab, setTab] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [active, setActive] = useState<EnquiryItem | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    p.set("status", tab);
    if (search.trim()) p.set("q", search.trim());
    const res = await fetch(`/api/admin/enquiries?${p.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as { enquiries: EnquiryItem[] };
      setEnquiries(json.enquiries ?? []);
      if (active) {
        const refreshed = json.enquiries.find((e) => e.id === active.id) ?? null;
        setActive(refreshed);
      }
    }
  }, [active, search, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateStatus(id: string, status: string) {
    setBusy(true);
    try {
      await fetch("/api/admin/enquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function addNote() {
    if (!active || !noteBody.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/admin/enquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: active.id, add_note: noteBody }),
      });
      setNoteBody("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    if (!active || !replyBody.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/admin/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiry_id: active.id,
          body: replyBody,
          send_email: true,
        }),
      });
      setReplyBody("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Enquiries Inbox</h1>
          <p className="text-xs text-zinc-400">
            Manage contact submissions, spam filtering, internal staff notes, and email replies
          </p>
        </div>
        <a href={`/api/admin/enquiries?format=csv&status=${tab}`}>
          <Button variant="outline" size="sm" className="border-zinc-700 bg-zinc-900 text-zinc-200">
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
        </a>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Button
            key={t}
            size="sm"
            variant={tab === t ? "default" : "outline"}
            onClick={() => setTab(t)}
            className={
              tab === t
                ? "bg-indigo-600 text-white capitalize h-7 text-xs"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 capitalize h-7 text-xs"
            }
          >
            {t.replace("_", " ")}
          </Button>
        ))}
      </div>

      <div className="relative max-w-sm">
        <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or message..."
          className="pl-9 bg-zinc-900 border-zinc-700 text-white"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 divide-y divide-zinc-800 max-h-[650px] overflow-y-auto">
          {enquiries.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(item)}
              className={`w-full text-left p-3.5 hover:bg-zinc-950/70 transition ${
                active?.id === item.id ? "bg-indigo-950/30 border-l-2 border-indigo-500" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white truncate">
                  {item.subject}
                </span>
                <Badge className="text-[10px] bg-zinc-800 text-zinc-300">
                  {item.status}
                </Badge>
              </div>
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                {item.name} · {item.email}
              </p>
              <p className="text-[11px] text-zinc-500 line-clamp-2 mt-1">
                {item.message}
              </p>
            </button>
          ))}
          {enquiries.length === 0 ? (
            <p className="p-8 text-center text-xs text-zinc-500">
              No enquiries match this filter.
            </p>
          ) : null}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5">
          {active ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {active.subject}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    From <span className="text-zinc-200">{active.name}</span> ({active.email}) · Spam score: {active.spam_score}
                  </p>
                </div>
                <select
                  disabled={busy}
                  value={active.status}
                  onChange={(e) => void updateStatus(active.id, e.target.value)}
                  className="h-8 rounded-md border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-white"
                >
                  {TABS.filter((x) => x !== "all").map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-4 text-sm text-zinc-200 whitespace-pre-wrap">
                {active.message}
              </div>

              {/* Reply History */}
              {active.replies.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-zinc-400">Reply History</p>
                  {active.replies.map((r) => (
                    <div key={r.id} className="rounded-lg border border-indigo-500/20 bg-indigo-950/20 p-3 text-xs text-zinc-200">
                      <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-1">
                        <span>{r.sent_via_email ? "Sent via Email" : "Logged Reply"}</span>
                        <span>{new Date(r.created_at).toLocaleString()}</span>
                      </div>
                      {r.body}
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Reply Composer */}
              <div className="space-y-2 border-t border-zinc-800 pt-4">
                <p className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-indigo-400" />
                  Send Reply
                </p>
                <Textarea
                  rows={3}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write your official response..."
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
                <Button
                  size="sm"
                  disabled={busy || !replyBody.trim()}
                  onClick={() => void sendReply()}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  Send Reply & Mark Replied
                </Button>
              </div>

              {/* Internal Notes */}
              <div className="space-y-2 border-t border-zinc-800 pt-4">
                <p className="text-xs font-semibold text-zinc-400">Internal Staff Notes</p>
                {(active.internal_notes ?? []).map((n) => (
                  <div key={n.id} className="rounded bg-zinc-950 px-3 py-2 text-xs text-zinc-300">
                    <span className="font-medium text-indigo-400">{n.adminLoginId}: </span>
                    {n.note}
                  </div>
                ))}
                <div className="flex gap-2">
                  <Input
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Add internal note..."
                    className="bg-zinc-950 border-zinc-700 text-white"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !noteBody.trim()}
                    onClick={() => void addNote()}
                    className="border-zinc-700 text-zinc-200"
                  >
                    Add Note
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-zinc-500">
              Select an enquiry to view details, add notes, or reply.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
