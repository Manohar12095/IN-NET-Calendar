import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

export interface ExternalVerificationResult {
  provider: string;
  configured: boolean;
  countryCode: string;
  year: number;
  claimsCreated: number;
  notes: string;
}

export const SOURCE_PRIORITY_LABELS: Record<number, string> = {
  1: "Government Gazette / Statutory Notification",
  2: "State, District or Municipal Administration",
  3: "Official Religious Institution / Recognized Authority",
  4: "Official Event Organizer",
  5: "UN, UNESCO & International Agency",
  6: "Academic Calendar Cross-Check",
  7: "Reputable Journalism",
  8: "Unverified User Submission",
};

/**
 * Optional external Holiday Verification API adapter (e.g. Calendarific).
 * Reads CALENDARIFIC_API_KEY from server env only; gracefully reports status when unconfigured.
 */
export async function verifyCountryHolidaysViaAdapter(params: {
  countryCode: string;
  year: number;
}): Promise<ExternalVerificationResult> {
  const apiKey = process.env.CALENDARIFIC_API_KEY?.trim();
  if (!apiKey) {
    return {
      provider: "calendarific",
      configured: false,
      countryCode: params.countryCode,
      year: params.year,
      claimsCreated: 0,
      notes:
        "CALENDARIFIC_API_KEY not configured. Internal deterministic calendar engine & encyclopedias remain active; add CALENDARIFIC_API_KEY in Vercel/env for external cross-checking.",
    };
  }

  const endpoint = `https://calendarific.com/api/v2/holidays?api_key=${encodeURIComponent(
    apiKey
  )}&country=${encodeURIComponent(params.countryCode)}&year=${params.year}`;

  const res = await fetch(endpoint);
  if (!res.ok) {
    return {
      provider: "calendarific",
      configured: true,
      countryCode: params.countryCode,
      year: params.year,
      claimsCreated: 0,
      notes: `Verification API responded HTTP ${res.status}`,
    };
  }

  const json = (await res.json()) as {
    response?: {
      holidays?: Array<{
        name: string;
        date?: { iso?: string };
        primary_type?: string;
      }>;
    };
  };

  const holidays = json.response?.holidays ?? [];
  const admin = createSupabaseAdminClient();
  let claimsCreated = 0;

  for (const h of holidays.slice(0, 60)) {
    const isoDate = h.date?.iso?.slice(0, 10);
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) continue;
    const { data: match } = await admin
      .from("calendar_events")
      .select("id")
      .eq("country_code", params.countryCode.toUpperCase())
      .ilike("canonical_name", `%${h.name.slice(0, 35)}%`)
      .limit(1)
      .maybeSingle();

    if (match) {
      await admin.from("event_date_claims").insert({
        event_id: match.id,
        calendar_year: params.year,
        proposed_start_date: isoDate,
        proposed_end_date: isoDate,
        source_name: `Calendarific (${h.primary_type ?? "official"})`,
        source_priority: 2,
        status: "pending",
      });
      claimsCreated += 1;
    }
  }

  return {
    provider: "calendarific",
    configured: true,
    countryCode: params.countryCode,
    year: params.year,
    claimsCreated,
    notes: `Verified ${holidays.length} holidays; created ${claimsCreated} cross-check claims for admin review.`,
  };
}

export async function resolveDateClaim(params: {
  claimId: string;
  accept: boolean;
  resolutionNote: string;
  adminUserId: string;
}) {
  const admin = createSupabaseAdminClient();
  const { data: claim } = await admin
    .from("event_date_claims")
    .select("*")
    .eq("id", params.claimId)
    .single();
  if (!claim) throw new Error("Date claim not found");

  await admin
    .from("event_date_claims")
    .update({
      status: params.accept ? "accepted" : "rejected",
      resolution_note: params.resolutionNote,
      resolved_by_admin_id: params.adminUserId,
    })
    .eq("id", claim.id);

  if (params.accept) {
    await admin.from("calendar_event_instances").upsert(
      {
        event_id: claim.event_id,
        calendar_year: claim.calendar_year,
        local_start_date: claim.proposed_start_date,
        local_end_date: claim.proposed_end_date,
        publication_status: "published",
        confirmation_status: "confirmed",
        source_for_this_year: claim.source_name,
        is_exception_override: true,
        last_verified_at: new Date().toISOString(),
      },
      { onConflict: "event_id,calendar_year,local_start_date" }
    );

    await admin.from("event_change_history").insert({
      event_id: claim.event_id,
      update_scope: "this_year",
      new_value: {
        start: claim.proposed_start_date,
        end: claim.proposed_end_date,
        source: claim.source_name,
      } as Json,
      reason: params.resolutionNote,
      admin_user_id: params.adminUserId,
    });
  }

  return { ok: true };
}
