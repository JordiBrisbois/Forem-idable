/**
 * Content-Security-Policy builder shared by the proxy.
 *
 * A nonce is generated per request: Next injects it on its own scripts when the
 * `x-nonce` request header is present, and the few inline scripts we ship carry
 * it explicitly. `strict-dynamic` lets the nonce-authorized bootstrap load the
 * rest without an allow-list of hashes.
 */
export function getEnabledAnalyticsOrigin(): string | null {
  const enabled =
    (process.env.ANALYTICS_ENABLED ?? process.env.UMAMI_ENABLED)?.trim().toLowerCase() === "true";
  if (!enabled) return null;

  const rawUrl = (
    process.env.NEXT_PUBLIC_ANALYTICS_SCRIPT_URL ?? process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL
  )?.trim();
  if (!rawUrl) return null;

  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:") return null;
    if (!url.pathname.endsWith("/script.js")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function getSentryOrigin(): string | null {
  if (process.env.SENTRY_ENABLED?.trim().toLowerCase() === "false") {
    return null;
  }

  const raw = process.env.SENTRY_DSN?.trim();
  if (!raw) {
    return null;
  }

  try {
    const url = new URL(raw);
    const isHttps = url.protocol === "https:";
    const isDevHttp =
      url.protocol === "http:" && process.env.NODE_ENV !== "production";
    return isHttps || isDevHttp ? url.origin : null;
  } catch {
    return null;
  }
}

export function createNonce(): string {
  return crypto.randomUUID().replaceAll("-", "");
}

export function buildCsp(
  nonce: string,
  options: {
    dev?: boolean;
    analyticsOrigin?: string | null;
    sentryOrigin?: string | null;
  } = {}
): string {
  const scriptSrc = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"];
  if (options.dev) {
    scriptSrc.push("'unsafe-eval'");
  }

  const connectSrc = [
    "'self'",
    "https://www.odwb.be",
    "https://www.leforem.be",
    "https://api.adzuna.com",
  ];

  if (options.analyticsOrigin) {
    scriptSrc.push(options.analyticsOrigin);
    connectSrc.push(options.analyticsOrigin);
  }

  if (options.sentryOrigin) {
    connectSrc.push(options.sentryOrigin);
  }

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    `script-src ${scriptSrc.join(" ")}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connectSrc.join(" ")}`,
    "manifest-src 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
}
