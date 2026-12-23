import { NextResponse } from "next/server";
import { z } from "zod";
import { Resend } from "resend";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import { getPortalConfig } from "@/lib/admin/portal-config";
import type { Database, Json } from "@/types/database";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import { escapeCsvCell, sanitizeSearchTerm } from "@/lib/security/query";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "enquiries.read",
  });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const status = url.searchParams.get("status")?.trim() || "";
  const q = sanitizeSearchTerm(url.searchParams.get("q"));
  const dateFrom = url.searchParams.get("from")?.trim() || "";
  const dateTo = url.searchParams.get("to")?.trim() || "";
  const format = url.searchParams.get("format")?.trim() || "";
  if (dateFrom && Number.isNaN(Date.parse(dateFrom))) {
    return noStoreJson({ error: "Invalid 'from' date" }, { status: 400 });
  }
  if (dateTo && Number.isNaN(Date.parse(dateTo))) {
    return noStoreJson({ error: "Invalid 'to' date" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("enquiries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(250);

  if (status && status !== "all") {
    query = query.eq(
      "status",
      status as Database["public"]["Tables"]["enquiries"]["Row"]["status"]
    );
  } else if (!status) {
    query = query.is("deleted_at", null);
  }
  if (dateFrom) query = query.gte("created_at", dateFrom);
  if (dateTo) query = query.lte("created_at", dateTo);
  if (q) {
    query = query.or(
      `name.ilike.%${q}%,email.ilike.%${q}%,subject.ilike.%${q}%,message.ilike.%${q}%`
    );
  }

  const { data: enquiries, error } = await query;
  if (error) return noStoreJson({ error: error.message }, { status: 500 });

  if (format === "csv") {
    const headers = [
      "ID",
      "Name",
      "Email",
      "Subject",
      "Message",
      "Status",
      "SpamScore",
      "SourcePage",
      "CreatedAt",
    ];
    const rows = (enquiries ?? []).map((e) =>
      [
        e.id,
        e.name,
        e.email,
        e.subject,
        e.message,
        e.status,
        e.spam_score,
        e.source_page ?? "",
        e.created_at,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="innet-enquiries.csv"',
        "Cache-Control": "no-store",
      },
    });
  }

  const ids = (enquiries ?? []).map((e) => e.id);
  const repliesByEnquiry: Record<string, unknown[]> = {};
  if (ids.length > 0) {
    const { data: replies } = await admin
      .from("enquiry_replies")
      .select("*")
      .in("enquiry_id", ids)
      .order("created_at", { ascending: true });
    for (const r of replies ?? []) {
      const list = repliesByEnquiry[r.enquiry_id] ?? [];
      list.push(r);
      repliesByEnquiry[r.enquiry_id] = list;
    }
  }

  return noStoreJson({
    enquiries: (enquiries ?? []).map((e) => ({
      ...e,
      replies: repliesByEnquiry[e.id] ?? [],
    })),
  });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "enquiries.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 32_768);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      id: z.string().uuid(),
      status: z
        .enum(["new", "read", "in_progress", "replied", "resolved", "spam", "deleted"])
        .optional(),
      assigned_admin_id: z.string().uuid().nullable().optional(),
      add_note: z.string().trim().min(1).max(2000).optional(),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid enquiry update" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("enquiries")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (!existing) return noStoreJson({ error: "Enquiry not found" }, { status: 404 });

  const notes = Array.isArray(existing.internal_notes)
    ? [...(existing.internal_notes as Array<Record<string, unknown>>)]
    : [];

  if (parsed.data.add_note) {
    notes.push({
      id: crypto.randomUUID(),
      adminLoginId: gate.admin.loginId,
      note: parsed.data.add_note,
      createdAt: new Date().toISOString(),
    });
  }

  const updatePatch: Database["public"]["Tables"]["enquiries"]["Update"] = {
    internal_notes: notes as Json,
  };
  if (parsed.data.status) {
    updatePatch.status = parsed.data.status;
    updatePatch.deleted_at =
      parsed.data.status === "deleted" ? new Date().toISOString() : null;
  }
  if (parsed.data.assigned_admin_id !== undefined) {
    updatePatch.assigned_admin_id = parsed.data.assigned_admin_id;
  }

  const { data, error } = await admin
    .from("enquiries")
    .update(updatePatch)
    .eq("id", parsed.data.id)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "enquiry.update",
    module: "enquiries",
    targetType: "enquiries",
    targetId: data.id,
    after: { status: data.status, assigned_admin_id: data.assigned_admin_id },
  });

  return noStoreJson({ enquiry: data });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "enquiries.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 32_768);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      enquiry_id: z.string().uuid(),
      body: z.string().trim().min(1).max(10_000),
      send_email: z.boolean().optional().default(true),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Reply body is required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: enquiry } = await admin
    .from("enquiries")
    .select("*")
    .eq("id", parsed.data.enquiry_id)
    .maybeSingle();

  if (!enquiry) return noStoreJson({ error: "Enquiry not found" }, { status: 404 });

  let sentViaEmail = false;
  let emailDeliveryFailed = false;
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (parsed.data.send_email && resendKey) {
    try {
      const cfg = await getPortalConfig();
      const resend = new Resend(resendKey);
      const fromEmail =
        cfg.formsEmail.fromEmail ||
        process.env.RESEND_FROM_EMAIL?.trim() ||
        "onboarding@resend.dev";
      const sendResult = await resend.emails.send({
        from: `${cfg.formsEmail.fromName || "IN NET Calendar"} <${fromEmail}>`,
        to: enquiry.email,
        subject: `Re: ${enquiry.subject}`,
        text: parsed.data.body,
      });
      if (sendResult.error) {
        emailDeliveryFailed = true;
        sentViaEmail = false;
      } else {
        sentViaEmail = true;
      }
    } catch {
      emailDeliveryFailed = true;
      sentViaEmail = false;
    }
  }

  const { data: reply, error } = await admin
    .from("enquiry_replies")
    .insert({
      enquiry_id: enquiry.id,
      admin_user_id: gate.admin.adminUserId,
      body: parsed.data.body,
      sent_via_email: sentViaEmail,
    })
    .select("*")
    .single();

  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await admin
    .from("enquiries")
    .update({ status: "replied" })
    .eq("id", enquiry.id);

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "enquiry.reply",
    module: "enquiries",
    targetType: "enquiries",
    targetId: enquiry.id,
    after: { sentViaEmail },
  });

  return noStoreJson(
    {
      reply,
      sentViaEmail,
      ...(emailDeliveryFailed ? { emailDeliveryFailed: true } : {}),
    },
    { status: 201 }
  );
}
