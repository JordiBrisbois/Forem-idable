import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth/betterAuth";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { isExpectedAuthApiError } from "@/lib/server/auth/errors";
import { withAuthCookies } from "@/lib/server/auth/http";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { rejectCrossOriginRequest } from "@/lib/server/requestOrigin";
import { loginRequestSchema, readValidatedJson } from "@/lib/server/requestSchemas";
import { checkRateLimit } from "@/lib/server/rateLimit";
import type { AuthUser, UserRole } from "@/types/auth";

interface BetterAuthUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role?: UserRole;
  twoFactorEnabled?: boolean;
}

export async function POST(request: NextRequest) {
  return withRequestContext(request, async () => {
    try {
      const forbidden = rejectCrossOriginRequest(request);
      if (forbidden) return forbidden;

      const parsed = await readValidatedJson(request, loginRequestSchema);
      const email = parsed.success ? parsed.data.email : "";

      const rateLimit = await checkRateLimit({
        scope: "auth-login",
        limit: 8,
        windowMs: 10 * 60 * 1000,
        identifier: email || null,
      });
      if (!rateLimit.allowed) {
        logServerEvent({
          category: "security",
          action: "auth_rate_limited",
          level: "warn",
          meta: { scope: "auth-login", retryAfterMs: rateLimit.retryAfterMs },
        });
        return NextResponse.json(
          { error: "Trop de tentatives. Réessayez dans quelques minutes." },
          { status: 429 },
        );
      }

      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      const { email: loginEmail, password } = parsed.data;

      try {
        const result = (await getAuth().api.signInEmail({
          body: { email: loginEmail.trim().toLowerCase(), password },
          headers: await headers(),
          returnHeaders: true,
        })) as {
          response?: {
            user?: BetterAuthUser;
            twoFactorRedirect?: boolean;
            twoFactorMethods?: string[];
          };
          headers?: Headers;
        };

        if (result.response?.twoFactorRedirect) {
          await recordAuthEvent({
            action: "auth_login_succeeded",
            request,
            meta: { twoFactorChallenge: true },
          });

          return withAuthCookies(
            NextResponse.json({
              user: null,
              twoFactorRedirect: true,
              twoFactorMethods: result.response.twoFactorMethods ?? ["totp"],
            }),
            result.headers,
          );
        }

        const rawUser = result.response?.user;
        if (!rawUser) {
          await recordAuthEvent({
            action: "auth_login_failed",
            request,
            meta: { reason: "invalid_credentials" },
          });
          return NextResponse.json({ error: "Identifiants invalides." }, { status: 401 });
        }

        const user: AuthUser = {
          id: Number(rawUser.id),
          email: rawUser.email,
          firstName: rawUser.firstName ?? "",
          lastName: rawUser.lastName ?? "",
          role: rawUser.role ?? "user",
          twoFactorEnabled: Boolean(rawUser.twoFactorEnabled),
        };

        await recordAuthEvent({
          action: "auth_login_succeeded",
          actorUserId: user.id,
          request,
          meta: { twoFactorChallenge: Boolean(result.response?.twoFactorRedirect) },
        });

        const response = NextResponse.json({
          user,
          twoFactorRedirect: Boolean(result.response?.twoFactorRedirect),
          twoFactorMethods: result.response?.twoFactorMethods ?? [],
        });

        return withAuthCookies(response, result.headers);
      } catch (error) {
        if (!isExpectedAuthApiError(error)) {
          logServerEvent({
            category: "auth",
            action: "login_error",
            level: "error",
            meta: { error: error instanceof Error ? error.message : "unknown" },
          });
          void captureServerException(error, {
            category: "auth",
            action: "login_error",
            route: "/api/auth/login",
          });
          return NextResponse.json({ error: "Connexion impossible." }, { status: 500 });
        }

        await recordAuthEvent({
          action: "auth_login_failed",
          request,
          meta: { reason: error instanceof Error ? error.name : "unknown" },
        });
        return NextResponse.json({ error: "Identifiants invalides." }, { status: 401 });
      }
    } catch (error) {
      logServerEvent({
        category: "auth",
        action: "login_error",
        level: "error",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "auth",
        action: "login_error",
        route: "/api/auth/login",
      });
      return NextResponse.json({ error: "Connexion impossible." }, { status: 500 });
    }
  });
}
