import { getServiceHealth } from "@/lib/health/status";
import { noStoreJson } from "@/lib/security/request-guard";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const health = await getServiceHealth();
  return noStoreJson(health, { status: health.ok ? 200 : 503 });
}
