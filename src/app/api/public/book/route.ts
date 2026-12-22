import { z } from "zod";
import { findFreeSlots } from "@/lib/engines/free-slots";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  checkSlidingWindowRateLimit,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import type { Json } from "@/types/database";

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
  const end = new Date(Date.now() + 7 * 86_400_000);

  const [{ data: ownerProfile }, { data: busy }] = await Promise.all([
    admin.from("profiles").select("name, timezone").eq("id", link.user_id).single(),
    admin
      .from("events")
      .select("start_at, end_at")
      .eq("user_id", link.user_id)
      .is("deleted_at", null)
      .neq("availability", "free")
      .gte("start_at", start.toISOString())
      .lte("start_at", end.toISOString()),
  ]);

  const slots = findFreeSlots({
    busyIntervals: (busy ?? []).map((e) => ({
      startUtc: e.start_at,
      endUtc:
        e.end_at ??
        new Date(new Date(e.start_at).getTime() + 60 * 60_000).toISOString(),
    })),
    rangeStartUtc: start.toISOString(),
    rangeEndUtc: end.toISOString(),
    timezone: ownerProfile?.timezone || "UTC",
    durationMinutes: link.duration_minutes,
    workdayStartHour: 9,
    workdayEndHour: 17,
    maxSlots: 20,
  });

  return noStoreJson({
    link: {
      slug: link.slug,
      title: link.title,
      description: link.description,
      duration_minutes: link.duration_minutes,
      hostName: ownerProfile?.name ?? "Host",
      timezone: ownerProfile?.timezone || "UTC",
    },
    slots,
  });
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkSlidingWindowRateLimit(`public-book:${ip}`, 10, 60_000).allowed) {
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

  const admin = createSupabaseAdminClient();
  const { data: link } = await admin
    .from("scheduling_links")
    .select("*")
    .eq("slug", parsed.data.slug)
    .eq("active", true)
    .maybeSingle();
  if (!link) return noStoreJson({ error: "Booking link inactive" }, { status: 404 });

  const startMs = new Date(parsed.data.start_at).getTime();
  const endAt = new Date(startMs + link.duration_minutes * 60_000).toISOString();

  const { data: createdEvent, error } = await admin
    .from("events")
    .insert({
      user_id: link.user_id,
      calendar_id: link.calendar_id,
      title: `${link.title} — ${parsed.data.guest_name}`,
      description: parsed.data.notes ?? `Booked via /book/${link.slug}`,
      start_at: parsed.data.start_at,
      end_at: endAt,
      availability: "busy",
      visibility: "default",
    })
    .select("*")
    .single();

  if (error || !createdEvent) {
    return noStoreJson({ error: "Unable to complete booking" }, { status: 500 });
  }

  await admin.from("event_attendees").insert({
    event_id: createdEvent.id,
    owner_user_id: link.user_id,
    email: parsed.data.guest_email.toLowerCase(),
    name: parsed.data.guest_name,
    role: "required",
    rsvp_status: "accepted",
    responded_at: new Date().toISOString(),
  });

  await admin.from("notifications").insert({
    user_id: link.user_id,
    title: `New Booking: ${parsed.data.guest_name}`,
    body: `${link.title} at ${new Date(parsed.data.start_at).toLocaleString()}`,
    type: "booking_confirmed",
    metadata: { event_id: createdEvent.id } as Json,
  });

  return noStoreJson({ booked: true, eventId: createdEvent.id }, { status: 201 });
}
