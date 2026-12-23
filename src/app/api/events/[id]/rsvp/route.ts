import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import { requireHumanSession } from "@/lib/security/route-helper";
import type { Json } from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("event-rsvp", 60);
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Invalid event id" }, { status: 400 });
  }

  const bodyRes = await parseJsonBodyWithLimit(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    rsvp_status: z.enum(["accepted", "declined", "tentative"]),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Invalid RSVP status" }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data: updated, error } = await admin
    .from("event_attendees")
    .update({
      rsvp_status: parsed.data.rsvp_status,
      responded_at: new Date().toISOString(),
    })
    .eq("event_id", id)
    .eq("attendee_user_id", gate.value.ctx.userId)
    .select(
      "id, event_id, owner_user_id, attendee_user_id, email, name, role, rsvp_status, invited_at, responded_at"
    )
    .maybeSingle();

  if (error || !updated) {
    return noStoreJson({ error: "Invitation not found for your account" }, { status: 404 });
  }

  await admin.from("notifications").insert({
    user_id: updated.owner_user_id,
    title: `RSVP update: ${parsed.data.rsvp_status}`,
    body: `${updated.email} marked ${parsed.data.rsvp_status}`,
    type: "rsvp_response",
    metadata: { event_id: id, status: parsed.data.rsvp_status } as Json,
  });

  return noStoreJson({ attendee: updated });
}
