import { AsyncLocalStorage } from "async_hooks";
import { createHmac } from "crypto";
import { NextRequest } from "next/server";
import { REQUEST_ID_HEADER, resolveRequestId } from "@/lib/observability/requestId";

type ObservabilityLevel = "info" | "warn" | "error";

interface RequestLogContext {
  requestId: string;
  method: string;
  path: string;
  /** Redacted route template, set by the API wrapper once params are known. */
  route?: string;
  ip?: string;
  userAgent?: string;
  userId?: number;
}

const requestContextStore = new AsyncLocalStorage<RequestLogContext>();

function hashWithAuditSecret(value: string): string {
  const secret = process.env.AUDIT_HASH_SECRET;
  if (!secret) throw new Error("AUDIT_HASH_SECRET must be set");
  return createHmac("sha256", secret).update(value).digest("hex").slice(0, 16);
}

function hashUserId(userId: number): string {
  return hashWithAuditSecret(String(userId));
}

/** Hashed user id, safe to attach to an external error tracker. */
export function getHashedUserId(userId: number): string {
  return hashUserId(userId);
}

/**
 * Hashed client IP, safe for operational logs. Returns undefined (never the
 * raw IP) when the audit secret is absent, mirroring the user-id redaction.
 */
export function getHashedIp(ip?: string | null): string | undefined {
  const candidate = ip?.trim();
  if (!candidate) return undefined;
  try {
    return hashWithAuditSecret(candidate);
  } catch {
    return undefined;
  }
}

function hashUserIdOrUndefined(userId?: number): string | undefined {
  if (typeof userId !== "number") return undefined;
  try {
    return hashUserId(userId);
  } catch {
    return undefined;
  }
}

function isTimingEnabled() {
  return process.env.SERVER_TIMING_LOGS?.trim().toLowerCase() === "true";
}

function isAccessLogEnabled() {
  return process.env.SERVER_ACCESS_LOGS?.trim().toLowerCase() !== "false";
}

const SECRET_SEGMENT_PREFIXES = ["frmcal_", "frm_live_", "eyJ"];
const LONG_OPAQUE_SEGMENT = /^[A-Za-z0-9_-]{32,}$/;
const UUID_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Builds a log-safe route template from a concrete pathname. Any segment equal
 * to a known route param value (ids, calendar subscription tokens, catch-alls)
 * is replaced, as are UUIDs and long opaque segments that look like secrets.
 * Query strings are never included: callers pass pathname only.
 */
export function toLogRoute(
  pathname: string,
  params?: Record<string, string | string[] | undefined>
): string {
  const paramValues = new Set<string>();
  for (const value of Object.values(params ?? {})) {
    if (Array.isArray(value)) {
      value.forEach((entry) => paramValues.add(entry));
    } else if (typeof value === "string" && value) {
      paramValues.add(value);
    }
  }

  const safePathname = pathname.split("?")[0] ?? pathname;
  return safePathname
    .split("/")
    .map((segment) => {
      if (!segment) return segment;
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        decoded = segment;
      }
      if (
        paramValues.has(segment) ||
        paramValues.has(decoded) ||
        UUID_SEGMENT.test(decoded) ||
        SECRET_SEGMENT_PREFIXES.some((prefix) => decoded.startsWith(prefix)) ||
        LONG_OPAQUE_SEGMENT.test(decoded)
      ) {
        return "[param]";
      }
      return segment;
    })
    .join("/");
}

function shouldEmitEvent(level: ObservabilityLevel) {
  if (level === "error" || level === "warn") {
    return true;
  }

  const raw = process.env.SERVER_AUDIT_LOGS?.trim().toLowerCase();
  if (!raw) {
    return true;
  }

  return raw !== "false";
}

const SENSITIVE_VALUE_PATTERNS = [
  /^eyJ[A-Za-z0-9_-]{10,}/, // JWT-like tokens
  /^frm_live_/,               // API key prefixes
  /^Bearer /i,               // Auth headers
];

function redactValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    if (pattern.test(value)) return "[redacted]";
  }
  return value;
}

function redactKey(key: string, value: unknown) {
  const normalizedKey = key.toLowerCase();
  const sensitive =
    normalizedKey.includes("password") ||
    normalizedKey.includes("token") ||
    normalizedKey.includes("secret") ||
    normalizedKey.includes("apikey") ||
    normalizedKey.includes("authorization") ||
    normalizedKey.includes("cookie") ||
    normalizedKey.includes("email");

  if (sensitive) {
    return "[redacted]";
  }

  return redactValue(value);
}

function sanitizeMeta(meta: Record<string, unknown> | undefined) {
  if (!meta) return undefined;

  return Object.fromEntries(
    Object.entries(meta)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => {
        if (/userId/i.test(key) && typeof value === "number") {
          return [key, hashUserId(value)];
        }
        return [key, redactKey(key, value)];
      })
  );
}

export function createRequestContext(request: NextRequest, userId?: number): RequestLogContext {
  return {
    requestId: resolveRequestId(request.headers.get(REQUEST_ID_HEADER)),
    method: request.method,
    path: request.nextUrl.pathname,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined,
    userAgent: request.headers.get("user-agent") || undefined,
    userId,
  };
}

/** Sets the redacted route template on the ambient context (wrapper use). */
export function setCurrentRequestRoute(route: string): void {
  const context = requestContextStore.getStore();
  if (context) context.route = route;
}

export function getCurrentRequestContext() {
  return requestContextStore.getStore() ?? null;
}

export async function withRequestContext<T>(
  request: NextRequest,
  userIdOrRun: number | undefined | ((context: RequestLogContext) => Promise<T>),
  maybeRun?: (context: RequestLogContext) => Promise<T>
) {
  const userId = typeof userIdOrRun === "number" ? userIdOrRun : undefined;
  const run = typeof userIdOrRun === "function" ? userIdOrRun : maybeRun!;
  const context = createRequestContext(request, userId);
  return requestContextStore.run(context, () => run(context));
}

export function logServerEvent(input: {
  category: string;
  action: string;
  level?: ObservabilityLevel;
  durationMs?: number;
  meta?: Record<string, unknown>;
  timing?: boolean;
}) {
  const level = input.level ?? "info";
  const context = getCurrentRequestContext();

  if (input.timing) {
    if (!isTimingEnabled()) return;
  } else if (!shouldEmitEvent(level)) {
    return;
  }

  const route = context?.route ?? (context ? toLogRoute(context.path) : undefined);

  const payload = {
    ts: new Date().toISOString(),
    level,
    category: input.category,
    action: input.action,
    requestId: context?.requestId,
    method: context?.method,
    path: route,
    route,
    ipHash: getHashedIp(context?.ip),
    userAgent: context?.userAgent,
    userId: hashUserIdOrUndefined(context?.userId),
    durationMs:
      typeof input.durationMs === "number" ? Math.round(input.durationMs * 100) / 100 : undefined,
    meta: sanitizeMeta(input.meta),
  };

  console.log(JSON.stringify(payload));
}

/**
 * One JSON line per wrapped API request: correlation id, redacted route
 * template, status and duration — never a raw URL, query string, IP or user id.
 * Gated by SERVER_ACCESS_LOGS (on unless "false"); the x-request-id response
 * header is emitted regardless of this flag.
 */
export function logAccessEvent(input: {
  method: string;
  route: string;
  status: number;
  durationMs: number;
  userId?: number;
  ip?: string;
}): void {
  if (!isAccessLogEnabled()) return;

  const context = getCurrentRequestContext();
  const payload = {
    ts: new Date().toISOString(),
    level: "info",
    category: "http",
    action: "request_completed",
    requestId: context?.requestId,
    method: input.method,
    route: input.route,
    status: input.status,
    durationMs: Math.round(input.durationMs * 100) / 100,
    userIdHash: hashUserIdOrUndefined(input.userId ?? context?.userId),
    ipHash: getHashedIp(input.ip ?? context?.ip),
  };

  console.log(JSON.stringify(payload));
}

export async function measureServerOperation<T>(input: {
  category: string;
  action: string;
  meta?: Record<string, unknown>;
  timing?: boolean;
  run: () => Promise<T>;
}) {
  const start = performance.now();

  try {
    const result = await input.run();
    logServerEvent({
      category: input.category,
      action: input.action,
      durationMs: performance.now() - start,
      meta: input.meta,
      timing: input.timing ?? true,
    });
    return result;
  } catch (error) {
    logServerEvent({
      category: input.category,
      action: input.action,
      level: "error",
      durationMs: performance.now() - start,
      meta: {
        ...input.meta,
        error: error instanceof Error ? error.message : "unknown",
      },
      timing: input.timing ?? true,
    });
    throw error;
  }
}
