import crypto from "node:crypto";

const CIPHER_VERSION = "v1";

function getEncryptionKey(): Buffer {
  const dedicated = process.env.INTEGRATION_ENCRYPTION_KEY?.trim();
  const baseSecret =
    dedicated ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.CRON_SECRET?.trim();

  if (!baseSecret) {
    throw new Error(
      "No encryption secret available. Configure INTEGRATION_ENCRYPTION_KEY or SUPABASE_SECRET_KEY."
    );
  }

  return crypto
    .createHash("sha256")
    .update(`innet-calendar-integrations:${baseSecret}`)
    .digest();
}

/** Encrypt an arbitrary JSON-serialisable value with AES-256-GCM. */
export function encryptJson(value: unknown): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    CIPHER_VERSION,
    iv.toString("base64url"),
    ciphertext.toString("base64url"),
    tag.toString("base64url"),
  ].join(".");
}

/** Decrypt a value produced by {@link encryptJson}. Returns null when invalid. */
export function decryptJson<T>(encoded: string | null | undefined): T | null {
  if (!encoded) return null;
  try {
    const parts = encoded.split(".");
    if (parts.length !== 4 || parts[0] !== CIPHER_VERSION) return null;
    const [, ivB64, dataB64, tagB64] = parts;
    if (!ivB64 || !dataB64 || !tagB64) return null;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivB64, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]);
    return JSON.parse(plain.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  try {
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes = 24, prefix = ""): string {
  return `${prefix}${crypto.randomBytes(bytes).toString("base64url")}`;
}

const LINK_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Human-friendly 8 character code (unambiguous characters). */
export function generateLinkCode(length = 8): string {
  let out = "";
  const random = crypto.randomBytes(length * 2);
  for (let i = 0; i < length; i += 1) {
    out += LINK_CODE_ALPHABET[random[i]! % LINK_CODE_ALPHABET.length];
  }
  return out;
}

/** Normalise a user-entered link code (uppercase, strip spaces/dashes). */
export function normalizeLinkCode(raw: string): string {
  return raw.replace(/[\s\-_]/g, "").toUpperCase();
}

export function hmacSha256Hex(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

/** Sign a timestamped webhook body: `sha256=<hex>` over `${timestamp}.${body}`. */
export function signWebhookBody(
  secret: string,
  timestamp: string,
  body: string
): string {
  return `sha256=${hmacSha256Hex(secret, `${timestamp}.${body}`)}`;
}

export function verifyWebhookSignature(params: {
  secret: string;
  timestamp: string;
  body: string;
  signature: string;
}): boolean {
  const expected = signWebhookBody(
    params.secret,
    params.timestamp,
    params.body
  );
  return safeEqual(expected, params.signature.trim());
}

interface OAuthStatePayload {
  u: string;
  p: string;
  n: string;
  exp: number;
}

function getStateSecret(): string {
  const secret =
    process.env.INTEGRATION_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "No OAuth state signing secret available. Configure a server-side secret."
    );
  }
  return secret;
}

export function signOAuthState(userId: string, provider: string): string {
  const payload: OAuthStatePayload = {
    u: userId,
    p: provider,
    n: crypto.randomBytes(8).toString("hex"),
    exp: Date.now() + 15 * 60_000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = hmacSha256Hex(getStateSecret(), encoded);
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(
  state: string,
  expectedProvider: string
): { userId: string } | null {
  try {
    const [encoded, sig] = state.split(".");
    if (!encoded || !sig) return null;
    const expected = hmacSha256Hex(getStateSecret(), encoded);
    if (!safeEqual(expected, sig)) return null;
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as OAuthStatePayload;
    if (parsed.p !== expectedProvider) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    if (typeof parsed.u !== "string" || parsed.u.length < 10) return null;
    return { userId: parsed.u };
  } catch {
    return null;
  }
}

const PRIVATE_IPV4_PATTERNS = [
  /^10\./,
  /^127\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^22[4-9]\./,
  /^2[3-5]\d\./,
];

/** Validate a user-supplied webhook destination (blocks obvious SSRF targets). */
export function isSafeWebhookUrl(value: string): boolean {
  if (!value || value.length > 1024) return false;
  if (/[\x00-\x1f\x7f]/.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  const allowHttp = process.env.ALLOW_INSECURE_WEBHOOKS === "true";
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) {
    return false;
  }
  if (url.username || url.password) return false;
  if (allowHttp) return true;
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal" ||
    host === "[::1]" ||
    host === "::1"
  ) {
    return false;
  }
  if (PRIVATE_IPV4_PATTERNS.some((pattern) => pattern.test(host))) {
    return false;
  }
  return true;
}
