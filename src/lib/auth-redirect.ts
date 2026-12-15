const CONTROL_CHAR_PATTERN = /[\x00-\x1f\x7f]/;
const ENCODED_BYPASS_PATTERN = /%2f|%5c|%0d|%0a/i;
const SAFE_HOST_HEADER_PATTERN = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

export function getSafeRedirectPath(
  next: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!next) return fallback;
  const trimmed = next.trim();

  if (
    trimmed.length === 0 ||
    trimmed.length > 512 ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    CONTROL_CHAR_PATTERN.test(trimmed) ||
    ENCODED_BYPASS_PATTERN.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "https://local.invalid");
    if (
      parsed.origin !== "https://local.invalid" ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function buildAuthRedirectUrl(
  request: Request,
  rawNext: string | null | undefined,
  fallback = "/dashboard"
): string {
  const safePath = getSafeRedirectPath(rawNext, fallback);
  const reqUrl = new URL(request.url);
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const isLocal = process.env.NODE_ENV === "development";

  if (
    !isLocal &&
    forwardedHost &&
    SAFE_HOST_HEADER_PATTERN.test(forwardedHost)
  ) {
    const forwardedProto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "http"
        ? "http"
        : "https";
    return `${forwardedProto}://${forwardedHost}${safePath}`;
  }

  return `${reqUrl.origin}${safePath}`;
}

export function buildLoginErrorRedirectUrl(
  request: Request,
  errorCode: string,
  errorDescription?: string | null
): string {
  const target = new URL(buildAuthRedirectUrl(request, "/login", "/login"));
  target.searchParams.set("error", errorCode);
  const cleaned = errorDescription?.replace(/[\x00-\x1f\x7f]/g, " ").trim();
  if (cleaned) {
    target.searchParams.set("error_description", cleaned.slice(0, 200));
  }
  return target.toString();
}
