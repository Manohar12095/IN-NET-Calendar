"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport, isToolUIPart, type UIMessage } from "ai";
import {
  AlertCircle,
  Bot,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmActionCard } from "@/components/ai/ConfirmActionCard";
import { useUiStore } from "@/stores/ui-store";

interface ConversationSummary {
  id: string;
  title: string | null;
  created_at: string;
}

interface PersistedMessageRow {
  id: string;
  role: string;
  content: string | null;
  tool_calls: Array<{
    toolCallId?: string;
    toolName?: string;
    output?: unknown;
  }> | null;
  created_at: string;
}

const STARTER_PROMPTS = [
  "Plan my day and prioritize overdue items",
  "What tasks are urgent or carried forward right now?",
  "Find 1 hour of free focus time today",
  "Summarize my schedule for this week",
];

function extractToolOutput(part: unknown): unknown {
  if (!part || typeof part !== "object") return null;
  const p = part as Record<string, unknown>;
  if (p.state === "output-available") {
    return p.output ?? null;
  }
  return null;
}

export function AiChatDrawer() {
  const queryClient = useQueryClient();
  const {
    aiDrawerOpen,
    setAiDrawerOpen,
    aiQueuedPrompt,
    clearAiQueuedPrompt,
  } = useUiStore();

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: () => (conversationId ? { conversationId } : {}),
        fetch: async (url, init) => {
          const response = await fetch(url, init);
          const headerConvId = response.headers.get("X-AI-Conversation-Id");
          if (headerConvId && headerConvId !== conversationId) {
            setConversationId(headerConvId);
          }
          return response;
        },
      }),
    [conversationId]
  );

  const {
    messages,
    setMessages,
    sendMessage,
    status,
    error,
    stop,
    clearError,
  } = useChat({
    // Keep the chat instance id stable: changing `id` recreates the internal
    // Chat and would wipe the streamed reply when a new conversation id is
    // returned in the X-AI-Conversation-Id response header.
    id: "innet-ai-planner",
    transport,
    onFinish: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tasks"] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
        queryClient.invalidateQueries({ queryKey: ["calendar"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
      ]);
      void fetchConversations();
    },
  });

  const isBusy = status === "submitted" || status === "streaming";

  const fetchConversations = async () => {
    setLoadingThreads(true);
    try {
      const res = await fetch("/api/ai/conversations");
      if (res.ok) {
        const data = (await res.json()) as {
          conversations?: ConversationSummary[];
        };
        setConversations(data.conversations ?? []);
      }
    } finally {
      setLoadingThreads(false);
    }
  };

  useEffect(() => {
    if (aiDrawerOpen) {
      void fetchConversations();
    }
  }, [aiDrawerOpen]);

  // Global Cmd/Ctrl+J shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setAiDrawerOpen(!aiDrawerOpen);
      } else if (e.key === "Escape" && aiDrawerOpen) {
        setAiDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [aiDrawerOpen, setAiDrawerOpen]);

  useEffect(() => {
    if (aiDrawerOpen && aiQueuedPrompt) {
      const prompt = aiQueuedPrompt;
      clearAiQueuedPrompt();
      clearError();
      void sendMessage({ text: prompt });
    }
  }, [aiDrawerOpen, aiQueuedPrompt, clearAiQueuedPrompt, clearError, sendMessage]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isBusy]);

  const loadConversation = async (id: string) => {
    clearError();
    setConversationId(id);
    const res = await fetch(`/api/ai/conversations/${id}`);
    if (!res.ok) return;
    const data = (await res.json()) as {
      messages?: PersistedMessageRow[];
    };
    const hydrated: UIMessage[] = (data.messages ?? []).map((m) => {
      const parts: UIMessage["parts"] = [];
      if (m.content) {
        parts.push({ type: "text", text: m.content });
      }
      return {
        id: m.id,
        role: m.role === "assistant" ? "assistant" : "user",
        parts,
      };
    });
    setMessages(hydrated);
  };

  const handleNewChat = () => {
    clearError();
    setConversationId(null);
    setMessages([]);
  };

  const handleDeleteConversation = async (id: string) => {
    const res = await fetch(`/api/ai/conversations/${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (conversationId === id) {
        handleNewChat();
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isBusy) return;
    clearError();
    setInput("");
    void sendMessage({ text: trimmed });
  };

  if (!aiDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) setAiDrawerOpen(false);
      }}
    >
      <aside
        aria-label="AI Planning Assistant"
        className="flex h-full w-full max-w-lg flex-col border-l border-border bg-background shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">IN NET AI Planner</h2>
              <p className="text-[11px] text-muted-foreground">
                Shortcut Ctrl/⌘+J · Edits ask confirmation first
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
              title="New conversation"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New
            </button>
            <button
              type="button"
              onClick={() => setAiDrawerOpen(false)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close AI assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Thread selector strip */}
        {conversations.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-muted/20 px-4 py-2">
            {loadingThreads && (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
            )}
            {conversations.slice(0, 8).map((c) => {
              const active = c.id === conversationId;
              return (
                <div
                  key={c.id}
                  className={`group flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] ${
                    active
                      ? "border-accent bg-accent/15 font-medium text-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void loadConversation(c.id)}
                    className="max-w-[140px] truncate"
                  >
                    {c.title ?? "Untitled chat"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteConversation(c.id)}
                    aria-label="Delete thread"
                    className="opacity-60 hover:text-red-500 hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 && (
            <div className="rounded-2xl border border-border bg-muted/20 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Bot className="h-4 w-4 text-accent" />
                Ask your planner anything
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                I can read your tasks, events, urgency scores, carried-forward backlog, and free time slots, or propose schedule changes for your approval.
              </p>
              <div className="mt-3 grid gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage({ text: prompt })}
                    className="rounded-xl border border-border bg-background px-3 py-2 text-left text-xs text-foreground transition hover:border-accent/60 hover:bg-muted/40"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-foreground text-background"
                    : "border border-border bg-muted/30 text-foreground"
                }`}
              >
                {m.parts.map((part, idx) => {
                  if (part.type === "text") {
                    return (
                      <div key={idx} className="whitespace-pre-wrap">
                        {part.text}
                      </div>
                    );
                  }
                  if (isToolUIPart(part)) {
                    const out = extractToolOutput(part);
                    if (out) {
                      return <ConfirmActionCard key={idx} output={out} />;
                    }
                    return (
                      <div
                        key={idx}
                        className="my-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"
                      >
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Checking planner…
                      </div>
                    );
                  }
                  return null;
                })}
              </div>
            </div>
          ))}

          {isBusy && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Thinking…
              <button
                type="button"
                onClick={stop}
                className="underline hover:text-foreground"
              >
                Stop
              </button>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Assistant unavailable</p>
                <p className="mt-0.5 opacity-90">
                  {error.message.includes("AI_NOT_CONFIGURED") ||
                  error.message.includes("ANTHROPIC_API_KEY") ||
                  error.message.includes("GOOGLE_GENERATIVE_AI_API_KEY")
                    ? "The AI assistant is not configured on the server yet. Add GOOGLE_GENERATIVE_AI_API_KEY (free Gemini API key) or ANTHROPIC_API_KEY in Vercel environment variables to activate live AI chat. Local smart quick-add and planning remain active."
                    : error.message}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-border bg-background p-3"
        >
          <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/20 px-3 py-2 focus-within:border-accent">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AI to plan today, find focus time, or add tasks…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              disabled={isBusy || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-background transition hover:opacity-90 disabled:opacity-40"
            >
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
