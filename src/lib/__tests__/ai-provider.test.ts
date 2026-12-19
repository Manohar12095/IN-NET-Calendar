import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getAiModel,
  getConfiguredAiProvider,
  isAiConfigured,
} from "@/lib/ai/provider";

const KEYS = [
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GEMINI_API_KEY",
  "ANTHROPIC_API_KEY",
  "GOOGLE_AI_MODEL",
  "GOOGLE_AI_FAST_MODEL",
  "GEMINI_MODEL",
  "GEMINI_FAST_MODEL",
  "ANTHROPIC_MODEL",
  "ANTHROPIC_FAST_MODEL",
] as const;

describe("AI provider resolution", () => {
  const original: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of KEYS) {
      original[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of KEYS) {
      if (original[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = original[key];
      }
    }
  });

  it("reports no provider when nothing is configured", () => {
    expect(getConfiguredAiProvider()).toBeNull();
    expect(isAiConfigured()).toBe(false);
    expect(getAiModel()).toBeNull();
    expect(getAiModel({ fast: true })).toBeNull();
  });

  it("prefers Gemini when GOOGLE_GENERATIVE_AI_API_KEY is set", () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    process.env.ANTHROPIC_API_KEY = "test-anthropic";

    expect(getConfiguredAiProvider()).toBe("google");
    const chat = getAiModel();
    expect(chat?.provider).toBe("google");
    expect(chat?.modelId).toBe("gemini-2.5-flash");

    const fast = getAiModel({ fast: true });
    expect(fast?.modelId).toBe("gemini-2.5-flash-lite");
  });

  it("honours model overrides and the GEMINI_API_KEY alias", () => {
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GOOGLE_AI_MODEL = "gemini-custom";
    process.env.GOOGLE_AI_FAST_MODEL = "gemini-custom-fast";

    expect(getAiModel()?.modelId).toBe("gemini-custom");
    expect(getAiModel({ fast: true })?.modelId).toBe("gemini-custom-fast");
  });

  it("falls back to Anthropic when only ANTHROPIC_API_KEY is set", () => {
    process.env.ANTHROPIC_API_KEY = "test-anthropic";

    expect(getConfiguredAiProvider()).toBe("anthropic");
    expect(getAiModel()?.modelId).toBe("claude-sonnet-4-5-20250929");
    expect(getAiModel({ fast: true })?.modelId).toBe("claude-haiku-4-5-20251001");
  });
});
