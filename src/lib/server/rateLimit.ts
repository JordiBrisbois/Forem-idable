import { createHash } from "crypto";
import { headers } from "next/headers";
import { logServerEvent, measureServerOperation } from "@/lib/server/observability";
import { connectRedis, type RedisClient } from "@/lib/server/redisConnection";

type RateLimitRedisClient = RedisClient;

type Bucket = {
  count: number;
  resetAt: number;
};

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

const REDIS_RATE_LIMIT_SCRIPT = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("PTTL", KEYS[1])
return { current, ttl }
`;

declare global {
  var __foremIdableRateLimitStore: Map<string, Bucket> | undefined;
  var __foremIdableRedisRateLimitClient: RateLimitRedisClient | undefined;
  var __foremIdableRedisRateLimitPromise: Promise<RateLimitRedisClient | null> | undefined;
}

const memoryStore = globalThis.__foremIdableRateLimitStore ?? new Map<string, Bucket>();

if (!globalThis.__foremIdableRateLimitStore) {
  globalThis.__foremIdableRateLimitStore = memoryStore;
}

const DEFAULT_MEMORY_STORE_MAX_ENTRIES = 10_000;
const MEMORY_STORE_SWEEP_INTERVAL_MS = 60_000;

function readMemoryStoreMaxEntries() {
  const raw = Number(process.env.RATE_LIMIT_MEMORY_MAX_ENTRIES);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_MEMORY_STORE_MAX_ENTRIES;
}

const memoryStoreMaxEntries = readMemoryStoreMaxEntries();
let lastMemoryStoreSweepAt = 0;

function getNow() {
  return Date.now();
}

/** Drops every bucket whose window has elapsed. */
function sweepExpiredBuckets(now: number) {
  for (const [key, bucket] of memoryStore) {
    if (bucket.resetAt <= now) {
      memoryStore.delete(key);
    }
  }
}

/**
 * Keeps the in-memory fallback bounded when Redis is absent. Without this, a
 * stream of distinct IPs/identifiers would grow the map without limit (memory
 * DoS). Expired buckets are swept periodically, then the least-recently-used
 * ones are evicted once the cap is reached.
 */
function makeRoomInMemoryStore(now: number) {
  if (now - lastMemoryStoreSweepAt >= MEMORY_STORE_SWEEP_INTERVAL_MS) {
    sweepExpiredBuckets(now);
    lastMemoryStoreSweepAt = now;
  }

  while (memoryStore.size >= memoryStoreMaxEntries) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey === undefined) break;
    memoryStore.delete(oldestKey);
  }
}

function hashIdentifier(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function buildRateLimitKey(input: {
  scope: string;
  ip: string;
  identifier?: string | null;
}) {
  const suffix = input.identifier ? `:${hashIdentifier(input.identifier)}` : "";
  return `rate-limit:${input.scope}:${input.ip}${suffix}`;
}

async function getClientIp() {
  const headerStore = await headers();
  const forwardedFor = headerStore.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = headerStore.get("x-real-ip");
  if (realIp) return realIp.trim();

  const cfIp = headerStore.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  return "unknown";
}

async function getRedisClient() {
  if (globalThis.__foremIdableRedisRateLimitClient?.isOpen) {
    return globalThis.__foremIdableRedisRateLimitClient;
  }

  if (globalThis.__foremIdableRedisRateLimitPromise) {
    return globalThis.__foremIdableRedisRateLimitPromise;
  }

  globalThis.__foremIdableRedisRateLimitPromise = connectRedis("rate-limit").then((client) => {
    globalThis.__foremIdableRedisRateLimitClient = client ?? undefined;
    globalThis.__foremIdableRedisRateLimitPromise = undefined;
    return client;
  });

  return globalThis.__foremIdableRedisRateLimitPromise;
}

function applyMemoryRateLimit(input: {
  key: string;
  limit: number;
  windowMs: number;
}): RateLimitResult {
  const now = getNow();
  const existing = memoryStore.get(input.key);

  if (!existing || existing.resetAt <= now) {
    makeRoomInMemoryStore(now);
    memoryStore.set(input.key, {
      count: 1,
      resetAt: now + input.windowMs,
    });

    return {
      allowed: true,
      remaining: input.limit - 1,
      retryAfterMs: input.windowMs,
    };
  }

  if (existing.count >= input.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(0, existing.resetAt - now),
    };
  }

  existing.count += 1;
  // Re-insert to keep Map insertion order as access order (LRU eviction).
  memoryStore.delete(input.key);
  memoryStore.set(input.key, existing);

  return {
    allowed: true,
    remaining: input.limit - existing.count,
    retryAfterMs: Math.max(0, existing.resetAt - now),
  };
}

async function applyRedisRateLimit(input: {
  key: string;
  limit: number;
  windowMs: number;
  client: RateLimitRedisClient;
}): Promise<RateLimitResult> {
  const [count, ttl] = (await measureServerOperation({
    category: "redis",
    action: "rate-limit-eval",
    meta: {
      scope: input.key.split(":")[1] ?? "unknown",
    },
    run: async () =>
      (await input.client.eval(REDIS_RATE_LIMIT_SCRIPT, {
        keys: [input.key],
        arguments: [String(input.windowMs)],
      })) as [number, number],
  })) ?? [1, input.windowMs];
  const retryAfterMs = ttl > 0 ? ttl : input.windowMs;

  return {
    allowed: count <= input.limit,
    remaining: Math.max(0, input.limit - count),
    retryAfterMs,
  };
}

export async function checkRateLimit(input: {
  scope: string;
  limit: number;
  windowMs: number;
  identifier?: string | null;
}) {
  const ip = await getClientIp();
  const key = buildRateLimitKey({
    scope: input.scope,
    ip,
    identifier: input.identifier?.trim() || null,
  });
  const redisClient = await getRedisClient();

  if (redisClient) {
    try {
      const result = await applyRedisRateLimit({
        key,
        limit: input.limit,
        windowMs: input.windowMs,
        client: redisClient,
      });
      if (!result.allowed) {
        logServerEvent({
          category: "security",
          action: "rate_limit_blocked",
          level: "warn",
          meta: {
            scope: input.scope,
            limit: input.limit,
            windowMs: input.windowMs,
            backend: "redis",
            retryAfterMs: result.retryAfterMs,
          },
        });
      }
      return result;
    } catch (error) {
      console.error("Redis rate limit error", error);
      logServerEvent({
        category: "redis",
        action: "rate-limit-fallback",
        level: "warn",
        meta: {
          scope: input.scope,
          reason: error instanceof Error ? error.message : "unknown",
        },
      });
    }
  }

  const result = await measureServerOperation({
    category: "rate-limit",
    action: "memory-fallback",
    meta: {
      scope: input.scope,
    },
    run: async () =>
      applyMemoryRateLimit({
        key,
        limit: input.limit,
        windowMs: input.windowMs,
      }),
  });
  if (!result.allowed) {
    logServerEvent({
      category: "security",
      action: "rate_limit_blocked",
      level: "warn",
      meta: {
        scope: input.scope,
        limit: input.limit,
        windowMs: input.windowMs,
        backend: "memory",
        retryAfterMs: result.retryAfterMs,
      },
    });
  }
  return result;
}
