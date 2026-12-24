import { describe, expect, it } from "vitest";
import { applyActiveThemeTokens } from "@/components/providers/ThemeSyncProvider";

function createMockRoot() {
  const vars = new Map<string, string>();
  const attrs = new Map<string, string>();
  return {
    style: {
      setProperty(k: string, v: string) {
        vars.set(k, v);
      },
      removeProperty(k: string) {
        vars.delete(k);
      },
    },
    setAttribute(k: string, v: string) {
      attrs.set(k, v);
    },
    removeAttribute(k: string) {
      attrs.delete(k);
    },
    vars,
    attrs,
  };
}

describe("Runtime Theme & Festival Token Application", () => {
  it("applies sanitized light/dark CSS tokens for custom & festival themes and resets on default", () => {
    const mockRoot = createMockRoot();
    const origDoc = globalThis.document;
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { documentElement: mockRoot },
    });

    try {
      applyActiveThemeTokens(
        {
          slug: "pongal-harvest",
          name: "Pongal Harvest",
          mode: "light",
          tokens: {
            primary: "#ca8a04",
            background: "#fefce8",
            surface: "#ffffff",
            border: "#fde047",
            radius: "0.75rem",
            darkPrimary: "#facc15",
            darkBackground: "#1c1917",
          },
        },
        false
      );

      expect(mockRoot.attrs.get("data-active-theme")).toBe("pongal-harvest");
      expect(mockRoot.vars.get("--primary")).toBe("#ca8a04");
      expect(mockRoot.vars.get("--background")).toBe("#fefce8");
      expect(mockRoot.vars.get("--card")).toBe("#ffffff");
      expect(mockRoot.vars.get("--radius")).toBe("0.75rem");

      // Dark mode prioritizes dark* tokens and strips unsafe CSS tokens
      applyActiveThemeTokens(
        {
          slug: "diwali-luminous",
          name: "Diwali Luminous",
          mode: "dark",
          tokens: {
            primary: "#f59e0b",
            darkPrimary: "#fbbf24",
            darkBackground: "#120520",
            border: "url(javascript:alert(1))", // must be rejected by sanitizer
          },
        },
        true
      );
      expect(mockRoot.vars.get("--primary")).toBe("#fbbf24");
      expect(mockRoot.vars.get("--background")).toBe("#120520");
      expect(mockRoot.vars.has("--border")).toBe(false);

      // Reverting to default IN NET Indigo clears inline overrides cleanly
      applyActiveThemeTokens(
        { slug: "innet-indigo", name: "IN NET Indigo", mode: "system", tokens: {} },
        false
      );
      expect(mockRoot.attrs.has("data-active-theme")).toBe(false);
      expect(mockRoot.vars.size).toBe(0);
    } finally {
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: origDoc,
      });
    }
  });
});
