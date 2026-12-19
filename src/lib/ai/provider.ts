import { anthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

export type AiProviderId = "google" | "anthropic";

export interface ResolvedAiModel {
  provider: AiProviderId;
  modelId: string;
  model: LanguageModel;
}

function readEnv(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}

/**
 * Resolve which LLM provider is configured on the server.
 * Google Gemini (free tier friendly) is preferred when its key is present;
 * Anthropic remains supported as a fallback.
 */
export function getConfiguredAiProvider(): AiProviderId | null {
  if (readEnv("GOOGLE_GENERATIVE_AI_API_KEY", "GEMINI_API_KEY")) {
    return "google";
  }
  if (readEnv("ANTHROPIC_API_KEY")) {
    return "anthropic";
  }
  return null;
}

export function isAiConfigured(): boolean {
  return getConfiguredAiProvider() !== null;
}

export function getAiNotConfiguredMessage(): string {
  return "AI assistant is not configured yet. Add GOOGLE_GENERATIVE_AI_API_KEY (free Gemini API key from Google AI Studio) or ANTHROPIC_API_KEY in .env.local or Vercel environment variables to enable the planning assistant.";
}

/**
 * Build the chat/completion model for the configured provider.
 * `fast` selects the lower-latency model used for background parsing tasks.
 */
export function getAiModel(options?: { fast?: boolean }): ResolvedAiModel | null {
  const provider = getConfiguredAiProvider();
  const fast = options?.fast === true;

  if (provider === "google") {
    const apiKey = readEnv("GOOGLE_GENERATIVE_AI_API_KEY", "GEMINI_API_KEY");
    const modelId = fast
      ? readEnv("GOOGLE_AI_FAST_MODEL", "GEMINI_FAST_MODEL") ||
        "gemini-2.5-flash-lite"
      : readEnv("GOOGLE_AI_MODEL", "GEMINI_MODEL") || "gemini-2.5-flash";
    const googleProvider = createGoogleGenerativeAI({ apiKey });
    return { provider, modelId, model: googleProvider(modelId) };
  }

  if (provider === "anthropic") {
    const modelId = fast
      ? readEnv("ANTHROPIC_FAST_MODEL") || "claude-haiku-4-5-20251001"
      : readEnv("ANTHROPIC_MODEL") || "claude-sonnet-4-5-20250929";
    return { provider, modelId, model: anthropic(modelId) };
  }

  return null;
}
