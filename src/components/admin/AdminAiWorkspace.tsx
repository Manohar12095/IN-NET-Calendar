"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface AiKbPayload {
  aiConfig: {
    preferredProvider: string;
    fallbackProvider: string;
    personality: string;
    systemInstructions: string;
    minConfidenceThreshold: number;
    dailyUserLimit: number;
    conversationRetentionDays: number;
    disabledTopics: string[];
  };
  knowledgeBase: Array<{
    id: string;
    title: string;
    question_pattern: string | null;
    answer_en: string;
    answer_ta: string | null;
    is_active: boolean;
  }>;
  unansweredQuestions: Array<{
    id: string;
    question: string;
    user_language: string;
    failure_reason: string | null;
    status: string;
    created_at: string;
  }>;
}

export function AdminAiWorkspace() {
  const [data, setData] = useState<AiKbPayload | null>(null);
  const [cfg, setCfg] = useState<AiKbPayload["aiConfig"] | null>(null);
  const [title, setTitle] = useState("");
  const [pattern, setPattern] = useState("");
  const [answerEn, setAnswerEn] = useState("");
  const [answerTa, setAnswerTa] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/ai-kb");
    if (res.ok) {
      const json = (await res.json()) as AiKbPayload;
      setData(json);
      setCfg(json.aiConfig);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveAiConfig() {
    if (!cfg) return;
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/ai-kb", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: "ai_config", aiConfig: cfg }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(json?.error ? `Unable to save AI settings: ${json.error}` : "Unable to save AI settings.");
        return;
      }
      setNotice("AI assistant settings saved.");
      await load();
    } catch {
      setError("Unable to save AI settings due to a network error.");
    }
  }

  async function addKbEntry() {
    setNotice(null);
    setError(null);
    if (title.trim().length < 2 || answerEn.trim().length < 2) {
      setError("Topic title and verified English answer must each be at least 2 characters.");
      return;
    }
    try {
      const res = await fetch("/api/admin/ai-kb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_kb",
          title: title.trim(),
          question_pattern: pattern.trim() || null,
          answer_en: answerEn.trim(),
          answer_ta: answerTa.trim() || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(json?.error ? `Unable to add knowledge base entry: ${json.error}` : "Unable to add knowledge base entry.");
        return;
      }
      setTitle("");
      setPattern("");
      setAnswerEn("");
      setAnswerTa("");
      setNotice("Verified knowledge base entry created.");
      await load();
    } catch {
      setError("Unable to add knowledge base entry due to a network error.");
    }
  }

  async function deleteKbEntry(id: string) {
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/ai-kb?id=${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(json?.error ? `Unable to delete knowledge base entry: ${json.error}` : "Unable to delete knowledge base entry.");
        return;
      }
      await load();
    } catch {
      setError("Unable to delete knowledge base entry due to a network error.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-violet-400" />
          AI Assistant & Knowledge Base Management
        </h1>
        <p className="text-xs text-zinc-400">
          Configure AI providers, guardrails, disabled topics, verified FAQ/calendar answers & review unanswered questions
        </p>
      </div>

      {notice ? (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-xs text-indigo-200">
          {notice}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-2 text-xs text-red-200">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* AI Provider Settings */}
        {cfg ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">AI Provider & Guardrails</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Preferred Provider</Label>
                <Input value={cfg.preferredProvider} onChange={(e) => setCfg({ ...cfg, preferredProvider: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Fallback Provider</Label>
                <Input value={cfg.fallbackProvider} onChange={(e) => setCfg({ ...cfg, fallbackProvider: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Daily User Prompt Limit</Label>
                <Input type="number" value={cfg.dailyUserLimit} onChange={(e) => setCfg({ ...cfg, dailyUserLimit: Number(e.target.value) })} className="bg-zinc-950 border-zinc-700 text-white" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Confidence Threshold (0–1)</Label>
                <Input type="number" step="0.05" value={cfg.minConfidenceThreshold} onChange={(e) => setCfg({ ...cfg, minConfidenceThreshold: Number(e.target.value) })} className="bg-zinc-950 border-zinc-700 text-white" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-zinc-400">Additional System Instructions</Label>
              <Textarea rows={3} value={cfg.systemInstructions} onChange={(e) => setCfg({ ...cfg, systemInstructions: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
            </div>
            <Button size="sm" onClick={() => void saveAiConfig()} className="bg-indigo-600 text-white">
              Save AI Configuration
            </Button>
          </div>
        ) : null}

        {/* Add Knowledge Base Entry */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Add Verified AI Knowledge Entry</h2>
          <Input placeholder="Topic Title" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
          <Input placeholder="Matching Question Pattern (optional)" value={pattern} onChange={(e) => setPattern(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
          <Textarea rows={2} placeholder="Verified Answer (English)" value={answerEn} onChange={(e) => setAnswerEn(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
          <Textarea rows={2} placeholder="Tamil Answer (தமிழ் — optional)" value={answerTa} onChange={(e) => setAnswerTa(e.target.value)} className="bg-zinc-950 border-zinc-700 text-white" />
          <Button size="sm" onClick={() => void addKbEntry()} className="bg-violet-600 text-white">
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add to Knowledge Base
          </Button>
        </div>
      </div>

      {/* Knowledge Base & Unanswered List */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Active Knowledge Base ({data?.knowledgeBase.length ?? 0})
          </h3>
          {(data?.knowledgeBase ?? []).map((kb) => (
            <div key={kb.id} className="rounded bg-zinc-950 p-3 text-xs space-y-1 flex justify-between gap-2">
              <div>
                <p className="font-semibold text-white">{kb.title}</p>
                <p className="text-zinc-400">{kb.answer_en}</p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => void deleteKbEntry(kb.id)}
                className="h-7 w-7 text-red-400 shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Unanswered AI Questions ({data?.unansweredQuestions.length ?? 0})
          </h3>
          {(data?.unansweredQuestions ?? []).map((q) => (
            <div key={q.id} className="rounded bg-zinc-950 p-3 text-xs flex justify-between gap-2">
              <div>
                <p className="text-zinc-100">{q.question}</p>
                <p className="text-[11px] text-zinc-500">
                  {q.user_language} · {q.failure_reason ?? "Low confidence"}
                </p>
              </div>
              <Badge className="bg-amber-500/20 text-amber-300 h-fit text-[10px]">
                {q.status}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
