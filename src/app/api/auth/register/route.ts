import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { runtimeConfig } from "@/config/runtime";
import { createUser } from "@/lib/server/auth";
import { getAuth } from "@/lib/server/auth/betterAuth";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { withAuthCookies } from "@/lib/server/auth/http";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { isEmailUniqueViolation } from "@/lib/server/errors";
import { rejectCrossOriginRequest } from "@/lib/server/requestOrigin";
import { readValidatedJson, registerRequestSchema } from "@/lib/server/requestSchemas";
import { checkRateLimit } from "@/lib/server/rateLimit";

export async function POST(request: NextRequest) {
  return withRequestContext(request, async () => {
    try {
      const forbidden = rejectCrossOriginRequest(request);
      if (forbidden) return forbidden;

      if (!runtimeConfig.features.publicRegistration) {
        return NextResponse.json(
          { error: "Les inscriptions sont fermées. Contactez un administrateur." },
          { status: 403 },
        );
      }

      const parsed = await readValidatedJson(request, registerRequestSchema);
      const email = parsed.success ? parsed.data.email : "";

      const rateLimit = await checkRateLimit({
        scope: "auth-register",
        limit: 3,
        windowMs: 60 * 60 * 1000,
        identifier: email || null,
      });
      if (!rateLimit.allowed) {
        logServerEvent({
          category: "security",
          action: "auth_rate_limited",
          level: "warn",
          meta: { scope: "auth-register", retryAfterMs: rateLimit.retryAfterMs },
        });
        return NextResponse.json(
          { error: "Trop de tentatives. Réessayez dans quelques minutes." },
          { status: 429 },
        );
      }

      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      const { password, firstName, lastName } = parsed.data;

      const user = await createUser({
        email,
        password,
        firstName,
        lastName,
        role: "user",
      });

      await recordAuthEvent({
        action: "auth_login_succeeded",
        actorUserId: user.id,
        request,
        meta: { registered: true },
      });

      try {
        const result = (await getAuth().api.signInEmail({
          body: { email: user.email, password },
          headers: await headers(),
          returnHeaders: true,
        })) as { headers?: Headers };

        return withAuthCookies(NextResponse.json({ user }), result.headers);
      } catch (error) {
        // The account exists; the client can log in manually if the session
        // creation failed.
        void captureServerException(error, {
          category: "auth",
          action: "register_session_failed",
          route: "/api/auth/register",
        });
        return NextResponse.json({ user });
      }
    } catch (error) {
      const isDuplicate = isEmailUniqueViolation(error);

      if (!isDuplicate) {
        void captureServerException(error, {
          category: "auth",
          action: "register_failed",
          route: "/api/auth/register",
        });
      }

      return NextResponse.json(
        {
          error: isDuplicate
            ? "Un compte existe déjà avec cette adresse email."
            : "Inscription impossible. Veuillez réessayer.",
        },
        { status: isDuplicate ? 409 : 500 },
      );
    }
  });
}
