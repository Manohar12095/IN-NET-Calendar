import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import { requireHumanSession } from "@/lib/security/route-helper";

function parseIcsDateToIso(raw: string): { iso: string; allDay: boolean } | null {
  const cleaned = raw.trim();
  const dateOnly = cleaned.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    return {
      iso: `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}T00:00:00.000Z`,
      allDay: true,
    };
  }
  const dtMatch = cleaned.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/
  );
  if (dtMatch) {
    const base = `${dtMatch[1]}-${dtMatch[2]}-${dtMatch[3]}T${dtMatch[4]}:${dtMatch[5]}:${dtMatch[6]}Z`;
    const dt = new Date(base);
    if (!Number.isNaN(dt.getTime())) {
      return { iso: dt.toISOString(), allDay: false };
    }
  }
  return null;
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("ics-import", 20);
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 262_144);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    icsContent: z.string().min(20).max(250_000),
    calendar_id: z.string().uuid().nullable().optional(),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Invalid ICS file payload" }, { status: 400 });

  // Unfold RFC 5545 folded lines
  const unfolded = parsed.data.icsContent.replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1);
  const toInsert: Array<{
    user_id: string;
    calendar_id: string | null;
    title: string;
    description: string | null;
    location: string | null;
    start_at: string;
    end_at: string | null;
    all_day: boolean;
    rrule: string | null;
    source_provider: string;
  }> = [];

  for (const blk of blocks.slice(0, 100)) {
    const lines = blk.split(/\r?\n/);
    let summary = "";
    let desc = "";
    let loc = "";
    let dtStart = "";
    let dtEnd = "";
    let rrule = "";

    for (const line of lines) {
      if (line.startsWith("END:VEVENT")) break;
      const colonIdx = line.indexOf(":");
      if (colonIdx <= 0) continue;
      const key = line.slice(0, colonIdx).split(";")[0]!.toUpperCase();
      const val = line.slice(colonIdx + 1).replace(/\\n/g, "\n").replace(/\\,/g, ",").trim();
      if (key === "SUMMARY") summary = val;
      else if (key === "DESCRIPTION") desc = val;
      else if (key === "LOCATION") loc = val;
      else if (key === "DTSTART") dtStart = val;
      else if (key === "DTEND") dtEnd = val;
      else if (key === "RRULE") rrule = val;
    }

    const startParsed = parseIcsDateToIso(dtStart);
    if (!summary || !startParsed) continue;
    const endParsed = dtEnd ? parseIcsDateToIso(dtEnd) : null;

    toInsert.push({
      user_id: gate.value.ctx.userId,
      calendar_id: parsed.data.calendar_id ?? null,
      title: summary.slice(0, 200),
      description: desc ? desc.slice(0, 4000) : null,
      location: loc ? loc.slice(0, 300) : null,
      start_at: startParsed.iso,
      end_at: endParsed?.iso ?? null,
      all_day: startParsed.allDay,
      rrule: rrule || null,
      source_provider: "ics_import",
    });
  }

  if (toInsert.length === 0) {
    return noStoreJson({ error: "No valid VEVENT entries found in ICS" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("events").insert(toInsert);
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  return noStoreJson({ importedCount: toInsert.length }, { status: 201 });
}
