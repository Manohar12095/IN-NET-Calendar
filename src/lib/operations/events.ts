import { expandRRuleInRange } from "@/lib/engines/recurrence";
import {
  createEventSchema,
  eventRangeQuerySchema,
  updateEventSchema,
} from "@/lib/schemas/event";
import {
  type ActorContext,
  type PlanningDb,
  getUserTimezone,
  recordAuditLog,
} from "@/lib/operations/audit";
import type { EventRow } from "@/types/database";

export interface ExpandedEventOccurrence {
  occurrence_id: string;
  event_id: string;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  location: string | null;
  category_id: string | null;
  color: string | null;
  notes: string | null;
  rrule: string | null;
  timezone: string;
  task_id: string | null;
  is_recurring: boolean;
  has_conflict: boolean;
  calendar_id?: string | null;
  availability?: "busy" | "free" | "tentative" | "out_of_office";
  visibility?: "default" | "public" | "private";
  meeting_link?: string | null;
  organizer_email?: string | null;
  source_provider?: string;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

async function assertCalendarOwnership(
  db: PlanningDb,
  userId: string,
  calendarId: string | null | undefined
): Promise<void> {
  if (!calendarId) return;
  const { data, error } = await db
    .from("user_calendars")
    .select("id")
    .eq("id", calendarId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) {
    throw new Error("Unable to validate calendar ownership");
  }
  if (!data) {
    throw new Error("Calendar not found or does not belong to this user");
  }
}

function markOverlappingConflicts(
  items: ExpandedEventOccurrence[]
): ExpandedEventOccurrence[] {
  const timed = items
    .filter((i) => !i.all_day)
    .map((i) => ({
      id: i.occurrence_id,
      start: new Date(i.start_at).getTime(),
      end: i.end_at
        ? new Date(i.end_at).getTime()
        : new Date(i.start_at).getTime() + 60 * 60_000,
    }))
    .sort((a, b) => a.start - b.start);

  const conflictIds = new Set<string>();
  for (let i = 0; i < timed.length; i++) {
    const a = timed[i]!;
    for (let j = i + 1; j < timed.length; j++) {
      const b = timed[j]!;
      if (b.start >= a.end) break;
      conflictIds.add(a.id);
      conflictIds.add(b.id);
    }
  }

  return items.map((item) => ({
    ...item,
    has_conflict: conflictIds.has(item.occurrence_id),
  }));
}

export async function getEvents(
  db: PlanningDb,
  ctx: ActorContext,
  rawQuery: unknown
): Promise<ExpandedEventOccurrence[]> {
  const query = eventRangeQuerySchema.parse(rawQuery);
  const fallbackTz = await getUserTimezone(db, ctx);

  let builder = db
    .from("events")
    .select("*")
    .eq("user_id", ctx.userId);

  if (!query.include_deleted) {
    builder = builder.is("deleted_at", null);
  }
  if (query.category_id) {
    builder = builder.eq("category_id", query.category_id);
  }

  const { data, error } = await builder.order("start_at", { ascending: true });
  if (error) {
    throw new Error(`Failed to fetch events: ${error.message}`);
  }

  const expanded: ExpandedEventOccurrence[] = [];
  for (const ev of data ?? []) {
    const occs = expandRRuleInRange({
      startAtUtc: ev.start_at,
      endAtUtc: ev.end_at,
      rruleString: ev.rrule,
      timezone: ev.timezone || fallbackTz,
      rangeStartUtc: query.range_start,
      rangeEndUtc: query.range_end,
      exceptions: ev.rrule_exceptions,
    });

    for (const occ of occs) {
      expanded.push({
        occurrence_id: occ.isRecurring
          ? `${ev.id}::${occ.occurrenceStartUtc}`
          : ev.id,
        event_id: ev.id,
        title: ev.title,
        description: ev.description,
        start_at: occ.occurrenceStartUtc,
        end_at: occ.occurrenceEndUtc,
        all_day: ev.all_day,
        location: ev.location,
        category_id: ev.category_id,
        color: ev.color,
        notes: ev.notes,
        rrule: ev.rrule,
        timezone: ev.timezone,
        task_id: ev.task_id,
        is_recurring: occ.isRecurring,
        has_conflict: false,
        calendar_id: ev.calendar_id ?? null,
        availability: ev.availability ?? "busy",
        visibility: ev.visibility ?? "default",
        meeting_link: ev.meeting_link ?? null,
        organizer_email: ev.organizer_email ?? null,
        source_provider: ev.source_provider ?? "local",
      });
    }
  }

  expanded.sort(
    (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()
  );

  return markOverlappingConflicts(expanded);
}

export async function getDeletedEvents(
  db: PlanningDb,
  ctx: ActorContext
): Promise<EventRow[]> {
  const cutoffIso = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();
  const { data, error } = await db
    .from("events")
    .select("*")
    .eq("user_id", ctx.userId)
    .not("deleted_at", "is", null)
    .gte("deleted_at", cutoffIso)
    .order("deleted_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch deleted events: ${error.message}`);
  }
  return data ?? [];
}

export async function createEvent(
  db: PlanningDb,
  ctx: ActorContext,
  rawInput: unknown
): Promise<{ event: EventRow; auditLogId: string | null }> {
  const input = createEventSchema.parse(rawInput);
  const timezone = input.timezone ?? (await getUserTimezone(db, ctx));
  await assertCalendarOwnership(db, ctx.userId, input.calendar_id);

  const { data, error } = await db
    .from("events")
    .insert({
      user_id: ctx.userId,
      title: input.title,
      description: input.description ?? null,
      start_at: input.start_at,
      end_at: input.end_at ?? null,
      all_day: input.all_day,
      location: input.location ?? null,
      category_id: input.category_id ?? null,
      color: input.color ?? null,
      notes: input.notes ?? null,
      rrule: input.rrule ?? null,
      rrule_exceptions: input.rrule_exceptions ?? null,
      timezone,
      task_id: input.task_id ?? null,
      ...(input.calendar_id !== undefined ? { calendar_id: input.calendar_id } : {}),
      ...(input.availability !== undefined ? { availability: input.availability } : {}),
      ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      ...(input.meeting_link !== undefined ? { meeting_link: input.meeting_link } : {}),
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create event: ${error?.message ?? "unknown"}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "event",
    entityId: data.id,
    action: "create",
    before: null,
    after: data as unknown as Record<string, unknown>,
  });

  return { event: data, auditLogId };
}

export async function updateEvent(
  db: PlanningDb,
  ctx: ActorContext,
  eventId: string,
  rawInput: unknown
): Promise<{ event: EventRow; auditLogId: string | null }> {
  const input = updateEventSchema.parse(rawInput);
  if (input.calendar_id !== undefined) {
    await assertCalendarOwnership(db, ctx.userId, input.calendar_id);
  }

  const { data: before } = await db
    .from("events")
    .select("*")
    .eq("id", eventId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!before) {
    throw new Error("Event not found");
  }

  const isOccurrenceEdit = Boolean(
    input.edit_scope === "occurrence" &&
      before.rrule &&
      input.occurrence_start_at
  );
  const effectiveStartAt =
    input.start_at ??
    (isOccurrenceEdit ? input.occurrence_start_at : undefined) ??
    before.start_at;

  let effectiveEndAt: string | null = null;
  if (input.end_at !== undefined) {
    effectiveEndAt = input.end_at;
  } else if (isOccurrenceEdit && before.end_at) {
    const origDurationMs = Math.max(
      0,
      new Date(before.end_at).getTime() - new Date(before.start_at).getTime()
    );
    effectiveEndAt = new Date(
      new Date(effectiveStartAt).getTime() + origDurationMs
    ).toISOString();
  } else {
    effectiveEndAt = before.end_at;
  }

  if (
    effectiveEndAt &&
    new Date(effectiveEndAt).getTime() < new Date(effectiveStartAt).getTime()
  ) {
    throw new Error("Event end time must be at or after the start time");
  }

  // Edit future occurrences: terminate old series right before occurrence_start_at & spawn new series
  if (input.edit_scope === "future" && before.rrule && input.occurrence_start_at) {
    const splitPoint = new Date(new Date(input.occurrence_start_at).getTime() - 1000);
    const untilUtc =
      splitPoint.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const cleanedOldRule = before.rrule
      .replace(/;?UNTIL=[^;]+/i, "")
      .replace(/;?COUNT=\d+/i, "");
    await db
      .from("events")
      .update({ rrule: `${cleanedOldRule};UNTIL=${untilUtc}` })
      .eq("id", eventId)
      .eq("user_id", ctx.userId);

    const { data: futureSeries, error: futErr } = await db
      .from("events")
      .insert({
        user_id: ctx.userId,
        title: input.title ?? before.title,
        description:
          input.description !== undefined ? input.description : before.description,
        start_at: effectiveStartAt,
        end_at: effectiveEndAt,
        all_day: input.all_day ?? before.all_day,
        location: input.location !== undefined ? input.location : before.location,
        category_id:
          input.category_id !== undefined ? input.category_id : before.category_id,
        color: input.color !== undefined ? input.color : before.color,
        notes: input.notes !== undefined ? input.notes : before.notes,
        rrule: input.rrule !== undefined ? input.rrule : before.rrule,
        timezone: input.timezone ?? before.timezone,
        task_id: input.task_id !== undefined ? input.task_id : before.task_id,
        calendar_id:
          input.calendar_id !== undefined ? input.calendar_id : before.calendar_id,
        availability: input.availability ?? before.availability,
        visibility: input.visibility ?? before.visibility,
        meeting_link:
          input.meeting_link !== undefined ? input.meeting_link : before.meeting_link,
      })
      .select("*")
      .single();

    if (futErr || !futureSeries) {
      throw new Error(`Failed to split future occurrences: ${futErr?.message ?? ""}`);
    }

    const auditLogId = await recordAuditLog(ctx, {
      entityType: "event",
      entityId: futureSeries.id,
      action: "create",
      before: null,
      after: futureSeries as unknown as Record<string, unknown>,
    });

    return { event: futureSeries, auditLogId };
  }

  // Edit single occurrence: add exception to series & spawn detached override event
  if (isOccurrenceEdit && input.occurrence_start_at) {
    const nextExceptions = Array.from(
      new Set([...(before.rrule_exceptions ?? []), input.occurrence_start_at])
    );

    const { error: seriesErr } = await db
      .from("events")
      .update({ rrule_exceptions: nextExceptions })
      .eq("id", eventId)
      .eq("user_id", ctx.userId);

    if (seriesErr) {
      throw new Error(`Failed to exclude occurrence: ${seriesErr.message}`);
    }

    const { data: detached, error: insertErr } = await db
      .from("events")
      .insert({
        user_id: ctx.userId,
        title: input.title ?? before.title,
        description:
          input.description !== undefined
            ? input.description
            : before.description,
        start_at: effectiveStartAt,
        end_at: effectiveEndAt,
        all_day: input.all_day ?? before.all_day,
        location:
          input.location !== undefined ? input.location : before.location,
        category_id:
          input.category_id !== undefined
            ? input.category_id
            : before.category_id,
        color: input.color !== undefined ? input.color : before.color,
        notes: input.notes !== undefined ? input.notes : before.notes,
        rrule: null,
        timezone: input.timezone ?? before.timezone,
        task_id: input.task_id !== undefined ? input.task_id : before.task_id,
      })
      .select("*")
      .single();

    if (insertErr || !detached) {
      throw new Error(
        `Failed to create modified occurrence: ${insertErr?.message ?? ""}`
      );
    }

    const auditLogId = await recordAuditLog(ctx, {
      entityType: "event",
      entityId: detached.id,
      action: "create",
      before: null,
      after: detached as unknown as Record<string, unknown>,
    });

    return { event: detached, auditLogId };
  }

  const { data: updated, error } = await db
    .from("events")
    .update({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.start_at !== undefined ? { start_at: input.start_at } : {}),
      ...(input.end_at !== undefined ? { end_at: input.end_at } : {}),
      ...(input.all_day !== undefined ? { all_day: input.all_day } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.category_id !== undefined
        ? { category_id: input.category_id }
        : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.rrule !== undefined ? { rrule: input.rrule } : {}),
      ...(input.rrule_exceptions !== undefined
        ? { rrule_exceptions: input.rrule_exceptions }
        : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.task_id !== undefined ? { task_id: input.task_id } : {}),
      ...(input.calendar_id !== undefined ? { calendar_id: input.calendar_id } : {}),
      ...(input.availability !== undefined ? { availability: input.availability } : {}),
      ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      ...(input.meeting_link !== undefined ? { meeting_link: input.meeting_link } : {}),
    })
    .eq("id", eventId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to update event: ${error?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "event",
    entityId: updated.id,
    action: "update",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return { event: updated, auditLogId };
}

export async function deleteEvent(
  db: PlanningDb,
  ctx: ActorContext,
  eventId: string,
  options?: { scope?: "series" | "occurrence"; occurrenceStartAt?: string }
): Promise<{ event: EventRow; auditLogId: string | null }> {
  const { data: before } = await db
    .from("events")
    .select("*")
    .eq("id", eventId)
    .eq("user_id", ctx.userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!before) {
    throw new Error("Event not found");
  }

  if (
    options?.scope === "occurrence" &&
    before.rrule &&
    options.occurrenceStartAt
  ) {
    const nextExceptions = Array.from(
      new Set([...(before.rrule_exceptions ?? []), options.occurrenceStartAt])
    );
    const { data: updated, error } = await db
      .from("events")
      .update({ rrule_exceptions: nextExceptions })
      .eq("id", eventId)
      .eq("user_id", ctx.userId)
      .select("*")
      .single();

    if (error || !updated) {
      throw new Error(`Failed to delete occurrence: ${error?.message ?? ""}`);
    }

    const auditLogId = await recordAuditLog(ctx, {
      entityType: "event",
      entityId: updated.id,
      action: "update",
      before: before as unknown as Record<string, unknown>,
      after: updated as unknown as Record<string, unknown>,
    });

    return { event: updated, auditLogId };
  }

  const { data: updated, error } = await db
    .from("events")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", eventId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to delete event: ${error?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "event",
    entityId: updated.id,
    action: "delete",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return { event: updated, auditLogId };
}

export async function restoreEvent(
  db: PlanningDb,
  ctx: ActorContext,
  eventId: string
): Promise<{ event: EventRow; auditLogId: string | null }> {
  const { data: before } = await db
    .from("events")
    .select("*")
    .eq("id", eventId)
    .eq("user_id", ctx.userId)
    .not("deleted_at", "is", null)
    .maybeSingle();

  if (!before) {
    throw new Error("Deleted event not found");
  }

  if (Date.now() - new Date(before.deleted_at!).getTime() > THIRTY_DAYS_MS) {
    throw new Error("Event exceeded the 30-day trash retention window");
  }

  const { data: updated, error } = await db
    .from("events")
    .update({ deleted_at: null })
    .eq("id", eventId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to restore event: ${error?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "event",
    entityId: updated.id,
    action: "restore",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return { event: updated, auditLogId };
}
