import type { AuditAction } from "@/lib/server/auditLog";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { getHashedIp, logServerEvent } from "@/lib/server/observability";

type AuthAuditAction = Extract<AuditAction, `auth_${string}`>;

export function clientIp(request?: Request | null): string | null {
  return request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}

/**
 * One place for authentication traces: the durable audit table for admins, and
 * the structured server log for operations. Never receives a password, a TOTP
 * code, a backup code or a session token.
 */
export async function recordAuthEvent(input: {
  action: AuthAuditAction;
  actorUserId?: number | null;
  targetUserId?: number | null;
  request?: Request | null;
  level?: "info" | "warn";
  meta?: Record<string, unknown>;
}): Promise<void> {
  const ip = clientIp(input.request);
  const userAgent = input.request?.headers.get("user-agent") ?? null;
  const level = input.level ?? (input.action.includes("failed") ? "warn" : "info");
  const ipHash = getHashedIp(ip);

  logServerEvent({
    category: "security",
    action: input.action,
    level,
    meta: { ...input.meta, ...(ipHash ? { ipHash } : {}) },
  });

  try {
    // The durable admin audit trail keeps the raw IP and user-agent because
    // they are part of the security record (documented in docs/security.md);
    // operational logs only ever receive the hashed IP.
    await recordAuditEvent({
      actorUserId: input.actorUserId ?? null,
      targetUserId: input.targetUserId ?? null,
      action: input.action,
      payload: { ...input.meta, ip, userAgent },
    });
  } catch {
    // The audit table being unavailable must not turn a successful login into
    // a failure; the structured log above is the fallback trace.
  }
}
