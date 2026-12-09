import { runtimeConfig } from "@/config/runtime";
import {
  getCurrentRequestContext,
  getHashedUserId,
} from "@/lib/server/observability";

type CaptureContext = {
  category: string;
  action?: string;
  route?: string;
  worker?: string;
};

/**
 * Best-effort server capture for errors that are caught by the application
 * (API wrapper, workers) and therefore never reach Next's onRequestError.
 */
export async function captureServerException(
  error: unknown,
  context: CaptureContext
): Promise<void> {
  if (!runtimeConfig.observability.enabled) {
    return;
  }

  try {
    const Sentry = await import("@sentry/nextjs");
    const requestContext = getCurrentRequestContext();

    Sentry.withScope((scope) => {
      scope.setTag("category", context.category);
      scope.setTag("runtime", "nodejs");
      if (context.action) scope.setTag("action", context.action);
      if (context.route) scope.setTag("route", context.route);
      if (context.worker) scope.setTag("worker", context.worker);
      if (requestContext?.requestId) {
        scope.setTag("requestId", requestContext.requestId);
      }
      if (requestContext?.userId) {
        try {
          scope.setUser({ id: getHashedUserId(requestContext.userId) });
        } catch {
          // AUDIT_HASH_SECRET may be absent in a misconfigured environment.
        }
      }
      Sentry.captureException(error);
    });

    await Sentry.flush(2000);
  } catch {
    // Observability is best effort; it must never change the HTTP outcome.
  }
}
