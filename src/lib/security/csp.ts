/**
 * Content-Security-Policy builder shared by the proxy.
 *
 * A nonce is generated per request: Next injects it on its own scripts when the
 * `x-nonce` request header is present, and the few inline scripts we ship carry
 * it explicitly. `strict-dynamic` lets the nonce-authorized bootstrap load the
 * rest without an allow-list of hashes.
 */
export function getEnabledUmamiOrigin(): string | null {
  if (process.env.UMAMI_ENABLED !== "true") return null;

  const rawUrl = process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim();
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

export function createNonce(): string {
  return crypto.randomUUID().replaceAll("-", "");
}

export function buildCsp(
  nonce: string,
  options: { dev?: boolean; umamiOrigin?: string | null } = {}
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

  if (options.umamiOrigin) {
    scriptSrc.push(options.umamiOrigin);
    connectSrc.push(options.umamiOrigin);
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
