import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { executeProjectAction } from "@/lib/integrations/inbound-actions";
import {
  appendActivity,
  findProjectByInboundToken,
  loadHubState,
} from "@/lib/integrations/store";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import {
  getClientIp,
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ userId: string; token: string }>;
}

/**
 * Public inbound webhook for connected projects.
 * URL: /api/inbound/<userId>/<inbound_token>
 *
 * Accepts structured actions ({ action: "create_task", ... }) or natural
 * language ({ text: "Pay rent tomorrow at 9am" }). The token is stored hashed
 * and can be rotated/revoked from Integrations at any time.
 */
export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`inbound:${ip}`, 240, 60_000);
  if (!rate.allowed) {
    return noStoreJson(
      { error: "Rate limit exceeded" },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  try {
    const { userId, token } = await context.params;
    if (
      !z.string().uuid().safeParse(userId).success ||
      !token ||
      token.length < 16 ||
      token.length > 160
    ) {
      return noStoreJson({ error: "Not found" }, { status: 404 });
    }

    const bodyRes = await parseJsonBodyWithLimit(request, 256 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const admin = createSupabaseAdminClient();
    const state = await loadHubState(admin, userId);
    const project = findProjectByInboundToken({ state, rawToken: token });
    if (!project) {
      return noStoreJson({ error: "Invalid inbound token" }, { status: 401 });
    }

    const outcome = await executeProjectAction({
      db: admin,
      userId,
      project,
      payload: bodyRes.data,
    });

    const payload = bodyRes.data as Record<string, unknown>;
    const actionName =
      typeof payload.action === "string"
        ? payload.action
        : typeof payload.text === "string" || typeof payload.message === "string"
          ? "text"
          : "unknown";

    await appendActivity(admin, userId, {
      type: "inbound",
      provider: project.name,
      summary: `Inbound: ${actionName.slice(0, 40)}`,
      detail:
        outcome.status < 300
          ? `HTTP ${outcome.status}`
          : String(outcome.body.error ?? "Failed").slice(0, 500),
      status: outcome.status < 300 ? "ok" : "error",
    });

    return noStoreJson(outcome.body, { status: outcome.status });
  } catch (error) {
    console.error("Inbound project webhook error:", error);
    return noStoreJson(
      { ok: false, error: "Failed to process inbound request" },
      { status: 500 }
    );
  }
}
