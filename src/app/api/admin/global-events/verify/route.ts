import { z } from "zod";
import { requireAdminApiAccess } from "@/lib/admin/auth";
import {
  resolveDateClaim,
  verifyCountryHolidaysViaAdapter,
} from "@/lib/global-calendar/verification";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "global_calendar.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.discriminatedUnion("action", [
    z.object({
      action: z.literal("check_country"),
      countryCode: z.string().trim().min(2).max(4).toUpperCase(),
      year: z.number().int().min(2024).max(2035),
    }),
    z.object({
      action: z.literal("resolve_claim"),
      claimId: z.string().uuid(),
      accept: z.boolean(),
      resolutionNote: z.string().trim().min(2).max(500),
    }),
  ]);

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid verification action" }, { status: 400 });
  }

  if (parsed.data.action === "check_country") {
    const res = await verifyCountryHolidaysViaAdapter({
      countryCode: parsed.data.countryCode,
      year: parsed.data.year,
    });
    return noStoreJson(res);
  }

  const out = await resolveDateClaim({
    claimId: parsed.data.claimId,
    accept: parsed.data.accept,
    resolutionNote: parsed.data.resolutionNote,
    adminUserId: gate.admin.adminUserId,
  });
  return noStoreJson(out);
}
