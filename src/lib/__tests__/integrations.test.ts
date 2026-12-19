import { beforeAll, describe, expect, it } from "vitest";
import {
  decryptJson,
  encryptJson,
  generateLinkCode,
  hmacSha256Hex,
  isSafeWebhookUrl,
  normalizeLinkCode,
  safeEqual,
  sha256Hex,
  signOAuthState,
  signWebhookBody,
  verifyOAuthState,
  verifyWebhookSignature,
} from "@/lib/integrations/crypto";
import { checkLinkAttempt } from "@/lib/integrations/linking";
import { mapAuditEntryToProjectEvent } from "@/lib/integrations/outbound";
import { BOT_HELP_TEXT, executeCommand } from "@/lib/integrations/commands";
import { getSiteUrl } from "@/lib/integrations/catalog";
import { describeWhatsAppFailure } from "@/lib/integrations/whatsapp";
import type { IntegrationConnection } from "@/lib/integrations/types";

beforeAll(() => {
  process.env.INTEGRATION_ENCRYPTION_KEY = "test-integration-encryption-key";
});

function connection(
  overrides: Partial<IntegrationConnection> = {}
): IntegrationConnection {
  return {
    id: "conn-1",
    provider: "telegram",
    name: "Test bot",
    status: "pending_link",
    enabled: true,
    config: {},
    secrets_enc: null,
    external_id: null,
    external_label: null,
    link_code_hash: null,
    link_code_expires_at: null,
    linked_at: null,
    deliver_reminders: true,
    last_error: null,
    last_event_at: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("integration crypto", () => {
  it("round-trips JSON through AES-256-GCM", () => {
    const payload = {
      bot_token: "123:ABC",
      nested: { list: [1, 2, 3], unicode: "café ☕" },
    };
    const encrypted = encryptJson(payload);
    expect(encrypted.startsWith("v1.")).toBe(true);
    expect(encrypted).not.toContain("ABC");
    expect(decryptJson(encrypted)).toEqual(payload);
  });

  it("returns null for tampered or malformed ciphertext", () => {
    const encrypted = encryptJson({ secret: "value" });
    const parts = encrypted.split(".");
    parts[2] = `${parts[2]!.slice(0, -2)}AA`;
    expect(decryptJson(parts.join("."))).toBeNull();
    expect(decryptJson("not-a-ciphertext")).toBeNull();
    expect(decryptJson(null)).toBeNull();
  });

  it("hashes deterministically and compares safely", () => {
    expect(sha256Hex("hello")).toBe(
      "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
    );
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });

  it("generates link codes from an unambiguous alphabet", () => {
    const code = generateLinkCode();
    expect(code).toHaveLength(8);
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/);
    expect(normalizeLinkCode(" ab-cd 23_45 ")).toBe("ABCD2345");
  });

  it("signs and verifies webhook bodies", () => {
    const body = JSON.stringify({ event: "task.created" });
    const timestamp = "1700000000";
    const signature = signWebhookBody("whsec_test", timestamp, body);
    expect(signature).toBe(
      `sha256=${hmacSha256Hex("whsec_test", `${timestamp}.${body}`)}`
    );
    expect(
      verifyWebhookSignature({
        secret: "whsec_test",
        timestamp,
        body,
        signature,
      })
    ).toBe(true);
    expect(
      verifyWebhookSignature({
        secret: "whsec_test",
        timestamp,
        body: `${body} `,
        signature,
      })
    ).toBe(false);
  });

  it("signs OAuth state with provider binding and expiry", () => {
    const state = signOAuthState("11111111-2222-3333-4444-555555555555", "gmail");
    expect(verifyOAuthState(state, "gmail")).toEqual({
      userId: "11111111-2222-3333-4444-555555555555",
    });
    expect(verifyOAuthState(state, "outlook")).toBeNull();
    expect(verifyOAuthState(`${state}x`, "gmail")).toBeNull();
    expect(verifyOAuthState("garbage", "gmail")).toBeNull();
  });

  it("blocks localhost, private networks and non-HTTPS webhook URLs", () => {
    expect(isSafeWebhookUrl("https://example.com/hook")).toBe(true);
    expect(isSafeWebhookUrl("http://example.com/hook")).toBe(false);
    expect(isSafeWebhookUrl("https://localhost/hook")).toBe(false);
    expect(isSafeWebhookUrl("https://127.0.0.1/hook")).toBe(false);
    expect(isSafeWebhookUrl("https://192.168.1.10/hook")).toBe(false);
    expect(isSafeWebhookUrl("https://169.254.169.254/latest")).toBe(false);
    expect(isSafeWebhookUrl("https://user:pass@example.com/hook")).toBe(false);
    expect(isSafeWebhookUrl("not a url")).toBe(false);
  });
});

describe("chat linking", () => {
  const code = "ABCD2345";
  const linked = () =>
    connection({
      link_code_hash: sha256Hex(code),
      link_code_expires_at: new Date(Date.now() + 60_000).toISOString(),
    });

  it("accepts /start CODE, link code and bare codes", () => {
    expect(checkLinkAttempt(linked(), `/start ${code}`)).toEqual({
      status: "linked",
    });
    expect(checkLinkAttempt(linked(), `link ${code.toLowerCase()}`)).toEqual({
      status: "linked",
    });
    expect(checkLinkAttempt(linked(), code)).toEqual({ status: "linked" });
  });

  it("ignores ordinary messages when no code is pending", () => {
    expect(checkLinkAttempt(connection(), "what's on today?")).toEqual({
      status: "not_a_code",
    });
  });

  it("reports invalid codes for explicit link attempts", () => {
    expect(checkLinkAttempt(linked(), "link ZZZZ9999")).toEqual({
      status: "invalid",
    });
  });

  it("reports expired codes", () => {
    const expired = connection({
      link_code_hash: sha256Hex(code),
      link_code_expires_at: new Date(Date.now() - 60_000).toISOString(),
    });
    expect(checkLinkAttempt(expired, `link ${code}`)).toEqual({
      status: "expired",
    });
  });
});

describe("audit-to-project event mapping", () => {
  it("maps task lifecycle events", () => {
    const task = { id: "t1", title: "Pay rent", status: "todo" };
    expect(
      mapAuditEntryToProjectEvent({
        entityType: "task",
        entityId: "t1",
        action: "create",
        before: null,
        after: task,
      })
    ).toEqual({ event: "task.created", data: { task } });

    expect(
      mapAuditEntryToProjectEvent({
        entityType: "task",
        entityId: "t1",
        action: "update",
        before: task,
        after: { ...task, status: "completed" },
      })?.event
    ).toBe("task.completed");

    expect(
      mapAuditEntryToProjectEvent({
        entityType: "task",
        entityId: "t1",
        action: "delete",
        before: task,
        after: null,
      })?.event
    ).toBe("task.deleted");
  });

  it("maps event and reminder lifecycle events", () => {
    expect(
      mapAuditEntryToProjectEvent({
        entityType: "event",
        entityId: "e1",
        action: "create",
        before: null,
        after: { id: "e1" },
      })?.event
    ).toBe("event.created");
    expect(
      mapAuditEntryToProjectEvent({
        entityType: "reminder",
        entityId: "r1",
        action: "delete",
        before: { id: "r1" },
        after: null,
      })?.event
    ).toBe("reminder.deleted");
  });

  it("ignores unsupported entity/action combinations", () => {
    expect(
      mapAuditEntryToProjectEvent({
        entityType: "category",
        entityId: "c1",
        action: "create",
        before: null,
        after: { id: "c1" },
      })
    ).toBeNull();
    expect(
      mapAuditEntryToProjectEvent({
        entityType: "reminder",
        entityId: "r1",
        action: "complete",
        before: null,
        after: { id: "r1" },
      })
    ).toBeNull();
  });
});

describe("chat command routing", () => {
  it("exposes help text covering the command surface", () => {
    expect(BOT_HELP_TEXT).toContain("remind me to call");
    expect(BOT_HELP_TEXT).toContain("today");
    expect(BOT_HELP_TEXT).toContain("done 2");
    expect(BOT_HELP_TEXT).toContain("agenda");
  });

  it("answers help without touching the database", async () => {
    const result = await executeCommand({
      db: {} as never,
      userId: "user-1",
      text: "/help",
      timezone: "UTC",
    });
    expect(result.ok).toBe(true);
    expect(result.action).toBe("help");
    expect(result.text).toContain("remind me to call");
  });
});

describe("WhatsApp delivery status callbacks", () => {
  it("surfaces failed statuses with the Meta error code and recipient", () => {
    expect(
      describeWhatsAppFailure({
        id: "wamid.test-1",
        status: "failed",
        recipient_id: "916369036210",
        errors: [
          {
            code: 131031,
            title: "Business Account locked",
            message: "Your account is locked.",
          },
        ],
      })
    ).toBe(
      "WhatsApp delivery failed to +916369036210: error 131031 — Business Account locked — Your account is locked."
    );
  });

  it("ignores non-failed statuses", () => {
    expect(describeWhatsAppFailure({ status: "sent" })).toBeNull();
    expect(describeWhatsAppFailure({ status: "delivered" })).toBeNull();
    expect(describeWhatsAppFailure({ status: "read" })).toBeNull();
  });

  it("falls back when Meta omits error details", () => {
    expect(
      describeWhatsAppFailure({
        status: "failed",
        recipient_id: "+916369036210",
      })
    ).toBe(
      "WhatsApp delivery failed to +916369036210: Meta did not include an error reason"
    );
  });

  it("prefers error_data details when message is missing", () => {
    const text = describeWhatsAppFailure({
      status: "failed",
      errors: [
        {
          code: 131047,
          title: "Re-engagement message",
          error_data: { details: "Message failed to send because more than 24 hours passed." },
        },
      ],
    });
    expect(text).toBe(
      "WhatsApp delivery failed: error 131047 — Re-engagement message — Message failed to send because more than 24 hours passed."
    );
  });
});

describe("site URL resolution", () => {
  const keys = [
    "NEXT_PUBLIC_SITE_URL",
    "VERCEL_PROJECT_PRODUCTION_URL",
    "VERCEL_URL",
  ];

  function withEnv(
    env: Partial<Record<(typeof keys)[number], string | undefined>>,
    run: () => void
  ): void {
    const previous: Record<string, string | undefined> = {};
    for (const key of keys) {
      previous[key] = process.env[key];
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
    try {
      run();
    } finally {
      for (const key of keys) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    }
  }

  it("prefers a public configured site URL", () => {
    withEnv(
      {
        NEXT_PUBLIC_SITE_URL: "https://calendar.example.com/some/path",
        VERCEL_PROJECT_PRODUCTION_URL: "in-net-calendar.vercel.app",
      },
      () => {
        expect(getSiteUrl("http://localhost:3000")).toBe(
          "https://calendar.example.com"
        );
      }
    );
  });

  it("never lets a localhost configured URL hijack a public request origin", () => {
    withEnv(
      {
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        VERCEL_PROJECT_PRODUCTION_URL: undefined,
        VERCEL_URL: undefined,
      },
      () => {
        expect(getSiteUrl("https://in-net-calendar.vercel.app")).toBe(
          "https://in-net-calendar.vercel.app"
        );
      }
    );
  });

  it("falls back to the Vercel production host when the request origin is local", () => {
    withEnv(
      {
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        VERCEL_PROJECT_PRODUCTION_URL: "in-net-calendar.vercel.app",
        VERCEL_URL: "in-net-calendar-abc.vercel.app",
      },
      () => {
        expect(getSiteUrl("http://localhost:3000")).toBe(
          "https://in-net-calendar.vercel.app"
        );
      }
    );
  });
});
