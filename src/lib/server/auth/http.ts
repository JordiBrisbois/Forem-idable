import { NextResponse } from "next/server";

/**
 * Copies Better Auth's `Set-Cookie` headers onto a Next response.
 *
 * The library returns cookies separately when called through `auth.api.*`; a
 * wrapper route that forgets them appears to log the user in but leaves them
 * anonymous on the next request.
 */
export function withAuthCookies(response: NextResponse, authHeaders?: Headers): NextResponse {
  if (!authHeaders) return response;

  const cookies =
    typeof authHeaders.getSetCookie === "function"
      ? authHeaders.getSetCookie()
      : [authHeaders.get("set-cookie")].filter((value): value is string => Boolean(value));

  for (const cookie of cookies) {
    response.headers.append("set-cookie", cookie);
  }

  return response;
}
