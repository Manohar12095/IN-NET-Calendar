import { NextResponse } from "next/server";

export const DEFAULT_MAX_JSON_BYTES = 16 * 1024; // 16 KB

interface RateBucket {
  timestamps: number[];
}

const MAX_BUCKETS = 10_000;
const rateBuckets = new Map<string, RateBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function resetRateLimitBucketsForTest(): void {
  rateBuckets.clear();
}

export function checkSlidingWindowRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  let bucket = rateBuckets.get(key);

  if (!bucket) {
    if (rateBuckets.size >= MAX_BUCKETS) {
      // Evict oldest insertion to keep memory strictly bounded.
      const firstKey = rateBuckets.keys().next().value;
      if (firstKey !== undefined) {
        rateBuckets.delete(firstKey);
      }
    }
    bucket = { timestamps: [] };
    rateBuckets.set(key, bucket);
  }

  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? nowMs;
    const retryAfterMs = Math.max(1000, windowMs - (nowMs - oldest));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  bucket.timestamps.push(nowMs);
  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

function getExpectedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();
  try {
    const reqUrl = new URL(request.url);
    allowed.add(reqUrl.origin);
  } catch {
    // Ignore malformed request URL
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    const host = forwardedHost.split(",")[0]?.trim();
    if (host) {
      allowed.add(`${forwardedProto}://${host}`);
    }
  }

  const hostHeader = request.headers.get("host");
  if (hostHeader) {
    const proto =
      hostHeader.startsWith("localhost") || hostHeader.startsWith("127.0.0.1")
        ? "http"
        : "https";
    allowed.add(`${proto}://${hostHeader}`);
  }

  const configuredSite = process.env.NEXT_PUBLIC_SITE_URL;
  if (configuredSite) {
    try {
      allowed.add(new URL(configuredSite).origin);
    } catch {
      // Ignore invalid env URL
    }
  }

  for (const vercelHost of [
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    const trimmed = vercelHost?.trim();
    if (trimmed) {
      allowed.add(`https://${trimmed}`);
    }
  }

  return allowed;
}

export function verifySameOriginRequest(
  request: Request
): { ok: true } | { ok: false; response: NextResponse } {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite.toLowerCase() === "cross-site") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Cross-site mutation requests are forbidden" },
        { status: 403 }
      ),
    };
  }

  const allowedOrigins = getExpectedOrigins(request);
  const origin = request.headers.get("origin");
  if (origin) {
    if (!allowedOrigins.has(origin)) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Origin mismatch" },
          { status: 403 }
        ),
      };
    }
    return { ok: true };
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      if (!allowedOrigins.has(refererOrigin)) {
        return {
          ok: false,
          response: NextResponse.json(
            { error: "Referer origin mismatch" },
            { status: 403 }
          ),
        };
      }
    } catch {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Invalid referer header" },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true };
}

export function verifySameOriginMutation(
  request: Request
): { ok: true } | { ok: false; response: NextResponse } {
  const method = request.method.toUpperCase();
  const contentType = request.headers.get("content-type") ?? "";
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  const isBodylessDelete =
    method === "DELETE" &&
    !contentType &&
    (!Number.isFinite(contentLength) || contentLength === 0);

  if (!isBodylessDelete && !contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Content-Type must be application/json" },
        { status: 415 }
      ),
    };
  }

  return verifySameOriginRequest(request);
}

export async function parseJsonBodyWithLimit(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BYTES
): Promise<
  { ok: true; data: unknown } | { ok: false; response: NextResponse }
> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const parsedLen = Number(declaredLength);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Request payload too large" },
          { status: 413 }
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to read request body" },
        { status: 400 }
      ),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request payload too large" },
        { status: 413 }
      ),
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) as unknown };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }),
    };
  }
}

export function getClientIp(request: Request): string {
  // Prefer edge-controlled headers. Never trust the left-most
  // X-Forwarded-For value directly, because clients can prepend arbitrary
  // entries to spoof rate-limit identities.
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for")?.trim();
  if (vercelForwarded) {
    const candidate = vercelForwarded.split(",").pop()?.trim();
    if (candidate) return candidate;
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    // Use the right-most hop (appended by the trusted proxy) instead of the
    // client-controlled left-most value.
    const candidate = parts[parts.length - 1];
    if (candidate) return candidate;
  }
  return "unknown";
}

export function noStoreJson(
  body: unknown,
  init?: ResponseInit
): NextResponse {
  const response = NextResponse.json(body, init);
  response.headers.set("Cache-Control", "no-store, private");
  return response;
}
