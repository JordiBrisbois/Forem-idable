import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth/betterAuth";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { isExpectedAuthApiError } from "@/lib/server/auth/errors";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { rejectCrossOriginRequest } from "@/lib/server/requestOrigin";
import { readValidatedJson, resetPasswordRequestSchema } from "@/lib/server/requestSchemas";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { isPasswordResetEnabled } from "@/lib/server/mail";

export async function POST(request: NextRequest) {
  return withRequestContext(request, async () => {
    try {
      const forbidden = rejectCrossOriginRequest(request);
      if (forbidden) return forbidden;

      if (!isPasswordResetEnabled()) {
        return NextResponse.json({ error: "Fonction désactivée." }, { status: 404 });
      }

      const parsed = await readValidatedJson(request, resetPasswordRequestSchema);
      const token = parsed.success ? parsed.data.token : "";

      const rateLimit = await checkRateLimit({
        scope: "auth-reset-password",
        limit: 5,
        windowMs: 30 * 60 * 1000,
        identifier: token || null,
      });
      if (!rateLimit.allowed) {
        logServerEvent({
          category: "security",
          action: "auth_rate_limited",
          level: "warn",
          meta: { scope: "auth-reset-password", retryAfterMs: rateLimit.retryAfterMs },
        });
        return NextResponse.json(
          { error: "Trop de tentatives. Réessayez dans quelques minutes." },
          { status: 429 },
        );
      }

      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      const { password } = parsed.data;

      try {
        await getAuth().api.resetPassword({
          body: { token, newPassword: password },
        });
      } catch (error) {
        if (!isExpectedAuthApiError(error)) {
          logServerEvent({
            category: "auth",
            action: "reset_password_error",
            level: "error",
            meta: { error: error instanceof Error ? error.message : "unknown" },
          });
          void captureServerException(error, {
            category: "auth",
            action: "reset_password_error",
            route: "/api/auth/reset-password",
          });
          return NextResponse.json({ error: "Réinitialisation impossible." }, { status: 500 });
        }
        return NextResponse.json({ error: "Lien invalide ou expiré." }, { status: 400 });
      }

      await recordAuthEvent({
        action: "auth_password_changed",
        request,
        meta: { via: "reset_token" },
      });

      return NextResponse.json({ success: true });
    } catch (error) {
      logServerEvent({
        category: "auth",
        action: "reset_password_error",
        level: "error",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "auth",
        action: "reset_password_error",
        route: "/api/auth/reset-password",
      });
      return NextResponse.json({ error: "Réinitialisation impossible." }, { status: 500 });
    }
  });
}
