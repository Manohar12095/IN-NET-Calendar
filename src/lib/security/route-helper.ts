import { ZodError } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActorContext, PlanningDb } from "@/lib/planning-operations";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import {
  DEFAULT_MAX_JSON_BYTES,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";

export interface HumanRouteContext {
  db: PlanningDb;
  ctx: ActorContext;
}

export async function requireHumanSession(
  rateKeyPrefix?: string,
  limit = 120
): Promise<
  { ok: true; value: HumanRouteContext } | { ok: false; response: Response }
> {
  const db = await createSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();

  if (!user) {
    return {
      ok: false,
      response: noStoreJson({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (rateKeyPrefix) {
    const rate = await checkRateLimit(
      `${rateKeyPrefix}:${user.id}`,
      limit,
      60_000
    );
    if (!rate.allowed) {
      return {
        ok: false,
        response: noStoreJson(
          { error: "Rate limit exceeded. Please wait a moment." },
          {
            status: 429,
            headers: { "Retry-After": String(rate.retryAfterSeconds) },
          }
        ),
      };
    }
  }

  return {
    ok: true,
    value: {
      db,
      ctx: { userId: user.id, actor: "human_ui" },
    },
  };
}

export async function requireHumanJsonMutation(
  request: Request,
  rateKeyPrefix: string,
  limit = 90,
  maxBytes = DEFAULT_MAX_JSON_BYTES
): Promise<
  | { ok: true; value: HumanRouteContext & { body: unknown } }
  | { ok: false; response: Response }
> {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck;

  const session = await requireHumanSession(rateKeyPrefix, limit);
  if (!session.ok) return session;

  const bodyRes = await parseJsonBodyWithLimit(request, maxBytes);
  if (!bodyRes.ok) return bodyRes;

  return {
    ok: true,
    value: {
      ...session.value,
      body: bodyRes.data,
    },
  };
}

export function handleOperationError(err: unknown, fallbackMessage: string): Response {
  if (err instanceof ZodError) {
    return noStoreJson(
      { error: "Validation failed", details: err.flatten() },
      { status: 400 }
    );
  }
  const msg = err instanceof Error ? err.message : "";
  if (msg.toLowerCase().includes("not found")) {
    return noStoreJson({ error: msg }, { status: 404 });
  }
  if (
    msg.toLowerCase().includes("30-day") ||
    msg.toLowerCase().includes("invalid") ||
    msg.toLowerCase().includes("must")
  ) {
    return noStoreJson({ error: msg }, { status: 400 });
  }
  console.error(fallbackMessage, err);
  return noStoreJson({ error: fallbackMessage }, { status: 500 });
}
