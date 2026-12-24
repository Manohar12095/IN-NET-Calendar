import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import { hasPermission } from "@/lib/admin/permissions";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApiAccess({ request, permission: "users.read" });
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Invalid user ID" }, { status: 400 });
  }

  const url = new URL(request.url);
  const activityType = url.searchParams.get("activityType")?.trim() || "";
  const device = url.searchParams.get("device")?.trim() || "";
  const from = url.searchParams.get("from")?.trim() || "";
  const to = url.searchParams.get("to")?.trim() || "";

  const admin = createSupabaseAdminClient();
  const [
    profileRes,
    settingsRes,
    locPrefRes,
    locHistRes,
    savedLocRes,
    calPrefRes,
    activityRes,
    loginHistRes,
    sessionsRes,
    consentsRes,
    eventsCountRes,
    tasksCountRes,
    remindersCountRes,
    extCalConnRes,
  ] = await Promise.all([
    admin.from("profiles").select("*").eq("id", id).maybeSingle(),
    admin.from("settings").select("theme, week_start, time_format, default_view, density, accent_color, reduced_motion, ai_auto_apply").eq("user_id", id).maybeSingle(),
    admin.from("user_location_preferences").select("*").eq("user_id", id).maybeSingle(),
    admin.from("user_location_history").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
    admin.from("user_saved_locations").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    admin.from("user_calendar_preferences").select("*").eq("user_id", id).maybeSingle(),
    (() => {
      let q = admin
        .from("user_activity_logs")
        .select("*")
        .eq("user_id", id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (activityType) q = q.eq("activity_type", activityType);
      if (device) q = q.ilike("device_label", `%${device}%`);
      if (from) q = q.gte("created_at", from);
      if (to) q = q.lte("created_at", to);
      return q;
    })(),
    admin.from("user_login_history").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
    admin.from("user_device_sessions").select("*").eq("user_id", id).order("last_active_at", { ascending: false }).limit(30),
    admin.from("consent_records").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
    admin.from("events").select("id", { count: "exact", head: true }).eq("user_id", id).is("deleted_at", null),
    admin.from("tasks").select("id", { count: "exact", head: true }).eq("user_id", id).is("deleted_at", null),
    admin.from("reminders").select("id", { count: "exact", head: true }).eq("user_id", id).is("deleted_at", null),
    admin.from("external_calendar_connections").select("id, provider, account_email, display_name, status, last_sync_at, last_success_at").eq("user_id", id),
  ]);

  if (!profileRes.data) {
    return noStoreJson({ error: "User not found" }, { status: 404 });
  }

  let authUserMeta: {
    email: string | null;
    emailVerified: boolean;
    providers: string[];
    createdAt: string | null;
    lastSignInAt: string | null;
    termsAcceptance: {
      accepted: boolean;
      acceptedAt: string | null;
      termsVersion: string | null;
      privacyVersion: string | null;
    };
  } = {
    email: null,
    emailVerified: false,
    providers: [profileRes.data.signup_source ?? "email"],
    createdAt: profileRes.data.created_at,
    lastSignInAt: profileRes.data.last_login_at ?? null,
    termsAcceptance: {
      accepted: false,
      acceptedAt: null,
      termsVersion: null,
      privacyVersion: null,
    },
  };

  try {
    const authRes = await admin.auth.admin.getUserById(id);
    const u = authRes.data?.user;
    if (u) {
      const userMeta =
        u.user_metadata &&
        typeof u.user_metadata === "object" &&
        !Array.isArray(u.user_metadata)
          ? (u.user_metadata as Record<string, unknown>)
          : {};
      authUserMeta = {
        email: u.email ?? null,
        emailVerified: Boolean(u.email_confirmed_at),
        providers: Array.isArray(u.app_metadata?.providers)
          ? (u.app_metadata.providers as string[])
          : [String(u.app_metadata?.provider ?? "email")],
        createdAt: u.created_at ?? profileRes.data.created_at,
        lastSignInAt: u.last_sign_in_at ?? profileRes.data.last_login_at ?? null,
        termsAcceptance: {
          accepted: userMeta.terms_accepted === true,
          acceptedAt:
            typeof userMeta.terms_accepted_at === "string"
              ? userMeta.terms_accepted_at
              : null,
          termsVersion:
            typeof userMeta.terms_version === "string"
              ? userMeta.terms_version
              : null,
          privacyVersion:
            typeof userMeta.privacy_version === "string"
              ? userMeta.privacy_version
              : null,
        },
      };
    }
  } catch {
    // Non-fatal
  }

  // Safely summarize connected integration hub without leaking any OAuth/bot tokens
  const hubRaw =
    settingsRes.data?.ai_auto_apply &&
    typeof settingsRes.data.ai_auto_apply === "object" &&
    !Array.isArray(settingsRes.data.ai_auto_apply)
      ? ((settingsRes.data.ai_auto_apply as Record<string, unknown>).__integrationHub as Record<string, unknown> | undefined)
      : undefined;

  const connectedIntegrationNames: Array<{ id: string; connected: boolean }> = [];
  if (hubRaw && typeof hubRaw === "object") {
    for (const [k, v] of Object.entries(hubRaw)) {
      const enabled = Boolean(
        v && typeof v === "object" && ((v as Record<string, unknown>).enabled ?? (v as Record<string, unknown>).connected)
      );
      if (enabled) connectedIntegrationNames.push({ id: k, connected: true });
    }
  }

  return noStoreJson({
    profile: profileRes.data,
    auth: authUserMeta,
    fieldProvenance: {
      name: "user_provided",
      username: "user_provided",
      timezone: "user_provided",
      language: "user_provided",
      country_state_district_city:
        locPrefRes.data?.source_kind === "ip_coarse"
          ? "system_inferred"
          : "user_provided",
      approx_network_location: "system_inferred",
      account_status: "system_inferred",
      last_login_at: "system_inferred",
      last_active_at: "system_inferred",
    },
    calendarPreferences: {
      ...(settingsRes.data ? { ...settingsRes.data, ai_auto_apply: undefined } : {}),
      layers: calPrefRes.data ?? null,
    },
    location: {
      preferences: locPrefRes.data ?? null,
      history: locHistRes.data ?? [],
      savedLocations: savedLocRes.data ?? [],
    },
    counts: {
      personalEvents: eventsCountRes.count ?? 0,
      tasks: tasksCountRes.count ?? 0,
      reminders: remindersCountRes.count ?? 0,
    },
    integrations: {
      externalCalendars: extCalConnRes.data ?? [],
      messagingHub: connectedIntegrationNames,
    },
    activity: activityRes.data ?? [],
    loginHistory: loginHistRes.data ?? [],
    deviceSessions: sessionsRes.data ?? [],
    consents: consentsRes.data ?? [],
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApiAccess({
    request,
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Invalid user ID" }, { status: 400 });
  }

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.discriminatedUnion("action", [
    z.object({
      action: z.literal("suspend"),
      reason: z.string().trim().min(3).max(500),
    }),
    z.object({
      action: z.literal("restore"),
      reason: z.string().trim().max(500).optional(),
    }),
    z.object({
      action: z.literal("revoke_sessions"),
      sessionId: z.string().uuid().optional(),
    }),
    z.object({
      action: z.literal("support_inspect"),
      scope: z.enum([
        "calendar_events",
        "tasks",
        "ai_conversations",
        "profile_diagnostics",
      ]),
      reason_code: z.string().trim().min(6).max(200),
      notes: z.string().trim().max(500).optional(),
    }),
  ]);

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const action = parsed.data.action;

  if (action === "suspend" || action === "restore") {
    if (!hasPermission(gate.admin.role, gate.admin.permissions, "users.suspend")) {
      return noStoreJson({ error: "Forbidden: requires users.suspend permission" }, { status: 403 });
    }
    const isSuspend = action === "suspend";
    const { data, error } = await admin
      .from("profiles")
      .update({
        account_status: isSuspend ? "suspended" : "active",
        suspended_at: isSuspend ? new Date().toISOString() : null,
        suspension_reason: isSuspend ? parsed.data.reason : null,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });

    try {
      await admin.auth.admin.updateUserById(id, {
        ban_duration: isSuspend ? "87600h" : "none",
      });
    } catch {
      // Non-fatal
    }

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: isSuspend ? "user.suspend" : "user.restore",
      module: "users",
      targetType: "profiles",
      targetId: id,
      reason: parsed.data.reason ?? null,
    });

    return noStoreJson({ profile: data });
  }

  if (action === "revoke_sessions") {
    if (!hasPermission(gate.admin.role, gate.admin.permissions, "security.manage")) {
      return noStoreJson({ error: "Forbidden: requires security.manage permission" }, { status: 403 });
    }
    let query = admin
      .from("user_device_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("user_id", id);
    if (parsed.data.sessionId) {
      query = query.eq("id", parsed.data.sessionId);
    }
    await query;

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "user.sessions.revoke",
      module: "security",
      targetId: id,
    });

    return noStoreJson({ revoked: true });
  }

  // action === "support_inspect"
  if (
    !hasPermission(gate.admin.role, gate.admin.permissions, "users.support_access")
  ) {
    return noStoreJson(
      { error: "Forbidden: requires users.support_access permission" },
      { status: 403 }
    );
  }

  await admin.from("admin_support_access_logs").insert({
    admin_user_id: gate.admin.adminUserId,
    target_user_id: id,
    scope: parsed.data.scope,
    reason_code: parsed.data.reason_code,
    notes: parsed.data.notes ?? null,
  });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: `user.support_inspect.${parsed.data.scope}`,
    module: "users",
    targetId: id,
    reason: parsed.data.reason_code,
  });

  if (parsed.data.scope === "calendar_events") {
    const { data } = await admin
      .from("events")
      .select("id, title, start_at, end_at, all_day, timezone, source_provider")
      .eq("user_id", id)
      .is("deleted_at", null)
      .order("start_at", { ascending: false })
      .limit(25);
    return noStoreJson({ scope: parsed.data.scope, records: data ?? [] });
  }
  if (parsed.data.scope === "tasks") {
    const { data } = await admin
      .from("tasks")
      .select("id, title, status, urgency, due_at")
      .eq("user_id", id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(25);
    return noStoreJson({ scope: parsed.data.scope, records: data ?? [] });
  }
  if (parsed.data.scope === "ai_conversations") {
    const { data } = await admin
      .from("ai_conversations")
      .select("id, title, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(20);
    return noStoreJson({ scope: parsed.data.scope, records: data ?? [] });
  }

  const { data: reminders } = await admin
    .from("reminders")
    .select("id, status, channel, remind_at")
    .eq("user_id", id)
    .is("deleted_at", null)
    .limit(25);
  return noStoreJson({ scope: parsed.data.scope, records: reminders ?? [] });
}
