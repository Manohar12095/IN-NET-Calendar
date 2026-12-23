import { getAdminSession } from "@/lib/admin/auth";
import { hasPermission } from "@/lib/admin/permissions";
import { getPortalConfig } from "@/lib/admin/portal-config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  noStoreJson,
  verifySameOriginRequest,
} from "@/lib/security/request-guard";

// Both storage buckets are provisioned with a 10 MB object size limit.
const STORAGE_BUCKET_HARD_LIMIT_BYTES = 10 * 1024 * 1024;

const DEFAULT_ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/calendar",
  "text/plain",
];

// Public media is served unauthenticated from a public bucket, so restrict it
// to passive raster images and PDFs (never HTML/SVG/scripts).
const PUBLIC_MEDIA_ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

function matchesMagicBytes(mimeType: string, buffer: Buffer): boolean {
  if (mimeType === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }
  if (mimeType === "image/gif") {
    const header = buffer.toString("ascii", 0, 6);
    return header === "GIF87a" || header === "GIF89a";
  }
  if (mimeType === "application/pdf") {
    return buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-";
  }
  return true;
}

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

  const wantsPublicMedia =
    Boolean(adminSession) && requestedBucket === "public-media";
  if (wantsPublicMedia) {
    const canPublishMedia =
      hasPermission(adminSession!.role, adminSession!.permissions, "cms.write") ||
      hasPermission(
        adminSession!.role,
        adminSession!.permissions,
        "settings.manage"
      );
    if (!canPublishMedia) {
      return noStoreJson(
        { error: "Forbidden: publishing public media requires CMS write access." },
        { status: 403 }
      );
    }
  }

  const configuredMax = config.securityConfig.uploadMaxBytes || 5 * 1024 * 1024;
  const maxBytes = Math.min(configuredMax, STORAGE_BUCKET_HARD_LIMIT_BYTES);
  if (file.size <= 0 || file.size > maxBytes) {
    return noStoreJson(
      {
        error: `File size (${Math.round(file.size / 1024)} KB) exceeds allowed limit (${Math.round(maxBytes / 1024)} KB)`,
      },
      { status: 413 }
    );
  }

  const configuredAllowed =
    config.securityConfig.allowedMimeTypes ?? [];
  const allowedTypes = new Set(
    configuredAllowed.length > 0
      ? configuredAllowed
      : DEFAULT_ALLOWED_MIME_TYPES
  );
  const declaredMime = (file.type || "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!declaredMime || !allowedTypes.has(declaredMime)) {
    return noStoreJson(
      { error: `File MIME type '${file.type || "unknown"}' is not permitted.` },
      { status: 415 }
    );
  }
  if (wantsPublicMedia && !PUBLIC_MEDIA_ALLOWED_MIME_TYPES.has(declaredMime)) {
    return noStoreJson(
      { error: `File MIME type '${declaredMime}' is not permitted in public media.` },
      { status: 415 }
    );
  }

  const bucket = wantsPublicMedia ? "public-media" : "private-attachments";

  const buffer = Buffer.from(await file.arrayBuffer());
  if (
    buffer.byteLength <= 0 ||
    buffer.byteLength > maxBytes ||
    buffer.byteLength !== file.size
  ) {
    return noStoreJson({ error: "File payload size validation failed." }, { status: 413 });
  }
  if (!matchesMagicBytes(declaredMime, buffer)) {
    return noStoreJson(
      { error: "File contents do not match the declared MIME type." },
      { status: 415 }
    );
  }

  const supabaseAdmin = createSupabaseAdminClient();

  if (humanUserId) {
    const quotaBytes =
      config.securityConfig.userStorageQuotaBytes || 100 * 1024 * 1024;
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
    if (usedBytes + buffer.byteLength > quotaBytes) {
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

  const { error: uploadError } = await supabaseAdmin.storage
    .from(bucket)
    .upload(storagePath, buffer, {
      contentType: declaredMime,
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
        size: buffer.byteLength,
        mimeType: declaredMime,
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
      size: buffer.byteLength,
      mimeType: declaredMime,
    },
    { status: 201 }
  );
}
