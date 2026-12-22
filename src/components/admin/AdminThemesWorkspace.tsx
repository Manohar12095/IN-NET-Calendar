"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  Check,
  Copy,
  Download,
  Palette,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ThemeDef {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  is_builtin: boolean;
  is_active: boolean;
  is_default: boolean;
  mode: "light" | "dark" | "system";
  tokens: Record<string, unknown>;
}

interface ThemeSchedule {
  id: string;
  name: string;
  festival_key: string | null;
  theme_id: string;
  start_date: string;
  end_date: string;
  country_code: string | null;
  admin1_code: string | null;
  city: string | null;
  priority: number;
  auto_activate: boolean;
  auto_restore: boolean;
  enabled: boolean;
}

export function AdminThemesWorkspace() {
  const [themes, setThemes] = useState<ThemeDef[]>([]);
  const [schedules, setSchedules] = useState<ThemeSchedule[]>([]);
  const [editing, setEditing] = useState<ThemeDef | null>(null);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [schedForm, setSchedForm] = useState({
    name: "",
    festival_key: "",
    theme_id: "",
    start_date: "",
    end_date: "",
    country_code: "IN",
    admin1_code: "TN",
    city: "",
    priority: 20,
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/themes");
    if (res.ok) {
      const json = (await res.json()) as {
        themes: ThemeDef[];
        schedules: ThemeSchedule[];
      };
      setThemes(json.themes ?? []);
      setSchedules(json.schedules ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function activateTheme(id: string) {
    await fetch("/api/admin/themes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "activate", id }),
    });
    await load();
  }

  async function duplicateTheme(id: string) {
    await fetch("/api/admin/themes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "duplicate", id }),
    });
    await load();
  }

  async function deleteTheme(id: string) {
    await fetch(`/api/admin/themes?id=${id}`, { method: "DELETE" });
    await load();
  }

  async function saveEditingTheme() {
    if (!editing) return;
    const isCreate = !editing.id;
    await fetch("/api/admin/themes", {
      method: isCreate ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        isCreate
          ? {
              slug: editing.slug,
              name: editing.name,
              description: editing.description,
              mode: editing.mode,
              tokens: editing.tokens,
            }
          : {
              id: editing.id,
              name: editing.name,
              description: editing.description,
              mode: editing.mode,
              tokens: editing.tokens,
            }
      ),
    });
    setEditing(null);
    await load();
  }

  function exportTheme(t: ThemeDef) {
    const blob = new Blob([JSON.stringify(t, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `innet-theme-${t.slug}.json`;
    a.click();
  }

  async function importThemeFile(file: File) {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<ThemeDef>;
    await fetch("/api/admin/themes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: `${parsed.slug || "imported"}-${Date.now().toString().slice(-4)}`,
        name: parsed.name || "Imported Theme",
        description: parsed.description ?? null,
        mode: parsed.mode ?? "system",
        tokens: parsed.tokens ?? {},
      }),
    });
    await load();
  }

  async function createSchedule() {
    if (!schedForm.name || !schedForm.theme_id || !schedForm.start_date || !schedForm.end_date) return;
    await fetch("/api/admin/themes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "schedule",
        ...schedForm,
        festival_key: schedForm.festival_key || null,
        country_code: schedForm.country_code || null,
        admin1_code: schedForm.admin1_code || null,
        city: schedForm.city || null,
      }),
    });
    setShowScheduleForm(false);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Themes & Festival Appearance Engine ({themes.length} Themes)
          </h1>
          <p className="text-xs text-zinc-400">
            23 built-in palettes, custom theme builder, token studio, and date/location festival theme automation
          </p>
        </div>
        <div className="flex gap-2">
          <label className="cursor-pointer inline-flex items-center px-3 h-8 rounded-md border border-zinc-700 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800">
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            Import Theme JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importThemeFile(f);
              }}
            />
          </label>
          <Button
            size="sm"
            onClick={() =>
              setEditing({
                id: "",
                slug: `custom-theme-${Date.now().toString().slice(-4)}`,
                name: "New Custom Theme",
                description: "",
                is_builtin: false,
                is_active: false,
                is_default: false,
                mode: "system",
                tokens: {
                  primary: "#6366f1",
                  secondary: "#f4f4f5",
                  background: "#fafafa",
                  surface: "#ffffff",
                  text: "#09090b",
                  border: "#e4e4e7",
                  accent: "#eef2ff",
                  radius: "0.625rem",
                  glass: true,
                },
              })
            }
            className="bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Create Custom Theme
          </Button>
        </div>
      </div>

      {/* Themes Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {themes.map((t) => {
          const primary = String(t.tokens.primary ?? "#6366f1");
          const bg = String(t.tokens.background ?? "#18181b");
          const accent = String(t.tokens.accent ?? "#312e81");
          return (
            <div
              key={t.id}
              className={`rounded-xl border p-4 space-y-3 bg-zinc-900/80 ${
                t.is_active ? "border-indigo-500" : "border-zinc-800"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{t.name}</h3>
                  <p className="text-[11px] text-zinc-500">
                    {t.is_builtin ? "Built-in" : "Custom"} · {t.mode}
                  </p>
                </div>
                {t.is_active ? (
                  <Badge className="bg-emerald-500/20 text-emerald-300 text-[10px]">
                    Active
                  </Badge>
                ) : null}
              </div>

              {/* Color Swatches */}
              <div className="flex items-center gap-1.5">
                <span className="h-5 w-8 rounded border border-zinc-700" style={{ backgroundColor: primary }} />
                <span className="h-5 w-8 rounded border border-zinc-700" style={{ backgroundColor: bg }} />
                <span className="h-5 w-8 rounded border border-zinc-700" style={{ backgroundColor: accent }} />
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {!t.is_active ? (
                  <Button
                    size="sm"
                    onClick={() => void activateTheme(t.id)}
                    className="h-7 text-[11px] bg-indigo-600 text-white"
                  >
                    <Check className="mr-1 h-3 w-3" />
                    Activate
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(t)}
                  className="h-7 text-[11px] border-zinc-700 text-zinc-200"
                >
                  <Palette className="mr-1 h-3 w-3" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void duplicateTheme(t.id)}
                  className="h-7 text-[11px] border-zinc-700 text-zinc-200"
                >
                  <Copy className="h-3 w-3" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => exportTheme(t)}
                  className="h-7 text-[11px] border-zinc-700 text-zinc-200"
                >
                  <Download className="h-3 w-3" />
                </Button>
                {!t.is_builtin && !t.is_active ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void deleteTheme(t.id)}
                    className="h-7 text-[11px] border-red-500/40 text-red-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Festival Theme Automation */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-amber-400" />
              Festival Theme Automation Calendar
            </h2>
            <p className="text-xs text-zinc-400">
              Automatically apply regional or global festival themes by date window and priority; automatically restores default afterwards.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setSchedForm((f) => ({ ...f, theme_id: themes[0]?.id ?? "" }));
              setShowScheduleForm(true);
            }}
            className="bg-amber-600 hover:bg-amber-500 text-white"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Schedule Festival Theme
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 text-zinc-400">
              <tr>
                <th className="p-2.5">Rule Name</th>
                <th className="p-2.5">Dates</th>
                <th className="p-2.5">Region Target</th>
                <th className="p-2.5">Priority</th>
                <th className="p-2.5">Theme</th>
                <th className="p-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {schedules.map((s) => (
                <tr key={s.id}>
                  <td className="p-2.5 font-medium text-white">{s.name}</td>
                  <td className="p-2.5 text-zinc-300">
                    {s.start_date} → {s.end_date}
                  </td>
                  <td className="p-2.5 text-zinc-400">
                    {[s.country_code, s.admin1_code, s.city].filter(Boolean).join(" / ") || "Global"}
                  </td>
                  <td className="p-2.5 text-zinc-300">{s.priority}</td>
                  <td className="p-2.5 text-zinc-300">
                    {themes.find((t) => t.id === s.theme_id)?.name ?? s.theme_id}
                  </td>
                  <td className="p-2.5 text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await fetch(`/api/admin/themes?kind=schedule&id=${s.id}`, {
                          method: "DELETE",
                        });
                        await load();
                      }}
                      className="h-7 w-7 text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
              {schedules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-zinc-500">
                    No automated festival schedules configured yet (e.g., Pongal, Diwali, Christmas, New Year).
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Theme Tokens Modal */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">
              {editing.id ? `Edit Theme: ${editing.name}` : "Create Custom Theme"}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Name</Label>
                <Input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Mode</Label>
                <select
                  value={editing.mode}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      mode: e.target.value as "light" | "dark" | "system",
                    })
                  }
                  className="h-9 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                >
                  <option value="system">System</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>
              {["primary", "secondary", "background", "surface", "text", "border", "accent"].map(
                (tok) => (
                  <div key={tok} className="space-y-1">
                    <Label className="text-xs capitalize text-zinc-300">{tok} Color</Label>
                    <Input
                      value={String(editing.tokens[tok] ?? "")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          tokens: { ...editing.tokens, [tok]: e.target.value },
                        })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                )
              )}
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Border Radius</Label>
                <Input
                  value={String(editing.tokens.radius ?? "0.625rem")}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      tokens: { ...editing.tokens, radius: e.target.value },
                    })
                  }
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)} className="border-zinc-700 text-zinc-300">
                Cancel
              </Button>
              <Button onClick={() => void saveEditingTheme()} className="bg-indigo-600 text-white">
                Save Theme
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Schedule Modal */}
      {showScheduleForm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">
              Schedule Festival Theme
            </h3>
            <div className="space-y-3">
              <Input
                placeholder="Rule name (e.g. Pongal Harvest TN)"
                value={schedForm.name}
                onChange={(e) => setSchedForm({ ...schedForm, name: e.target.value })}
                className="bg-zinc-950 border-zinc-700 text-white"
              />
              <select
                value={schedForm.theme_id}
                onChange={(e) => setSchedForm({ ...schedForm, theme_id: e.target.value })}
                className="h-9 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              >
                {themes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="date"
                  value={schedForm.start_date}
                  onChange={(e) => setSchedForm({ ...schedForm, start_date: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
                <Input
                  type="date"
                  value={schedForm.end_date}
                  onChange={(e) => setSchedForm({ ...schedForm, end_date: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input
                  placeholder="Country (IN)"
                  value={schedForm.country_code}
                  onChange={(e) => setSchedForm({ ...schedForm, country_code: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
                <Input
                  placeholder="State (TN)"
                  value={schedForm.admin1_code}
                  onChange={(e) => setSchedForm({ ...schedForm, admin1_code: e.target.value })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
                <Input
                  type="number"
                  placeholder="Priority"
                  value={schedForm.priority}
                  onChange={(e) =>
                    setSchedForm({ ...schedForm, priority: Number(e.target.value) })
                  }
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowScheduleForm(false)} className="border-zinc-700 text-zinc-300">
                Cancel
              </Button>
              <Button onClick={() => void createSchedule()} className="bg-amber-600 text-white">
                Save Schedule
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
