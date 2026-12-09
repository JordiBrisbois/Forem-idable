import * as Sentry from "@sentry/nextjs";
import { runtimeConfig } from "@/config/runtime";
import { scrubSentryEvent } from "@/lib/observability/sentryScrub";

const observability = runtimeConfig.observability;

if (observability.enabled) {
  Sentry.init({
    dsn: observability.sentryDsn,
    environment: observability.environment,
    release: observability.release || undefined,
    tracesSampleRate: observability.tracesSampleRate,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
    beforeSend: scrubSentryEvent,
    ignoreErrors: [
      "ResizeObserver loop limit exceeded",
      "ResizeObserver loop completed with undelivered notifications.",
      "Non-Error promise rejection captured",
      /^ChunkLoadError/,
    ],
  });
}
