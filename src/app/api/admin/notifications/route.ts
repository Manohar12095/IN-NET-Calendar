import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { Json } from "@/types/database";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "notifications.manage",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("application_announcements")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return noStoreJson({ error: error.message }, { status: 500 });

  return noStoreJson({ announcements: data ?? [] });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "notifications.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 32_768);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      title: z.string().trim().min(2).max(200),
      body: z.string().trim().min(2).max(4000),
      announcement_type: z.enum([
        "global",
        "country",
        "state",
        "district",
        "festival",
        "holiday",
        "maintenance",
        "emergency",
      ]),
      audience_filter: z
        .object({
          country_code: z.string().trim().max(8).optional(),
          state_code: z.string().trim().max(32).optional(),
          district_name: z.string().trim().max(120).optional(),
        })
        .optional()
        .default({}),
      channels: z.array(z.enum(["in_app", "email", "push"])).min(1).default(["in_app"]),
      send_immediately: z.boolean().optional().default(true),
      scheduled_at: z.string().datetime({ offset: true }).nullable().optional(),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = createSupabaseAdminClient();
  let deliveredCount = 0;

  if (input.send_immediately && input.channels.includes("in_app")) {
    let targetQuery = admin
      .from("profiles")
      .select("id")
      .eq("account_status", "active")
      .limit(1000);

    if (input.audience_filter.country_code) {
      targetQuery = targetQuery.eq(
        "country_code",
        input.audience_filter.country_code.toUpperCase()
      );
    }
    if (input.audience_filter.state_code) {
      targetQuery = targetQuery.eq("state_code", input.audience_filter.state_code);
    }
    if (input.audience_filter.district_name) {
      targetQuery = targetQuery.ilike(
        "district_name",
        `%${input.audience_filter.district_name}%`
      );
    }

    const { data: targets } = await targetQuery;
    const candidateIds = (targets ?? []).map((u) => u.id);

    // Exclude users who explicitly opted out of announcement consent (unless emergency/maintenance)
    const optedOut = new Set<string>();
    if (
      input.announcement_type !== "emergency" &&
      input.announcement_type !== "maintenance" &&
      candidateIds.length > 0
    ) {
      const { data: consents } = await admin
        .from("consent_records")
        .select("user_id, granted, created_at")
        .eq("consent_type", "announcements")
        .in("user_id", candidateIds)
        .order("created_at", { ascending: false });
      const seen = new Set<string>();
      for (const c of consents ?? []) {
        if (!c.user_id || seen.has(c.user_id)) continue;
        seen.add(c.user_id);
        if (!c.granted) optedOut.add(c.user_id);
      }
    }

    const recipients = candidateIds.filter((uid) => !optedOut.has(uid));
    if (recipients.length > 0) {
      await admin.from("notifications").insert(
        recipients.map((uid) => ({
          user_id: uid,
          title: input.title,
          body: input.body,
          type: `announcement_${input.announcement_type}`,
          metadata: {
            announcement_type: input.announcement_type,
            audience: input.audience_filter,
          } as Json,
        }))
      );
      deliveredCount = recipients.length;
    }
  }

  const { data: announcement, error } = await admin
    .from("application_announcements")
    .insert({
      title: input.title,
      body: input.body,
      announcement_type: input.announcement_type,
      audience_filter: input.audience_filter as Json,
      channels: input.channels,
      status: input.send_immediately ? "sent" : input.scheduled_at ? "scheduled" : "draft",
      scheduled_at: input.scheduled_at ?? null,
      sent_at: input.send_immediately ? new Date().toISOString() : null,
      delivered_count: deliveredCount,
      created_by_admin_id: gate.admin.adminUserId,
    })
    .select("*")
    .single();

  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "announcement.create",
    module: "notifications",
    targetId: announcement.id,
    after: {
      type: input.announcement_type,
      status: announcement.status,
      deliveredCount,
    },
  });

  return noStoreJson({ announcement }, { status: 201 });
}
