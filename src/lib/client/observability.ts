"use client";

import { scrubSentryEvent } from "@/lib/observability/sentryScrub";

type SentryModule = typeof import("@sentry/nextjs");

let sentryPromise: Promise<SentryModule | null> | null = null;
let initPromise: Promise<void> | null = null;
let initialized = false;

function readObservability() {
  return globalThis.__APP_RUNTIME_CONFIG__?.observability ?? null;
}

function isEnabled() {
  const observability = readObservability();
  return Boolean(observability?.enabled && observability.sentryDsn);
}

async function loadSentry(): Promise<SentryModule | null> {
  if (!isEnabled()) {
    return null;
  }

  if (!sentryPromise) {
    sentryPromise = import("@sentry/nextjs").catch(() => null);
  }

  return sentryPromise;
}

async function waitForRuntimeConfig(): Promise<void> {
  if (readObservability() || typeof window === "undefined") {
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      window.removeEventListener("app-runtime-config-ready", finish);
      window.clearTimeout(timer);
      resolve();
    };

    const timer = window.setTimeout(finish, 5000);
    window.addEventListener("app-runtime-config-ready", finish, { once: true });
  });
}

export function initClientObservability(): Promise<void> {
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    await waitForRuntimeConfig();

    if (!isEnabled() || initialized) {
      return;
    }

    const observability = readObservability();
    if (!observability) {
      return;
    }

    const Sentry = await loadSentry();
    if (!Sentry || initialized) {
      return;
    }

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

    initialized = true;
  })().catch(() => undefined);

  return initPromise;
}

export async function captureClientException(
  error: unknown,
  context?: { boundary?: string; digest?: string; requestId?: string },
): Promise<void> {
  try {
    await initClientObservability();

    if (!isEnabled()) {
      return;
    }

    const Sentry = await loadSentry();
    if (!Sentry) {
      return;
    }

    Sentry.withScope((scope) => {
      if (context?.boundary) {
        scope.setTag("boundary", context.boundary);
      }
      if (context?.digest) {
        scope.setTag("digest", context.digest);
      }
      if (context?.requestId) {
        scope.setTag("requestId", context.requestId);
      }
      Sentry.captureException(error);
    });
  } catch {
    // Observability is best effort; it must never break the UI.
  }
}
