import { NextRequest, NextResponse } from "next/server";
import { appBaseUrl } from "@/lib/server/mailer";
import { getAuth } from "@/lib/server/auth/betterAuth";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { rejectCrossOriginRequest } from "@/lib/server/requestOrigin";
import { forgotPasswordRequestSchema, readValidatedJson } from "@/lib/server/requestSchemas";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { isPasswordResetEnabled } from "@/lib/server/mail";

const GENERIC_SUCCESS_MESSAGE =
  "Si un compte existe pour cette adresse, un email de réinitialisation a été envoyé.";

export async function POST(request: NextRequest) {
  return withRequestContext(request, async () => {
    try {
      const forbidden = rejectCrossOriginRequest(request);
      if (forbidden) return forbidden;

      if (!isPasswordResetEnabled()) {
        return NextResponse.json({ error: "Fonction désactivée." }, { status: 404 });
      }

      const parsed = await readValidatedJson(request, forgotPasswordRequestSchema);
      const email = parsed.success ? parsed.data.email : "";

      const rateLimit = await checkRateLimit({
        scope: "auth-forgot-password",
        limit: 5,
        windowMs: 30 * 60 * 1000,
        identifier: email || null,
      });
      if (!rateLimit.allowed) {
        logServerEvent({
          category: "security",
          action: "auth_rate_limited",
          level: "warn",
          meta: { scope: "auth-forgot-password", retryAfterMs: rateLimit.retryAfterMs },
        });
        return NextResponse.json(
          { error: "Trop de tentatives. Réessayez dans quelques minutes." },
          { status: 429 },
        );
      }

      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      await recordAuthEvent({
        action: "auth_password_reset_requested",
        request,
        meta: { hasIdentifier: Boolean(email) },
      });

      try {
        await getAuth().api.requestPasswordReset({
          body: { email: email.trim().toLowerCase(), redirectTo: `${appBaseUrl()}/reset-password` },
          headers: request.headers,
        });
      } catch (error) {
        // Unknown address or mail failure: log it, keep the response generic so
        // the endpoint cannot be used to enumerate accounts.
        logServerEvent({
          category: "security",
          action: "auth_password_reset_failed",
          level: "warn",
          meta: { error: error instanceof Error ? error.name : "unknown" },
        });
      }

      return NextResponse.json({ message: GENERIC_SUCCESS_MESSAGE });
    } catch (error) {
      logServerEvent({
        category: "auth",
        action: "forgot_password_error",
        level: "error",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "auth",
        action: "forgot_password_error",
        route: "/api/auth/forgot-password",
      });
      return NextResponse.json({ error: "Envoi impossible." }, { status: 500 });
    }
  });
}
