import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { runtimeConfig } from "@/config/runtime";
import { deleteSession, getCurrentUser } from "@/lib/server/auth";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { rejectCrossOriginRequest } from "@/lib/server/requestOrigin";
import { checkRateLimit } from "@/lib/server/rateLimit";

export async function POST(request: NextRequest) {
  return withRequestContext(request, async () => {
    try {
      const rateLimit = await checkRateLimit({
        scope: "auth-logout",
        limit: 10,
        windowMs: 60 * 1000,
      });
      if (!rateLimit.allowed) {
        return NextResponse.json(
          { error: "Trop de requêtes. Réessayez dans quelques instants." },
          { status: 429 },
        );
      }
      const forbidden = rejectCrossOriginRequest(request);
      if (forbidden) return forbidden;

      const user = await getCurrentUser({ touch: false });
      await deleteSession();

      // Better Auth deletes the session row; the browser cookie is cleared here so
      // the next request cannot carry a stale (now invalid) token.
      const cookieStore = await cookies();
      const baseCookieName = runtimeConfig.app.sessionCookieName;
      cookieStore.delete(baseCookieName);
      // Production cookies carry the `__Secure-` prefix and need the Secure
      // attribute to be cleared by the browser.
      cookieStore.set(`__Secure-${baseCookieName}`, "", {
        expires: new Date(0),
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "lax",
      });

      if (user) {
        await recordAuthEvent({
          action: "auth_logout",
          actorUserId: user.id,
          request,
        });
      }

      return NextResponse.json({ ok: true });
    } catch (error) {
      logServerEvent({
        category: "auth",
        action: "logout_error",
        level: "error",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "auth",
        action: "logout_error",
        route: "/api/auth/logout",
      });
      return NextResponse.json({ error: "Déconnexion impossible." }, { status: 500 });
    }
  });
}
