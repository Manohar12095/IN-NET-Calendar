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
  const gate = await requireHumanSession("templates-read", 90);
  if (!gate.ok) return gate.response;
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("event_templates")
    .select("*")
    .eq("user_id", gate.value.ctx.userId)
    .order("created_at", { ascending: false });
  return noStoreJson({ templates: data ?? [] });
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;
  const gate = await requireHumanSession("templates-write", 60);
  if (!gate.ok) return gate.response;
  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    name: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullable().optional(),
    duration_minutes: z.number().int().min(5).max(1440).default(60),
    location: z.string().trim().max(200).nullable().optional(),
    meeting_link: z.string().trim().max(400).nullable().optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
    availability: z.enum(["busy", "free", "tentative", "out_of_office"]).default("busy"),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Invalid template" }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("event_templates")
    .insert({ user_id: gate.value.ctx.userId, ...parsed.data })
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });
  return noStoreJson({ template: data }, { status: 201 });
}

export async function DELETE(request: Request) {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;
  const gate = await requireHumanSession("templates-delete", 60);
  if (!gate.ok) return gate.response;
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Valid template id required" }, { status: 400 });
  }
  const admin = createSupabaseAdminClient();
  await admin
    .from("event_templates")
    .delete()
    .eq("id", id)
    .eq("user_id", gate.value.ctx.userId);
  return noStoreJson({ deleted: true });
}
