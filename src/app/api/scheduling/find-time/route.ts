import { z } from "zod";
import { findFreeSlots, type BusyInterval } from "@/lib/engines/free-slots";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import { requireHumanSession } from "@/lib/security/route-helper";

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("find-time", 60);
  if (!originCheck.ok || !gate.ok) return gate.ok ? noStoreJson({ error: "Unauthorized" }, { status: 401 }) : gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    rangeStart: z.string().datetime({ offset: true }),
    rangeEnd: z.string().datetime({ offset: true }),
    durationMinutes: z.number().int().min(15).max(480).default(30),
    participantEmails: z.array(z.string().email()).max(20).optional().default([]),
    workdayStartHour: z.number().int().min(0).max(23).optional().default(9),
    workdayEndHour: z.number().int().min(1).max(24).optional().default(18),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid scheduling request" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const userId = gate.value.ctx.userId;

  const [{ data: myProfile }, { data: myEvents }] = await Promise.all([
    admin.from("profiles").select("timezone").eq("id", userId).single(),
    admin
      .from("events")
      .select("start_at, end_at, availability")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .gte("start_at", parsed.data.rangeStart)
      .lte("start_at", parsed.data.rangeEnd),
  ]);

  const busyIntervals: BusyInterval[] = (myEvents ?? [])
    .filter((e) => e.availability !== "free")
    .map((e) => ({
      startUtc: e.start_at,
      endUtc:
        e.end_at ??
        new Date(new Date(e.start_at).getTime() + 60 * 60_000).toISOString(),
    }));

  // Free/busy only lookup across participants who shared their calendar with requester (never reveals private titles)
  const participantAvailability: Array<{ email: string; authorized: boolean }> = [];
  if (parsed.data.participantEmails.length > 0) {
    const authUsers = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
    for (const email of parsed.data.participantEmails) {
      const targetUser = authUsers.data?.users?.find(
        (u) => u.email?.toLowerCase() === email.toLowerCase()
      );
      if (!targetUser) {
        participantAvailability.push({ email, authorized: false });
        continue;
      }
      const { data: share } = await admin
        .from("calendar_shares")
        .select("id, calendar_id, permission")
        .eq("owner_user_id", targetUser.id)
        .eq("shared_with_user_id", userId)
        .is("revoked_at", null)
        .not("accepted_at", "is", null)
        .in("permission", ["free_busy", "read", "edit", "manage"])
        .limit(1)
        .maybeSingle();

      if (!share) {
        participantAvailability.push({ email, authorized: false });
        continue;
      }
      const { data: sharedCalendar } = await admin
        .from("user_calendars")
        .select("id")
        .eq("id", share.calendar_id)
        .eq("user_id", targetUser.id)
        .is("deleted_at", null)
        .maybeSingle();
      if (!sharedCalendar) {
        participantAvailability.push({ email, authorized: false });
        continue;
      }
      participantAvailability.push({ email, authorized: true });
      const { data: targetEvents } = await admin
        .from("events")
        .select("start_at, end_at, availability")
        .eq("user_id", targetUser.id)
        .is("deleted_at", null)
        .neq("availability", "free")
        .gte("start_at", parsed.data.rangeStart)
        .lte("start_at", parsed.data.rangeEnd);

      for (const te of targetEvents ?? []) {
        busyIntervals.push({
          startUtc: te.start_at,
          endUtc:
            te.end_at ??
            new Date(new Date(te.start_at).getTime() + 60 * 60_000).toISOString(),
        });
      }
    }
  }

  const slots = findFreeSlots({
    busyIntervals,
    rangeStartUtc: parsed.data.rangeStart,
    rangeEndUtc: parsed.data.rangeEnd,
    timezone: myProfile?.timezone || "UTC",
    durationMinutes: parsed.data.durationMinutes,
    workdayStartHour: parsed.data.workdayStartHour,
    workdayEndHour: parsed.data.workdayEndHour,
    maxSlots: 15,
  });

  return noStoreJson({
    slots,
    participantAvailability,
    timezone: myProfile?.timezone || "UTC",
  });
}
