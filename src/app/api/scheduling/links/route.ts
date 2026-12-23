import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
  verifySameOriginRequest,
} from "@/lib/security/request-guard";
import { requireHumanSession } from "@/lib/security/route-helper";

export async function GET() {
  const gate = await requireHumanSession("booking-links-read", 90);
  if (!gate.ok) return gate.response;
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("scheduling_links")
    .select("*")
    .eq("user_id", gate.value.ctx.userId)
    .order("created_at", { ascending: false });
  return noStoreJson({ links: data ?? [] });
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;
  const gate = await requireHumanSession("booking-links-create", 60);
  if (!gate.ok) return gate.response;
  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    slug: z.string().trim().min(3).max(80).regex(/^[a-z0-9-]+$/),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(500).nullable().optional(),
    duration_minutes: z.number().int().min(10).max(240).default(30),
    calendar_id: z.string().uuid().nullable().optional(),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Invalid scheduling link" }, { status: 400 });

  const admin = createSupabaseAdminClient();
  if (parsed.data.calendar_id) {
    const { data: ownsCalendar, error: calendarError } = await admin
      .from("user_calendars")
      .select("id")
      .eq("id", parsed.data.calendar_id)
      .eq("user_id", gate.value.ctx.userId)
      .is("deleted_at", null)
      .maybeSingle();
    if (calendarError) {
      return noStoreJson({ error: "Unable to validate calendar" }, { status: 500 });
    }
    if (!ownsCalendar) {
      return noStoreJson(
        { error: "Calendar not found or does not belong to you" },
        { status: 400 }
      );
    }
  }
  const { data, error } = await admin
    .from("scheduling_links")
    .insert({ user_id: gate.value.ctx.userId, ...parsed.data })
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });
  return noStoreJson({ link: data }, { status: 201 });
}

export async function DELETE(request: Request) {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;
  const gate = await requireHumanSession("booking-links-delete", 60);
  if (!gate.ok) return gate.response;
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Valid link id required" }, { status: 400 });
  }
  const admin = createSupabaseAdminClient();
  await admin
    .from("scheduling_links")
    .delete()
    .eq("id", id)
    .eq("user_id", gate.value.ctx.userId);
  return noStoreJson({ deleted: true });
}
