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
import { parseBoundedInt, sanitizeSearchTerm } from "@/lib/security/query";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({ request, permission: "users.read" });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const q = sanitizeSearchTerm(url.searchParams.get("q"));
  const status = url.searchParams.get("status")?.trim() || "";
  const country = url.searchParams.get("country")?.trim() || "";
  const page = parseBoundedInt(url.searchParams.get("page"), {
    fallback: 1,
    min: 1,
    max: 100_000,
  });
  const pageSize = parseBoundedInt(url.searchParams.get("limit"), {
    fallback: 25,
    min: 1,
    max: 100,
  });
  const from = (page - 1) * pageSize;

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("profiles")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);

  if (status && status !== "all") {
    query = query.eq(
      "account_status",
      status as "active" | "suspended" | "pending_deletion"
    );
  }
  if (country) {
    query = query.eq("country_code", country.toUpperCase());
  }
  if (q) {
    query = query.or(
      `name.ilike.%${q}%,username.ilike.%${q}%,city_name.ilike.%${q}%,district_name.ilike.%${q}%`
    );
  }

  const { data: profiles, count, error } = await query;
  if (error) return noStoreJson({ error: error.message }, { status: 500 });

  // Fetch non-sensitive email + verification status from auth.admin (never exposes secrets)
  const authUsersMap = new Map<
    string,
    {
      email: string | null;
      emailConfirmed: boolean;
      providers: string[];
      lastSignInAt: string | null;
    }
  >();
  try {
    const authList = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of authList.data?.users ?? []) {
      authUsersMap.set(u.id, {
        email: u.email ?? null,
        emailConfirmed: Boolean(u.email_confirmed_at),
        providers: Array.isArray(u.app_metadata?.providers)
          ? (u.app_metadata.providers as string[])
          : [String(u.app_metadata?.provider ?? "email")],
        lastSignInAt: u.last_sign_in_at ?? null,
      });
    }
  } catch {
    // Graceful degradation if auth admin list is unavailable
  }

  const users = (profiles ?? []).map((p) => {
    const authMeta = authUsersMap.get(p.id);
    return {
      ...p,
      email: authMeta?.email ?? null,
      email_verified: authMeta?.emailConfirmed ?? false,
      auth_providers: authMeta?.providers ?? [p.signup_source ?? "email"],
      last_sign_in_at: authMeta?.lastSignInAt ?? p.last_login_at ?? null,
    };
  });

  return noStoreJson({
    users,
    total: count ?? users.length,
    page,
    pageSize,
  });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "users.update",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      id: z.string().uuid(),
      name: z.string().trim().min(1).max(80).optional(),
      language: z.string().trim().min(2).max(12).optional(),
      timezone: z.string().trim().min(1).max(64).optional(),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid user update payload" }, { status: 400 });
  }

  const { id, ...fields } = parsed.data;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .update(fields)
    .eq("id", id)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "user.profile.update",
    module: "users",
    targetType: "profiles",
    targetId: id,
    after: fields,
  });

  return noStoreJson({ user: data });
}
