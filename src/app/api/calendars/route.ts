import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { noStoreJson, parseJsonBodyWithLimit, verifySameOriginMutation, verifySameOriginRequest } from "@/lib/security/request-guard";
import { requireHumanSession } from "@/lib/security/route-helper";
import type { Json } from "@/types/database";

export async function GET() {
  const gate = await requireHumanSession("calendars-list", 90);
  if (!gate.ok) return gate.response;

  const userId = gate.value.ctx.userId;
  const admin = createSupabaseAdminClient();

  // Auto-seed Personal calendar if user has none yet
  const { data: ownCals } = await admin
    .from("user_calendars")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  let calendars = ownCals ?? [];
  if (calendars.length === 0) {
    const { data: seeded } = await admin
      .from("user_calendars")
      .insert({
        user_id: userId,
        name: "Personal",
        calendar_kind: "personal",
        color: "#6366f1",
        is_default: true,
        is_visible: true,
      })
      .select("*")
      .single();
    if (seeded) calendars = [seeded];
  }

  const [sharesSentRes, sharesReceivedRes] = await Promise.all([
    admin
      .from("calendar_shares")
      .select("*")
      .eq("owner_user_id", userId)
      .is("revoked_at", null),
    admin
      .from("calendar_shares")
      .select("id, calendar_id, owner_user_id, permission, accepted_at")
      .eq("shared_with_user_id", userId)
      .is("revoked_at", null),
  ]);

  let sharedWithMe: Array<Record<string, unknown>> = [];
  if ((sharesReceivedRes.data ?? []).length > 0) {
    const calIds = sharesReceivedRes.data!.map((s) => s.calendar_id);
    const { data: sharedCalRows } = await admin
      .from("user_calendars")
      .select("id, name, description, color, calendar_kind")
      .in("id", calIds)
      .is("deleted_at", null);
    sharedWithMe = (sharesReceivedRes.data ?? []).map((sh) => ({
      ...sh,
      calendar: sharedCalRows?.find((c) => c.id === sh.calendar_id) ?? null,
    }));
  }

  return noStoreJson({
    calendars,
    sharesSent: sharesSentRes.data ?? [],
    sharedWithMe,
  });
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("calendars-create", 60);
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;
  const raw = bodyRes.data as Record<string, unknown>;

  const userId = gate.value.ctx.userId;
  const admin = createSupabaseAdminClient();

  if (raw?.action === "share") {
    const shareSchema = z.object({
      action: z.literal("share"),
      calendar_id: z.string().uuid(),
      shared_with_email: z.string().trim().email().max(180),
      permission: z.enum(["free_busy", "read", "edit", "manage"]).default("read"),
    });
    const parsed = shareSchema.safeParse(raw);
    if (!parsed.success) return noStoreJson({ error: "Invalid share payload" }, { status: 400 });

    const { data: cal } = await admin
      .from("user_calendars")
      .select("id, name")
      .eq("id", parsed.data.calendar_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!cal) return noStoreJson({ error: "Calendar not found" }, { status: 404 });

    let recipientId: string | null = null;
    try {
      const authUsers = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
      const found = authUsers.data?.users?.find(
        (u) => u.email?.toLowerCase() === parsed.data.shared_with_email.toLowerCase()
      );
      recipientId = found?.id ?? null;
    } catch {
      // Non-fatal
    }

    const { data: share, error } = await admin
      .from("calendar_shares")
      .insert({
        calendar_id: cal.id,
        owner_user_id: userId,
        shared_with_user_id: recipientId,
        shared_with_email: parsed.data.shared_with_email.toLowerCase(),
        permission: parsed.data.permission,
        accepted_at: recipientId ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (error) return noStoreJson({ error: error.message }, { status: 400 });

    if (recipientId) {
      await admin.from("notifications").insert({
        user_id: recipientId,
        title: `Calendar shared with you: ${cal.name}`,
        body: `Permission granted: ${parsed.data.permission}`,
        type: "calendar_share",
        metadata: { calendar_id: cal.id } as Json,
      });
    }

    return noStoreJson({ share }, { status: 201 });
  }

  const createSchema = z.object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(300).nullable().optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6366f1"),
    calendar_kind: z
      .enum([
        "personal",
        "work",
        "college",
        "business",
        "family",
        "birthdays",
        "holidays",
        "festivals",
        "projects",
        "travel",
        "custom",
      ])
      .default("custom"),
  });

  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return noStoreJson({ error: "Invalid calendar details" }, { status: 400 });

  const { data, error } = await admin
    .from("user_calendars")
    .insert({
      user_id: userId,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      color: parsed.data.color,
      calendar_kind: parsed.data.calendar_kind,
      is_visible: true,
    })
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });
  return noStoreJson({ calendar: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("calendars-update", 60);
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(80).optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    is_visible: z.boolean().optional(),
    is_favorite: z.boolean().optional(),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Invalid calendar update" }, { status: 400 });

  const { id, ...fields } = parsed.data;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("user_calendars")
    .update(fields)
    .eq("id", id)
    .eq("user_id", gate.value.ctx.userId)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });
  return noStoreJson({ calendar: data });
}

export async function DELETE(request: Request) {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("calendars-delete", 60);
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const shareId = url.searchParams.get("shareId");
  const admin = createSupabaseAdminClient();

  if (shareId) {
    await admin
      .from("calendar_shares")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", shareId)
      .eq("owner_user_id", gate.value.ctx.userId);
    return noStoreJson({ revoked: true });
  }

  if (!id || !z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Valid calendar id required" }, { status: 400 });
  }

  await admin
    .from("user_calendars")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", gate.value.ctx.userId)
    .eq("is_default", false);

  return noStoreJson({ deleted: true });
}
