import { z } from "zod";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { findFreeSlots } from "@/lib/engines/free-slots";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import {
  getClientIp,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import type { Json } from "@/types/database";

const BOOKING_BUFFER_MS = 5 * 60_000;
const BOOKING_HORIZON_MS = 7 * 24 * 60 * 60 * 1000;

interface WorkingHoursPolicy {
  startMin: number;
  endMin: number;
  days: Set<number>;
  startHour: number;
  endHour: number;
}

function parseHHMM(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 24 ||
    minutes < 0 ||
    minutes > 59 ||
    (hours === 24 && minutes !== 0)
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

function minutesToHHMM(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function parseWorkingHours(raw: unknown): WorkingHoursPolicy {
  const defaultStart = 9 * 60;
  const defaultEnd = 17 * 60;
  const defaultDays = new Set([1, 2, 3, 4, 5]);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      startMin: defaultStart,
      endMin: defaultEnd,
      days: defaultDays,
      startHour: 9,
      endHour: 17,
    };
  }
  const rec = raw as Record<string, unknown>;
  const startMin = parseHHMM(rec.start) ?? defaultStart;
  const parsedEnd = parseHHMM(rec.end) ?? defaultEnd;
  const endMin = parsedEnd > startMin ? parsedEnd : defaultEnd;
  const daysRaw = Array.isArray(rec.days)
    ? rec.days.filter(
        (d): d is number =>
          typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6
      )
    : [];
  const days = daysRaw.length > 0 ? new Set(daysRaw) : defaultDays;
  return {
    startMin,
    endMin,
    days,
    startHour: Math.floor(startMin / 60),
    endHour: endMin === 1440 ? 24 : Math.ceil(endMin / 60),
  };
}

function safeTimezone(tz: string | null | undefined): string {
  const candidate = tz?.trim();
  if (!candidate) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return "UTC";
  }
}

function localDayOfWeek(ms: number, timeZone: string): number {
  // date-fns-tz "i" = ISO day 1 (Mon) .. 7 (Sun); convert to 0 (Sun) .. 6 (Sat)
  return Number(formatInTimeZone(new Date(ms), timeZone, "i")) % 7;
}

function localDateString(ms: number, timeZone: string): string {
  return formatInTimeZone(new Date(ms), timeZone, "yyyy-MM-dd");
}

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug")?.trim() || "";
  if (!slug) return noStoreJson({ error: "slug required" }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data: link } = await admin
    .from("scheduling_links")
    .select("*")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();
  if (!link) return noStoreJson({ error: "Booking link not found" }, { status: 404 });

  const start = new Date();
  const end = new Date(Date.now() + BOOKING_HORIZON_MS);

  const [{ data: ownerProfile }, { data: busy }] = await Promise.all([
    admin.from("profiles").select("name, timezone").eq("id", link.user_id).maybeSingle(),
    admin
      .from("events")
      .select("start_at, end_at")
      .eq("user_id", link.user_id)
      .is("deleted_at", null)
      .neq("availability", "free")
      .gte("start_at", start.toISOString())
      .lte("start_at", end.toISOString()),
  ]);

  const timezone = safeTimezone(ownerProfile?.timezone);
  const workingHours = parseWorkingHours(link.working_hours);

  const slots = findFreeSlots({
    busyIntervals: (busy ?? []).map((e) => ({
      startUtc: e.start_at,
      endUtc:
        e.end_at ??
        new Date(new Date(e.start_at).getTime() + 60 * 60_000).toISOString(),
    })),
    rangeStartUtc: start.toISOString(),
    rangeEndUtc: end.toISOString(),
    timezone,
    durationMinutes: link.duration_minutes,
    workdayStartHour: workingHours.startHour,
    workdayEndHour: workingHours.endHour,
    maxSlots: 200,
  })
    .filter((slot) =>
      workingHours.days.has(localDayOfWeek(new Date(slot.startUtc).getTime(), timezone))
    )
    .slice(0, 20);

  return noStoreJson({
    link: {
      slug: link.slug,
      title: link.title,
      description: link.description,
      duration_minutes: link.duration_minutes,
      hostName: ownerProfile?.name ?? "Host",
      timezone,
    },
    slots,
  });
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const ip = getClientIp(request);
  if (!(await checkRateLimit(`public-book:${ip}`, 10, 60_000)).allowed) {
    return noStoreJson({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    slug: z.string().trim().min(2).max(80),
    guest_name: z.string().trim().min(2).max(120),
    guest_email: z.string().trim().email().max(180),
    start_at: z.string().datetime({ offset: true }),
    notes: z.string().trim().max(1000).optional(),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Invalid booking request" }, { status: 400 });

  const startMs = Date.parse(parsed.data.start_at);
  if (!Number.isFinite(startMs)) {
    return noStoreJson({ error: "Invalid booking start time" }, { status: 400 });
  }

  const now = Date.now();
  if (startMs < now + BOOKING_BUFFER_MS) {
    return noStoreJson(
      { error: "Booking time must be at least 5 minutes in the future." },
      { status: 400 }
    );
  }
  if (startMs > now + BOOKING_HORIZON_MS) {
    return noStoreJson(
      { error: "Booking time is outside the 7-day booking window." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: link } = await admin
    .from("scheduling_links")
    .select("*")
    .eq("slug", parsed.data.slug)
    .eq("active", true)
    .maybeSingle();
  if (!link) return noStoreJson({ error: "Booking link inactive" }, { status: 404 });

  const durationMinutes = Number(link.duration_minutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 24 * 60) {
    return noStoreJson({ error: "Booking link has an invalid duration." }, { status: 400 });
  }
  const endMs = startMs + durationMinutes * 60_000;
  const startIso = new Date(startMs).toISOString();
  const endAt = new Date(endMs).toISOString();

  const { data: ownerProfile } = await admin
    .from("profiles")
    .select("timezone")
    .eq("id", link.user_id)
    .maybeSingle();
  const timezone = safeTimezone(ownerProfile?.timezone);
  const workingHours = parseWorkingHours(link.working_hours);

  if (!workingHours.days.has(localDayOfWeek(startMs, timezone))) {
    return noStoreJson(
      { error: "The host does not accept bookings on this day." },
      { status: 400 }
    );
  }

  const ymd = localDateString(startMs, timezone);
  const dayStartMs = fromZonedTime(
    `${ymd} ${minutesToHHMM(workingHours.startMin)}:00`,
    timezone
  ).getTime();
  let dayEndMs: number;
  if (workingHours.endMin === 1440) {
    const nextYmd = localDateString(
      fromZonedTime(`${ymd} 12:00:00`, timezone).getTime() + 36 * 60 * 60 * 1000,
      timezone
    );
    dayEndMs = fromZonedTime(`${nextYmd} 00:00:00`, timezone).getTime();
  } else {
    dayEndMs = fromZonedTime(
      `${ymd} ${minutesToHHMM(workingHours.endMin)}:00`,
      timezone
    ).getTime();
  }
  if (
    !Number.isFinite(dayStartMs) ||
    !Number.isFinite(dayEndMs) ||
    startMs < dayStartMs ||
    endMs > dayEndMs
  ) {
    return noStoreJson(
      { error: "The requested time is outside the host's working hours." },
      { status: 400 }
    );
  }

  // Reject overlapping bookings against busy events (including events without
  // an end time, which default to a 60 minute busy block).
  const [boundedConflictsRes, openEndedConflictsRes] = await Promise.all([
    admin
      .from("events")
      .select("id")
      .eq("user_id", link.user_id)
      .is("deleted_at", null)
      .neq("availability", "free")
      .lt("start_at", endAt)
      .gt("end_at", startIso)
      .limit(1),
    admin
      .from("events")
      .select("id")
      .eq("user_id", link.user_id)
      .is("deleted_at", null)
      .neq("availability", "free")
      .is("end_at", null)
      .gt("start_at", new Date(startMs - 60 * 60_000).toISOString())
      .lt("start_at", endAt)
      .limit(1),
  ]);
  if (boundedConflictsRes.error || openEndedConflictsRes.error) {
    return noStoreJson(
      { error: "Unable to verify slot availability. Please try again." },
      { status: 500 }
    );
  }
  if (
    (boundedConflictsRes.data?.length ?? 0) > 0 ||
    (openEndedConflictsRes.data?.length ?? 0) > 0
  ) {
    return noStoreJson(
      { error: "Selected time is no longer available. Please choose another slot." },
      { status: 409 }
    );
  }

  let calendarId: string | null = link.calendar_id ?? null;
  if (calendarId) {
    const { data: ownedCalendar } = await admin
      .from("user_calendars")
      .select("id")
      .eq("id", calendarId)
      .eq("user_id", link.user_id)
      .is("deleted_at", null)
      .maybeSingle();
    if (!ownedCalendar) calendarId = null;
  }

  const { data: createdEvent, error } = await admin
    .from("events")
    .insert({
      user_id: link.user_id,
      calendar_id: calendarId,
      title: `${link.title} — ${parsed.data.guest_name}`,
      description: parsed.data.notes ?? `Booked via /book/${link.slug}`,
      start_at: startIso,
      end_at: endAt,
      availability: "busy",
      visibility: "default",
    })
    .select("id, start_at, end_at")
    .single();

  if (error || !createdEvent) {
    return noStoreJson({ error: "Unable to complete booking" }, { status: 500 });
  }

  const { error: attendeeError } = await admin.from("event_attendees").insert({
    event_id: createdEvent.id,
    owner_user_id: link.user_id,
    email: parsed.data.guest_email.toLowerCase(),
    name: parsed.data.guest_name,
    role: "required",
    rsvp_status: "accepted",
    responded_at: new Date().toISOString(),
  });
  if (attendeeError) {
    await admin.from("events").delete().eq("id", createdEvent.id);
    return noStoreJson({ error: "Unable to complete booking" }, { status: 500 });
  }

  await admin.from("notifications").insert({
    user_id: link.user_id,
    title: `New Booking: ${parsed.data.guest_name}`,
    body: `${link.title} at ${new Date(startIso).toLocaleString()}`,
    type: "booking_confirmed",
    metadata: { event_id: createdEvent.id } as Json,
  });

  return noStoreJson({ booked: true, eventId: createdEvent.id }, { status: 201 });
}
