"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Announcement {
  id: string;
  title: string;
  body: string;
  announcement_type: string;
  audience_filter: { country_code?: string; state_code?: string; district_name?: string };
  channels: string[];
  status: string;
  delivered_count: number;
  created_at: string;
}

export function AdminNotificationsWorkspace() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState<
    "global" | "country" | "state" | "district" | "festival" | "holiday" | "maintenance" | "emergency"
  >("global");
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/notifications");
    if (res.ok) {
      const json = (await res.json()) as { announcements: Announcement[] };
      setItems(json.announcements ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function dispatchAnnouncement() {
    if (!title.trim() || !body.trim()) return;
    const res = await fetch("/api/admin/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        body: body.trim(),
        announcement_type: type,
        audience_filter: {
          country_code: country.trim() || undefined,
          state_code: state.trim() || undefined,
          district_name: district.trim() || undefined,
        },
        channels: ["in_app"],
        send_immediately: true,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { announcement: Announcement };
      setTitle("");
      setBody("");
      setNotice(`Dispatched to ${json.announcement.delivered_count} consented user(s).`);
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Megaphone className="h-6 w-6 text-indigo-400" />
          Notifications & Regional Announcements
        </h1>
        <p className="text-xs text-zinc-400">
          Broadcast global, country, state, district, festival, holiday, or emergency notices respecting user communication consent
        </p>
      </div>

      {notice ? (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Compose Announcement</h2>
          <div className="space-y-1">
            <Label className="text-xs text-zinc-400">Announcement Scope / Category</Label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
              className="h-9 w-full rounded border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
            >
              <option value="global">Global Announcement</option>
              <option value="country">Country-Specific</option>
              <option value="state">State-Specific</option>
              <option value="district">District-Specific</option>
              <option value="festival">Festival Notification</option>
              <option value="holiday">Public Holiday Notification</option>
              <option value="maintenance">System Maintenance Notice</option>
              <option value="emergency">Emergency Update</option>
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input placeholder="Country (IN)" value={country} onChange={(e) => setCountry(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
            <Input placeholder="State (TN)" value={state} onChange={(e) => setState(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
            <Input placeholder="District (Madurai)" value={district} onChange={(e) => setDistrict(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
          </div>
          <Input placeholder="Announcement Title" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
          <Textarea rows={4} placeholder="Notification message..." value={body} onChange={(e) => setBody(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
          <Button onClick={() => void dispatchAnnouncement()} className="bg-indigo-600 text-white">
            <Send className="mr-1.5 h-3.5 w-3.5" />
            Send Announcement
          </Button>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Announcement Log</h2>
          <div className="space-y-2 max-h-[460px] overflow-y-auto">
            {items.map((a) => (
              <div key={a.id} className="rounded bg-zinc-950 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{a.title}</span>
                  <Badge className="text-[10px] bg-indigo-500/20 text-indigo-300">
                    {a.announcement_type} · {a.delivered_count} delivered
                  </Badge>
                </div>
                <p className="text-zinc-400">{a.body}</p>
              </div>
            ))}
            {items.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">No announcements dispatched yet.</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
