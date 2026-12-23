import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
  verifySameOriginRequest,
} from "@/lib/security/request-guard";
import { requireHumanSession } from "@/lib/security/route-helper";
import type { Json } from "@/types/database";

// Never expose invite/RSVP token hashes or internal secret columns.
const ATTENDEE_SAFE_COLUMNS =
  "id, event_id, owner_user_id, attendee_user_id, email, name, role, rsvp_status, invited_at, responded_at";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireHumanSession("attendees-read", 90);
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Invalid event id" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: event, error: eventError } = await admin
    .from("events")
    .select("id, user_id")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (eventError) {
    return noStoreJson({ error: "Unable to load event" }, { status: 500 });
  }
  if (!event) {
    return noStoreJson({ error: "Event not found" }, { status: 404 });
  }

  const isOwner = event.user_id === gate.value.ctx.userId;
  if (!isOwner) {
    const { data: invitation, error: inviteError } = await admin
      .from("event_attendees")
      .select("id")
      .eq("event_id", id)
      .eq("attendee_user_id", gate.value.ctx.userId)
      .maybeSingle();
    if (inviteError) {
      return noStoreJson({ error: "Unable to verify event access" }, { status: 500 });
    }
    if (!invitation) {
      // Do not reveal whether the event exists to unrelated users.
      return noStoreJson({ error: "Event not found" }, { status: 404 });
    }
  }

  const { data, error } = await admin
    .from("event_attendees")
    .select(ATTENDEE_SAFE_COLUMNS)
    .eq("event_id", id)
    .order("invited_at", { ascending: true });

  if (error) {
    return noStoreJson({ error: "Unable to load attendees" }, { status: 500 });
  }

  return noStoreJson({ attendees: data ?? [], canManage: isOwner });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("attendees-invite", 60);
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Invalid event id" }, { status: 400 });
  }

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    email: z.string().trim().email().max(180),
    name: z.string().trim().max(120).optional(),
    role: z.enum(["required", "optional"]).default("required"),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Valid attendee email required" }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data: ev } = await admin
    .from("events")
    .select("id, title, start_at")
    .eq("id", id)
    .eq("user_id", gate.value.ctx.userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!ev) return noStoreJson({ error: "Event not found" }, { status: 404 });

  let attendeeUserId: string | null = null;
  try {
    const authUsers = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
    const found = authUsers.data?.users?.find(
      (u) => u.email?.toLowerCase() === parsed.data.email.toLowerCase()
    );
    attendeeUserId = found?.id ?? null;
  } catch {
    // Non-fatal
  }

  const { data: attendee, error } = await admin
    .from("event_attendees")
    .upsert(
      {
        event_id: ev.id,
        owner_user_id: gate.value.ctx.userId,
        attendee_user_id: attendeeUserId,
        email: parsed.data.email.toLowerCase(),
        name: parsed.data.name ?? null,
        role: parsed.data.role,
        rsvp_status: "pending",
      },
      { onConflict: "event_id,email" }
    )
    .select(ATTENDEE_SAFE_COLUMNS)
    .single();

  if (error || !attendee) {
    return noStoreJson({ error: "Unable to invite attendee" }, { status: 400 });
  }

  if (attendeeUserId) {
    await admin.from("notifications").insert({
      user_id: attendeeUserId,
      title: `Invitation: ${ev.title}`,
      body: `Starts ${new Date(ev.start_at).toLocaleString()}`,
      type: "event_invitation",
      metadata: { event_id: ev.id } as Json,
    });
  }

  return noStoreJson({ attendee }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("attendees-remove", 60);
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Invalid event id" }, { status: 400 });
  }
  const attendeeId = new URL(request.url).searchParams.get("attendeeId");
  if (!attendeeId || !z.string().uuid().safeParse(attendeeId).success) {
    return noStoreJson({ error: "Valid attendeeId required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: removed, error } = await admin
    .from("event_attendees")
    .delete()
    .eq("id", attendeeId)
    .eq("event_id", id)
    .eq("owner_user_id", gate.value.ctx.userId)
    .select("id")
    .maybeSingle();

  if (error) {
    return noStoreJson({ error: "Unable to remove attendee" }, { status: 500 });
  }
  if (!removed) {
    return noStoreJson({ error: "Attendee not found" }, { status: 404 });
  }

  return noStoreJson({ deleted: true });
}
