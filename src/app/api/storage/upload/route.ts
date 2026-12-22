import { getAdminSession } from "@/lib/admin/auth";
import { getPortalConfig } from "@/lib/admin/portal-config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  noStoreJson,
  verifySameOriginRequest,
} from "@/lib/security/request-guard";

export async function POST(request: Request) {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;

  const [adminSession, config] = await Promise.all([
    getAdminSession(),
    getPortalConfig(),
  ]);

  let humanUserId: string | null = null;
  if (!adminSession) {
    const sb = await createSupabaseServerClient();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) {
      return noStoreJson({ error: "Unauthorized" }, { status: 401 });
    }
    humanUserId = user.id;
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return noStoreJson({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  const file = formData.get("file");
  const requestedBucket = String(formData.get("bucket") ?? "").trim();
  if (!(file instanceof File)) {
    return noStoreJson({ error: "No file provided" }, { status: 400 });
  }

  const maxBytes = config.securityConfig.uploadMaxBytes || 5 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    return noStoreJson(
      {
        error: `File size (${Math.round(file.size / 1024)} KB) exceeds admin limit (${Math.round(maxBytes / 1024)} KB)`,
      },
      { status: 413 }
    );
  }

  const allowedTypes = config.securityConfig.allowedMimeTypes ?? [];
  if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
    return noStoreJson(
      { error: `File MIME type '${file.type || "unknown"}' is not permitted.` },
      { status: 415 }
    );
  }

  // Only verified admins can upload into public-media; human users always go to private-attachments/<user_id>
  const bucket =
    adminSession && requestedBucket === "public-media"
      ? "public-media"
      : "private-attachments";

  const supabaseAdmin = createSupabaseAdminClient();

  if (humanUserId) {
    const quotaBytes = config.securityConfig.userStorageQuotaBytes || 100 * 1024 * 1024;
    const { data: existingFiles } = await supabaseAdmin.storage
      .from("private-attachments")
      .list(humanUserId, { limit: 1000 });
    const usedBytes = (existingFiles ?? []).reduce((sum, item) => {
      const sz =
        item.metadata && typeof item.metadata.size === "number"
          ? item.metadata.size
          : 0;
      return sum + sz;
    }, 0);
    if (usedBytes + file.size > quotaBytes) {
      return noStoreJson(
        {
          error: `Storage quota exceeded (${Math.round(quotaBytes / (1024 * 1024))} MB limit).`,
        },
        { status: 413 }
      );
    }
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const folder =
    bucket === "public-media"
      ? `cms/${new Date().toISOString().slice(0, 10)}`
      : humanUserId ?? `admin-${adminSession?.adminUserId ?? "sys"}`;
  const storagePath = `${folder}/${Date.now()}-${safeName}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabaseAdmin.storage
    .from(bucket)
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return noStoreJson({ error: uploadError.message }, { status: 500 });
  }

  if (bucket === "public-media") {
    const { data: pub } = supabaseAdmin.storage
      .from(bucket)
      .getPublicUrl(storagePath);
    return noStoreJson(
      {
        bucket,
        path: storagePath,
        url: pub.publicUrl,
        size: file.size,
        mimeType: file.type,
      },
      { status: 201 }
    );
  }

  const { data: signed } = await supabaseAdmin.storage
    .from(bucket)
    .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

  return noStoreJson(
    {
      bucket,
      path: storagePath,
      url: signed?.signedUrl ?? null,
      size: file.size,
      mimeType: file.type,
    },
    { status: 201 }
  );
}
