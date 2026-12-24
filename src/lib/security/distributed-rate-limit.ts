import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import {
  checkSlidingWindowRateLimit,
  type RateLimitResult,
} from "@/lib/security/request-guard";

type RateLimitDuration = Parameters<typeof Ratelimit.slidingWindow>[1];

const RATE_LIMIT_TIMEOUT_MS = 1500;
const limiterCache = new Map<string, Ratelimit>();
let redisClient: Redis | null = null;

function readUpstashEnv(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim();
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim();
  if (!url || !token) return null;
  return { url, token };
}

export function isDistributedRateLimitConfigured(): boolean {
  return readUpstashEnv() !== null;
}

export function getRateLimitBackend(): "upstash" | "memory" {
  return isDistributedRateLimitConfigured() ? "upstash" : "memory";
}

function getRatelimiter(limit: number, windowMs: number): Ratelimit | null {
  const env = readUpstashEnv();
  if (!env) return null;

  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const cacheKey = `${limit}:${windowSeconds}`;
  const cached = limiterCache.get(cacheKey);
  if (cached) return cached;

  try {
    if (!redisClient) {
      redisClient = new Redis({ url: env.url, token: env.token });
    }
    const limiter = new Ratelimit({
      redis: redisClient,
      limiter: Ratelimit.slidingWindow(
        limit,
        `${windowSeconds} s` as RateLimitDuration
      ),
      analytics: false,
      prefix: "innet_rl",
    });
    limiterCache.set(cacheKey, limiter);
    return limiter;
  } catch {
    return null;
  }
}

/**
 * Distributed sliding-window rate limit backed by Upstash Redis when
 * configured, with an automatic bounded in-memory fallback if Upstash is not
 * provisioned or temporarily unreachable. All public, auth, and API routes
 * should call this async helper rather than the process-local synchronous one.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs = Date.now()
): Promise<RateLimitResult> {
  const limiter = getRatelimiter(limit, windowMs);
  if (!limiter) {
    return checkSlidingWindowRateLimit(key, limit, windowMs, nowMs);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error("Upstash rate-limit timeout")),
        RATE_LIMIT_TIMEOUT_MS
      );
    });
    const res = await Promise.race([limiter.limit(key), timeout]);
    if (!res.success) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((res.reset - Date.now()) / 1000)
      );
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, res.remaining),
      retryAfterSeconds: 0,
    };
  } catch {
    // Fail-open to the bounded process-local limiter if Upstash is unreachable.
    return checkSlidingWindowRateLimit(key, limit, windowMs, nowMs);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
