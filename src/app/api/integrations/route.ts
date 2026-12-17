import { getProviderCatalog, getSiteUrl } from "@/lib/integrations/catalog";
import { decryptJson } from "@/lib/integrations/crypto";
import {
  loadHubState,
  sanitizeConnection,
  sanitizeProject,
} from "@/lib/integrations/store";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanSession,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const auth = await requireHumanSession("integrations:read", 120);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const origin = getSiteUrl(new URL(request.url).origin);
    const state = await loadHubState(db, ctx.userId);

    const projects = state.projects.map((project) =>
      sanitizeProject(
        project,
        ctx.userId,
        origin,
        decryptJson<{ token?: string }>(project.inbound_token_enc)?.token ?? null
      )
    );

    return noStoreJson({
      siteUrl: origin,
      providers: getProviderCatalog(origin),
      connections: state.connections.map(sanitizeConnection),
      projects,
      activity: state.activity,
      updated_at: state.updated_at,
    });
  } catch (err) {
    return handleOperationError(err, "Failed to load integrations.");
  }
}
