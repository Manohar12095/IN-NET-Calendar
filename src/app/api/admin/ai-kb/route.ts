import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import {
  getPortalConfig,
  invalidatePortalConfigCache,
} from "@/lib/admin/portal-config";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { Database, Json } from "@/types/database";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "ai.manage",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const [config, kbRes, unansweredRes] = await Promise.all([
    getPortalConfig({ bypassCache: true }),
    admin.from("ai_knowledge_base").select("*").order("updated_at", { ascending: false }).limit(200),
    admin.from("ai_unanswered_questions").select("*").order("created_at", { ascending: false }).limit(100),
  ]);

  return noStoreJson({
    aiConfig: config.aiConfig,
    knowledgeBase: kbRes.data ?? [],
    unansweredQuestions: unansweredRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "ai.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 65_536);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.discriminatedUnion("action", [
    z.object({
      action: z.literal("create_kb"),
      title: z.string().trim().min(2).max(200),
      question_pattern: z.string().trim().max(400).nullable().optional(),
      answer_en: z.string().trim().min(2).max(5000),
      answer_ta: z.string().trim().max(5000).nullable().optional(),
      tags: z.array(z.string().trim()).optional().default([]),
    }),
    z.object({
      action: z.literal("promote_unanswered"),
      unanswered_id: z.string().uuid(),
      title: z.string().trim().min(2).max(200),
      answer_en: z.string().trim().min(2).max(5000),
      answer_ta: z.string().trim().max(5000).nullable().optional(),
      tags: z.array(z.string().trim()).optional().default([]),
    }),
  ]);

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid AI knowledge base payload" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const payload = parsed.data;

  if (payload.action === "create_kb") {
    const { data, error } = await admin
      .from("ai_knowledge_base")
      .insert({
        title: payload.title,
        question_pattern: payload.question_pattern ?? null,
        answer_en: payload.answer_en,
        answer_ta: payload.answer_ta ?? null,
        tags: payload.tags,
        is_active: true,
        source_admin_id: gate.admin.adminUserId,
      })
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "ai.kb.create",
      module: "ai",
      targetId: data.id,
    });
    return noStoreJson({ entry: data }, { status: 201 });
  }

  const { data: uq } = await admin
    .from("ai_unanswered_questions")
    .select("*")
    .eq("id", payload.unanswered_id)
    .maybeSingle();
  if (!uq) return noStoreJson({ error: "Unanswered question not found" }, { status: 404 });

  const { data: kbEntry, error } = await admin
    .from("ai_knowledge_base")
    .insert({
      title: payload.title,
      question_pattern: uq.question,
      answer_en: payload.answer_en,
      answer_ta: payload.answer_ta ?? null,
      tags: payload.tags,
      is_active: true,
      source_admin_id: gate.admin.adminUserId,
    })
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await admin
    .from("ai_unanswered_questions")
    .update({
      status: "added_to_kb",
      kb_entry_id: kbEntry.id,
      reviewed_by_admin_id: gate.admin.adminUserId,
    })
    .eq("id", uq.id);

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "ai.unanswered.promote_to_kb",
    module: "ai",
    targetId: kbEntry.id,
    after: { questionId: uq.id },
  });

  return noStoreJson({ entry: kbEntry }, { status: 201 });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "ai.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 32_768);
  if (!bodyRes.ok) return bodyRes.response;

  const raw = bodyRes.data as Record<string, unknown>;
  const admin = createSupabaseAdminClient();

  if (raw?.target === "ai_config") {
    const current = await getPortalConfig({ bypassCache: true });
    const nextAi = {
      ...current.aiConfig,
      ...(typeof raw.aiConfig === "object" && raw.aiConfig ? raw.aiConfig : {}),
    };
    const { error } = await admin
      .from("system_settings")
      .update({ ai_config: nextAi as unknown as Json })
      .eq("key", "default");
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    invalidatePortalConfigCache();
    return noStoreJson({ aiConfig: nextAi });
  }

  if (raw?.target === "unanswered" && typeof raw.id === "string") {
    const { data, error } = await admin
      .from("ai_unanswered_questions")
      .update({
        status: raw.status as "unresolved" | "reviewed" | "answered" | "added_to_kb",
        reviewed_by_admin_id: gate.admin.adminUserId,
      })
      .eq("id", raw.id)
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ item: data });
  }

  if (typeof raw?.id !== "string") {
    return noStoreJson({ error: "KB id required" }, { status: 400 });
  }

  const patch: Database["public"]["Tables"]["ai_knowledge_base"]["Update"] = {};
  if (typeof raw.title === "string") patch.title = raw.title;
  if (typeof raw.question_pattern === "string" || raw.question_pattern === null) {
    patch.question_pattern = raw.question_pattern;
  }
  if (typeof raw.answer_en === "string") patch.answer_en = raw.answer_en;
  if (typeof raw.answer_ta === "string" || raw.answer_ta === null) {
    patch.answer_ta = raw.answer_ta;
  }
  if (typeof raw.is_active === "boolean") patch.is_active = raw.is_active;

  const { data, error } = await admin
    .from("ai_knowledge_base")
    .update(patch)
    .eq("id", raw.id)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });
  return noStoreJson({ entry: data });
}

export async function DELETE(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "ai.manage",
    mutation: true,
    expectJsonBody: false,
  });
  if (!gate.ok) return gate.response;

  const id = new URL(request.url).searchParams.get("id");
  if (!id || !z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Valid UUID id required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("ai_knowledge_base").delete().eq("id", id);
  if (error) return noStoreJson({ error: error.message }, { status: 400 });
  return noStoreJson({ deleted: true });
}
