"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  Globe,
  Languages,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface RegistryType {
  type_key: string;
  label: string;
  description: string | null;
  sort_order: number;
}

interface CmsEntry {
  id: string;
  content_type: string;
  title: string;
  slug: string;
  status: "draft" | "review" | "published" | "scheduled" | "archived";
  sort_order: number;
  is_hidden: boolean;
  data: Record<string, unknown>;
  seo: Record<string, unknown>;
  tamil_data: Record<string, unknown>;
  translation_status: "none" | "draft" | "reviewed" | "published";
  scheduled_at: string | null;
  updated_at: string;
  deleted_at: string | null;
}

export function AdminCmsWorkspace() {
  const [registry, setRegistry] = useState<RegistryType[]>([]);
  const [entries, setEntries] = useState<CmsEntry[]>([]);
  const [selectedType, setSelectedType] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editing, setEditing] = useState<CmsEntry | null>(null);
  const [editorTab, setEditorTab] = useState<"general" | "seo" | "tamil">("general");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newTypeKey, setNewTypeKey] = useState("");
  const [newTypeLabel, setNewTypeLabel] = useState("");
  const [showNewTypeModal, setShowNewTypeModal] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (selectedType) params.set("type", selectedType);
    if (statusFilter) params.set("status", statusFilter);
    if (search.trim()) params.set("q", search.trim());
    const res = await fetch(`/api/admin/cms?${params.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as {
        registry: RegistryType[];
        entries: CmsEntry[];
      };
      setRegistry(json.registry ?? []);
      setEntries(json.entries ?? []);
    }
  }, [search, selectedType, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  function openNewEntry() {
    const ct = selectedType || registry[0]?.type_key || "blog_posts";
    setEditing({
      id: "",
      content_type: ct,
      title: "",
      slug: `entry-${Date.now().toString().slice(-6)}`,
      status: "draft",
      sort_order: entries.length + 1,
      is_hidden: false,
      data: { body: "", summary: "", imageUrl: "", imageAlt: "" },
      seo: {
        seoTitle: "",
        metaDescription: "",
        focusKeyword: "",
        secondaryKeywords: "",
        canonicalUrl: "",
        ogTitle: "",
        ogDescription: "",
        ogImage: "",
        noIndex: false,
        structuredData: "",
      },
      tamil_data: {
        title: "",
        description: "",
        body: "",
        seoTitle: "",
        metaDescription: "",
        slug: "",
        faqs: "",
        mediaUrl: "",
      },
      translation_status: "none",
      scheduled_at: null,
      updated_at: new Date().toISOString(),
      deleted_at: null,
    });
    setEditorTab("general");
  }

  async function saveEntry() {
    if (!editing || !editing.title.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const isCreate = !editing.id;
      const res = await fetch("/api/admin/cms", {
        method: isCreate ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isCreate
            ? {
                content_type: editing.content_type,
                title: editing.title,
                slug: editing.slug,
                status: editing.status,
                sort_order: editing.sort_order,
                is_hidden: editing.is_hidden,
                data: editing.data,
                seo: editing.seo,
                tamil_data: editing.tamil_data,
                translation_status: editing.translation_status,
                scheduled_at: editing.scheduled_at,
              }
            : {
                id: editing.id,
                title: editing.title,
                slug: editing.slug,
                status: editing.status,
                sort_order: editing.sort_order,
                is_hidden: editing.is_hidden,
                data: editing.data,
                seo: editing.seo,
                tamil_data: editing.tamil_data,
                translation_status: editing.translation_status,
                scheduled_at: editing.scheduled_at,
              }
        ),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setNotice(json?.error ?? "Failed to save CMS entry");
        return;
      }
      setEditing(null);
      setNotice("Saved CMS entry successfully.");
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function uploadMedia(file: File, target: "data" | "seo" | "tamil") {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("bucket", "public-media");
    const res = await fetch("/api/storage/upload", { method: "POST", body: fd });
    const json = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (!res.ok || !json?.url || !editing) {
      setNotice(json?.error ?? "Upload failed");
      return;
    }
    if (target === "data") {
      setEditing({ ...editing, data: { ...editing.data, imageUrl: json.url } });
    } else if (target === "seo") {
      setEditing({ ...editing, seo: { ...editing.seo, ogImage: json.url } });
    } else {
      setEditing({ ...editing, tamil_data: { ...editing.tamil_data, mediaUrl: json.url } });
    }
  }

  async function handleAction(
    action: "duplicate" | "toggle_hide" | "delete" | "publish_toggle",
    entry: CmsEntry
  ) {
    if (action === "delete") {
      await fetch(`/api/admin/cms?id=${entry.id}`, { method: "DELETE" });
    } else if (action === "duplicate") {
      await fetch("/api/admin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "duplicate", id: entry.id }),
      });
    } else if (action === "toggle_hide") {
      await fetch("/api/admin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: entry.id, is_hidden: !entry.is_hidden }),
      });
    } else {
      await fetch("/api/admin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: entry.id,
          status: entry.status === "published" ? "draft" : "published",
        }),
      });
    }
    await load();
  }

  async function handleBulk(status: CmsEntry["status"]) {
    if (selectedIds.length === 0) return;
    await fetch("/api/admin/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "bulk_status", ids: selectedIds, status }),
    });
    setSelectedIds([]);
    await load();
  }

  async function registerType() {
    if (!newTypeKey.trim() || !newTypeLabel.trim()) return;
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "register_type",
        type_key: newTypeKey.trim().toLowerCase(),
        label: newTypeLabel.trim(),
      }),
    });
    if (res.ok) {
      setShowNewTypeModal(false);
      setNewTypeKey("");
      setNewTypeLabel("");
      await load();
    }
  }

  const countsByType = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) {
      map.set(e.content_type, (map.get(e.content_type) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Content Management System (21+ Types)
          </h1>
          <p className="text-xs text-zinc-400">
            Extensible CMS registry with dedicated General, SEO & Tamil Unicode review tabs
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowNewTypeModal(true)}
            className="border-zinc-700 bg-zinc-900 text-zinc-200"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Content Type
          </Button>
          <Button
            size="sm"
            onClick={openNewEntry}
            className="bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <FilePlus2 className="mr-1.5 h-3.5 w-3.5" />
            New Entry
          </Button>
        </div>
      </div>

      {notice ? (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-xs text-indigo-200">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Registry Sidebar */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 space-y-1 max-h-[700px] overflow-y-auto">
          <button
            type="button"
            onClick={() => setSelectedType("")}
            className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium ${
              selectedType === ""
                ? "bg-indigo-600 text-white"
                : "text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <span>All Content Types</span>
            <span>{entries.length}</span>
          </button>
          {registry.map((r) => (
            <button
              key={r.type_key}
              type="button"
              onClick={() => setSelectedType(r.type_key)}
              className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                selectedType === r.type_key
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              <span className="truncate text-left">{r.label}</span>
              <span className="text-[11px] opacity-70">
                {countsByType.get(r.type_key) ?? ""}
              </span>
            </button>
          ))}
        </div>

        {/* Entries Panel */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or slug..."
                className="pl-9 bg-zinc-900 border-zinc-700 text-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
            >
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="review">In Review</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
              <option value="archived">Archived</option>
            </select>
            {selectedIds.length > 0 ? (
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => void handleBulk("published")} className="h-8 text-xs border-emerald-500/40 text-emerald-300">
                  Publish ({selectedIds.length})
                </Button>
                <Button size="sm" variant="outline" onClick={() => void handleBulk("archived")} className="h-8 text-xs border-zinc-700 text-zinc-300">
                  Archive
                </Button>
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="p-3 w-8" />
                  <th className="p-3">Title & Slug</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Tamil</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-zinc-950/60">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(entry.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, entry.id]
                              : prev.filter((id) => id !== entry.id)
                          )
                        }
                      />
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(entry);
                          setEditorTab("general");
                        }}
                        className="font-medium text-white hover:text-indigo-400 text-left"
                      >
                        {entry.title}
                      </button>
                      <p className="text-[11px] text-zinc-500">/{entry.slug}</p>
                    </td>
                    <td className="p-3 text-zinc-300">{entry.content_type}</td>
                    <td className="p-3">
                      <Badge
                        className={
                          entry.status === "published"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-zinc-800 text-zinc-300"
                        }
                      >
                        {entry.status}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <Badge className="bg-violet-500/15 text-violet-300 text-[10px]">
                        {entry.translation_status}
                      </Badge>
                    </td>
                    <td className="p-3 text-right space-x-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        title={entry.is_hidden ? "Show" : "Hide"}
                        onClick={() => void handleAction("toggle_hide", entry)}
                        className="h-7 w-7 text-zinc-400 hover:text-white"
                      >
                        {entry.is_hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Duplicate"
                        onClick={() => void handleAction("duplicate", entry)}
                        className="h-7 w-7 text-zinc-400 hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Delete"
                        onClick={() => void handleAction("delete", entry)}
                        className="h-7 w-7 text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-zinc-500">
                      No content entries found for this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3-Tab Entry Editor Modal (General + SEO + Tamil) */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 space-y-5 my-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editing.id ? `Edit: ${editing.title}` : "Create CMS Entry"}
              </h2>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant={editorTab === "general" ? "default" : "outline"}
                  onClick={() => setEditorTab("general")}
                  className={editorTab === "general" ? "bg-indigo-600 text-white" : "border-zinc-700 text-zinc-300"}
                >
                  Content
                </Button>
                <Button
                  size="sm"
                  variant={editorTab === "seo" ? "default" : "outline"}
                  onClick={() => setEditorTab("seo")}
                  className={editorTab === "seo" ? "bg-indigo-600 text-white" : "border-zinc-700 text-zinc-300"}
                >
                  <Globe className="mr-1 h-3.5 w-3.5" />
                  SEO
                </Button>
                <Button
                  size="sm"
                  variant={editorTab === "tamil" ? "default" : "outline"}
                  onClick={() => setEditorTab("tamil")}
                  className={editorTab === "tamil" ? "bg-indigo-600 text-white" : "border-zinc-700 text-zinc-300"}
                >
                  <Languages className="mr-1 h-3.5 w-3.5" />
                  தமிழ் (Tamil)
                </Button>
              </div>
            </div>

            {editorTab === "general" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Title</Label>
                    <Input
                      value={editing.title}
                      onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Slug</Label>
                    <Input
                      value={editing.slug}
                      onChange={(e) =>
                        setEditing({ ...editing, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, "-") })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Content Type</Label>
                    <select
                      disabled={Boolean(editing.id)}
                      value={editing.content_type}
                      onChange={(e) => setEditing({ ...editing, content_type: e.target.value })}
                      className="h-9 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                    >
                      {registry.map((r) => (
                        <option key={r.type_key} value={r.type_key}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Publication Status</Label>
                    <select
                      value={editing.status}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          status: e.target.value as CmsEntry["status"],
                        })
                      }
                      className="h-9 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                    >
                      <option value="draft">Draft</option>
                      <option value="review">Review</option>
                      <option value="published">Published</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-zinc-300">Summary / Excerpt</Label>
                  <Input
                    value={String(editing.data.summary ?? editing.data.subheading ?? "")}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        data: { ...editing.data, summary: e.target.value },
                      })
                    }
                    className="bg-zinc-950 border-zinc-700 text-white"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-zinc-300">Main Body Content</Label>
                  <Textarea
                    rows={5}
                    value={String(editing.data.body ?? editing.data.answer ?? "")}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        data: { ...editing.data, body: e.target.value },
                      })
                    }
                    className="bg-zinc-950 border-zinc-700 text-white"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Featured Media URL / Upload</Label>
                    <div className="flex gap-2">
                      <Input
                        value={String(editing.data.imageUrl ?? "")}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            data: { ...editing.data, imageUrl: e.target.value },
                          })
                        }
                        className="bg-zinc-950 border-zinc-700 text-white"
                      />
                      <label className="cursor-pointer inline-flex items-center px-3 rounded-md border border-zinc-700 bg-zinc-950 text-xs text-zinc-200 hover:bg-zinc-800">
                        <Upload className="h-3.5 w-3.5" />
                        <input
                          type="file"
                          className="hidden"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadMedia(f, "data");
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Image Alt Text (SEO)</Label>
                    <Input
                      value={String(editing.data.imageAlt ?? "")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          data: { ...editing.data, imageAlt: e.target.value },
                        })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {editorTab === "seo" ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 space-y-1">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Search Result Preview
                  </p>
                  <p className="text-sm text-indigo-400 font-medium truncate">
                    {String(editing.seo.seoTitle || editing.title || "Untitled Entry")}
                  </p>
                  <p className="text-[11px] text-emerald-500 truncate">
                    https://in-net-calendar.vercel.app/{editing.slug}
                  </p>
                  <p className="text-xs text-zinc-400 line-clamp-2">
                    {String(
                      editing.seo.metaDescription ||
                        "Add a compelling meta description between 70 and 160 characters."
                    )}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">SEO Title</Label>
                    <Input
                      value={String(editing.seo.seoTitle ?? "")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          seo: { ...editing.seo, seoTitle: e.target.value },
                        })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Focus Keyword</Label>
                    <Input
                      value={String(editing.seo.focusKeyword ?? "")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          seo: { ...editing.seo, focusKeyword: e.target.value },
                        })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-300">Meta Description</Label>
                  <Textarea
                    rows={2}
                    value={String(editing.seo.metaDescription ?? "")}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        seo: { ...editing.seo, metaDescription: e.target.value },
                      })
                    }
                    className="bg-zinc-950 border-zinc-700 text-white"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Canonical URL</Label>
                    <Input
                      value={String(editing.seo.canonicalUrl ?? "")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          seo: { ...editing.seo, canonicalUrl: e.target.value },
                        })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Open Graph Image URL</Label>
                    <Input
                      value={String(editing.seo.ogImage ?? "")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          seo: { ...editing.seo, ogImage: e.target.value },
                        })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {editorTab === "tamil" ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-violet-500/30 bg-violet-950/20 p-3 text-xs text-violet-200">
                  <span>
                    Tamil Unicode is preserved verbatim. Content requires explicit human review status before publishing.
                  </span>
                  <select
                    value={editing.translation_status}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        translation_status: e.target.value as CmsEntry["translation_status"],
                      })
                    }
                    className="h-8 rounded border border-violet-500/40 bg-zinc-950 px-2 text-xs text-white"
                  >
                    <option value="none">None</option>
                    <option value="draft">Draft</option>
                    <option value="reviewed">Reviewed (Human)</option>
                    <option value="published">Published (Tamil)</option>
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">தமிழ் தலைப்பு (Tamil Title)</Label>
                    <Input
                      value={String(editing.tamil_data.title ?? "")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          tamil_data: { ...editing.tamil_data, title: e.target.value },
                        })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-zinc-300">Tamil URL Slug</Label>
                    <Input
                      value={String(editing.tamil_data.slug ?? "")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          tamil_data: { ...editing.tamil_data, slug: e.target.value },
                        })
                      }
                      className="bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-300">தமிழ் விளக்கம் (Tamil Description)</Label>
                  <Input
                    value={String(editing.tamil_data.description ?? "")}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        tamil_data: { ...editing.tamil_data, description: e.target.value },
                      })
                    }
                    className="bg-zinc-950 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-zinc-300">தமிழ் உள்ளடக்கம் (Tamil Body)</Label>
                  <Textarea
                    rows={4}
                    value={String(editing.tamil_data.body ?? "")}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        tamil_data: { ...editing.tamil_data, body: e.target.value },
                      })
                    }
                    className="bg-zinc-950 border-zinc-700 text-white"
                  />
                </div>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <Button
                variant="outline"
                onClick={() => setEditing(null)}
                className="border-zinc-700 text-zinc-300"
              >
                Cancel
              </Button>
              <Button
                onClick={() => void saveEntry()}
                disabled={saving}
                className="bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                {saving ? "Saving..." : "Save Entry"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Register Custom Content Type Modal */}
      {showNewTypeModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">
              Register Extensible Content Type
            </h3>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Type Key (snake_case)</Label>
                <Input
                  value={newTypeKey}
                  onChange={(e) => setNewTypeKey(e.target.value)}
                  placeholder="e.g. university_calendars"
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Display Label</Label>
                <Input
                  value={newTypeLabel}
                  onChange={(e) => setNewTypeLabel(e.target.value)}
                  placeholder="University Calendars"
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowNewTypeModal(false)} className="border-zinc-700 text-zinc-300">
                Cancel
              </Button>
              <Button onClick={() => void registerType()} className="bg-indigo-600 text-white">
                Register Type
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
