import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { runtimeConfig } from "@/config/runtime";
import { REQUEST_ID_HEADER, resolveRequestId } from "@/lib/observability/requestId";
import {
  buildCsp,
  createNonce,
  getEnabledAnalyticsOrigin,
  getSentryOrigin,
} from "@/lib/security/csp";

const PUBLIC_EXACT = [
  "/",
  "/about",
  "/privacy",
  "/stats",
  "/applications",
  "/setup",
  "/reset-password",
  "/favicon.ico",
  "/sitemap.xml",
  "/robots.txt",
];
const PUBLIC_PREFIXES = [
  // Public offer pages: shareable, indexable, usable without an account.
  "/offres",
  "/emplois",
  "/api/health",
  "/api/auth/",
  "/api/setup",
  "/api/locations",
  "/api/offers",
  "/api/providers",
  "/api/featured-searches",
  "/api/calendar/subscriptions",
  "/api/pdf",
  "/api/external",
  "/api/v1",
  "/api/alerts",
  "/_next",
];

function matchesPrefix(pathname: string, prefix: string): boolean {
  if (prefix.endsWith("/")) return pathname.startsWith(prefix);
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT.includes(pathname)) return true;
  return PUBLIC_PREFIXES.some((path) => matchesPrefix(pathname, path));
}

const JOB_MODULE_PREFIXES = [
  "/api/search-history",
  "/api/offers",
  "/api/pdf",
  "/api/providers",
  "/api/locations",
  "/api/featured-searches",
  "/api/scout",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));

  const nonce = createNonce();
  const csp = buildCsp(nonce, {
    dev: process.env.NODE_ENV !== "production",
    analyticsOrigin: getEnabledAnalyticsOrigin(),
    sentryOrigin: getSentryOrigin(),
  });
  const withCsp = <T extends NextResponse>(response: T): T => {
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set(REQUEST_ID_HEADER, requestId);
    return response;
  };

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(REQUEST_ID_HEADER, requestId);
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.set("x-nonce", nonce);
  // Next reads the nonce from the CSP request header to stamp its own scripts.
  requestHeaders.set("Content-Security-Policy", csp);

  const next = () => {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set(REQUEST_ID_HEADER, requestId);
    return withCsp(response);
  };

  if (
    !runtimeConfig.features.jobSearch &&
    JOB_MODULE_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))
  ) {
    return withCsp(
      NextResponse.json(
        { error: "Module de recherche d'offres désactivé.", requestId },
        { status: 404 },
      ),
    );
  }

  if (!runtimeConfig.features.jobSearch && pathname === "/scout") {
    return withCsp(NextResponse.redirect(new URL("/applications", request.url)));
  }

  // Allow public paths without auth check
  if (isPublicPath(pathname)) {
    return next();
  }

  // Check for session cookie presence (actual validation happens in API routes).
  // In production Better Auth prefixes secure cookies with `__Secure-`, so the
  // configured name alone is not enough.
  const cookieName = runtimeConfig.app.sessionCookieName;
  const sessionCookie =
    request.cookies.get(cookieName) ?? request.cookies.get(`__Secure-${cookieName}`);
  if (!sessionCookie?.value) {
    // For API routes, return 403
    if (pathname.startsWith("/api/")) {
      return withCsp(NextResponse.json({ error: "Forbidden", requestId }, { status: 403 }));
    }
    // For pages, redirect to home
    return withCsp(NextResponse.redirect(new URL("/", request.url)));
  }

  return next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
