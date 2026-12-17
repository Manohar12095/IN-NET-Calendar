import { describe, expect, it } from "vitest";
import {
  extractKeyPrefix,
  hasPermissionScope,
  hashAccessLinkToken,
  mintAccessLinkMaterial,
  mintApiKeyMaterial,
  normalizePermissionMap,
  verifyApiKeySecret,
} from "@/lib/api-auth";
import { computeAnalyticsMetrics } from "@/lib/analytics/metrics";
import {
  buildIcsFromEvents,
  parseIcsTextToEvents,
} from "@/lib/interop/ics-helpers";
import type { CategoryRow, EventRow, TaskRow } from "@/types/database";

describe("Phase 8 — Argon2id API Keys & Scope Enforcement", () => {
  it("mints innet_sk_<prefix>_<secret> keys and verifies against Argon2id hash", async () => {
    const minted = await mintApiKeyMaterial();
    expect(minted.rawKey.startsWith("innet_sk_")).toBe(true);
    expect(extractKeyPrefix(minted.rawKey)).toBe(minted.keyPrefix);
    expect(await verifyApiKeySecret(minted.keyHash, minted.rawKey)).toBe(true);
    expect(
      await verifyApiKeySecret(minted.keyHash, `${minted.rawKey}tampered`)
    ).toBe(false);
  });

  it("rejects malformed key prefixes cleanly", () => {
    expect(extractKeyPrefix("sk_live_12345")).toBeNull();
    expect(extractKeyPrefix("innet_sk_short")).toBeNull();
  });

  it("mints single-use access link tokens matching SHA-256 hash", () => {
    const link = mintAccessLinkMaterial();
    expect(link.rawToken.startsWith("innet_link_")).toBe(true);
    expect(hashAccessLinkToken(link.rawToken)).toBe(link.tokenHash);
  });

  it("enforces fine-grained permission scopes", () => {
    const perms = normalizePermissionMap({
      read: true,
      create: true,
      update: false,
      complete: true,
      delete: false,
    });
    expect(hasPermissionScope(perms, "read")).toBe(true);
    expect(hasPermissionScope(perms, "create")).toBe(true);
    expect(hasPermissionScope(perms, "update")).toBe(false);
    expect(hasPermissionScope(perms, "delete")).toBe(false);
  });
});

describe("Phase 10 — ICS Export/Import & Analytics Aggregation", () => {
  it("round-trips recurring and timed events cleanly through ICS export & parser", () => {
    const sampleEvents: EventRow[] = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        user_id: "22222222-2222-4222-8222-222222222222",
        title: "System Design Standup",
        description: "Weekly architecture sync",
        start_at: "2026-12-14T10:00:00.000Z",
        end_at: "2026-12-14T11:00:00.000Z",
        all_day: false,
        location: "Studio A",
        category_id: null,
        color: "#3b82f6",
        notes: null,
        rrule: "FREQ=WEEKLY;BYDAY=MO",
        rrule_exceptions: null,
        timezone: "UTC",
        task_id: null,
        created_at: "2026-12-10T00:00:00.000Z",
        updated_at: "2026-12-10T00:00:00.000Z",
        deleted_at: null,
      },
    ];

    const ics = buildIcsFromEvents(sampleEvents);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("System Design Standup");

    const parsed = parseIcsTextToEvents(ics);
    expect(parsed.length).toBe(1);
    expect(parsed[0]?.title).toBe("System Design Standup");
    expect(parsed[0]?.location).toBe("Studio A");
    expect(parsed[0]?.rrule).toContain("FREQ=WEEKLY");
  });

  it("computes completion rate, streak, and category breakdowns accurately", () => {
    const categories: CategoryRow[] = [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        user_id: "u1",
        name: "Work",
        color: "#3b82f6",
        icon: null,
        visible: true,
        created_at: "2026-12-01T00:00:00.000Z",
      },
    ];

    const now = new Date("2026-12-14T12:00:00.000Z");
    const tasks: TaskRow[] = [
      {
        id: "t1",
        user_id: "u1",
        title: "Ship analytics",
        description: null,
        due_at: "2026-12-14T10:00:00.000Z",
        due_time_set: true,
        status: "completed",
        urgency: "high",
        urgency_is_manual: false,
        importance: true,
        category_id: categories[0]!.id,
        estimated_minutes: 60,
        parent_task_id: null,
        carried_count: 1,
        postponed_count: 0,
        rrule: null,
        rrule_exceptions: null,
        tags: [],
        lifecycle_history: [],
        depends_on: [],
        completed_at: "2026-12-14T09:00:00.000Z",
        created_at: "2026-12-14T08:00:00.000Z",
        updated_at: "2026-12-14T09:00:00.000Z",
        deleted_at: null,
      },
      {
        id: "t2",
        user_id: "u1",
        title: "Draft quarterly plan",
        description: null,
        due_at: "2026-12-14T18:00:00.000Z",
        due_time_set: true,
        status: "todo",
        urgency: "medium",
        urgency_is_manual: false,
        importance: false,
        category_id: categories[0]!.id,
        estimated_minutes: 30,
        parent_task_id: null,
        carried_count: 2,
        postponed_count: 1,
        rrule: null,
        rrule_exceptions: null,
        tags: [],
        lifecycle_history: [],
        depends_on: [],
        completed_at: null,
        created_at: "2026-12-13T10:00:00.000Z",
        updated_at: "2026-12-13T10:00:00.000Z",
        deleted_at: null,
      },
    ];

    const metrics = computeAnalyticsMetrics(tasks, categories, "UTC", 14, now);
    expect(metrics.summary.totalTasks).toBe(2);
    expect(metrics.summary.completedTasks).toBe(1);
    expect(metrics.summary.completionRate).toBe(50);
    expect(metrics.summary.carriedForwardTasks).toBe(2);
    expect(metrics.summary.totalCarriedCount).toBe(3);
    expect(metrics.summary.streakDays).toBe(1);
    expect(metrics.byCategory[0]?.name).toBe("Work");
    expect(metrics.byCategory[0]?.completed).toBe(1);
    expect(metrics.byCategory[0]?.open).toBe(1);
  });
});

describe("Input validation — event/task time ranges & recurrence rules", () => {
  it("rejects events whose end_at is before start_at and accepts valid ranges", async () => {
    const { createEventSchema } = await import("@/lib/schemas/event");
    const bad = createEventSchema.safeParse({
      title: "Bad range",
      start_at: "2026-12-20T11:00:00+05:30",
      end_at: "2026-12-20T10:00:00+05:30",
    });
    expect(bad.success).toBe(false);
    const noEnd = createEventSchema.safeParse({
      title: "No end",
      start_at: "2026-12-20T11:00:00+05:30",
    });
    expect(noEnd.success).toBe(true);
    const equal = createEventSchema.safeParse({
      title: "Zero length",
      start_at: "2026-12-20T11:00:00+05:30",
      end_at: "2026-12-20T11:00:00+05:30",
    });
    expect(equal.success).toBe(true);
  });

  it("rejects invalid RRULE strings on events and tasks", async () => {
    const { createEventSchema, updateEventSchema } = await import(
      "@/lib/schemas/event"
    );
    const { createTaskSchema, updateTaskSchema } = await import(
      "@/lib/schemas/task"
    );
    expect(
      createEventSchema.safeParse({
        title: "Bad rrule",
        start_at: "2026-12-20T11:00:00+05:30",
        rrule: "NOT-A-RULE",
      }).success
    ).toBe(false);
    expect(
      createEventSchema.safeParse({
        title: "Good rrule",
        start_at: "2026-12-20T11:00:00+05:30",
        rrule: "RRULE:FREQ=WEEKLY;BYDAY=MO",
      }).success
    ).toBe(true);
    expect(
      createEventSchema.safeParse({
        title: "Empty rrule",
        start_at: "2026-12-20T11:00:00+05:30",
        rrule: "",
      }).success
    ).toBe(true);
    expect(updateEventSchema.safeParse({ rrule: "NOT-A-RULE" }).success).toBe(
      false
    );
    expect(
      createTaskSchema.safeParse({ title: "Task", rrule: "GARBAGE" }).success
    ).toBe(false);
    expect(
      createTaskSchema.safeParse({
        title: "Task",
        rrule: "FREQ=DAILY",
      }).success
    ).toBe(true);
    expect(updateTaskSchema.safeParse({ rrule: "GARBAGE" }).success).toBe(
      false
    );
  });
});
