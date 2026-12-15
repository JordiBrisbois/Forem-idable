import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { getAuth } from "@/lib/server/auth/betterAuth";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { withAuthCookies } from "@/lib/server/auth/http";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { ConflictError, handleApiError, isEmailUniqueViolation } from "@/lib/server/errors";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { rejectCrossOriginRequest } from "@/lib/server/requestOrigin";
import { readValidatedJson, setupRequestSchema } from "@/lib/server/requestSchemas";
import { createFirstAdmin } from "@/lib/server/setup";

export async function POST(request: NextRequest) {
  return withRequestContext(request, async () => {
    try {
      const forbidden = rejectCrossOriginRequest(request);
      if (forbidden) return forbidden;

      const rateLimit = await checkRateLimit({
        scope: "setup",
        limit: 5,
        windowMs: 60 * 60 * 1000,
        identifier: null,
      });
      if (!rateLimit.allowed) {
        return NextResponse.json(
          { error: "Trop de tentatives. Réessayez plus tard." },
          { status: 429 },
        );
      }

      const parsed = await readValidatedJson(request, setupRequestSchema);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      const admin = await createFirstAdmin(parsed.data);

      // The first admin is also logged in, otherwise /setup would leave them on
      // the login page right after configuring the instance.
      const result = (await getAuth().api.signInEmail({
        body: { email: admin.email, password: parsed.data.password },
        headers: await headers(),
        returnHeaders: true,
      })) as { headers?: Headers };

      await recordAuthEvent({
        action: "auth_setup_completed",
        actorUserId: admin.id,
        request,
      });

      return withAuthCookies(NextResponse.json({ user: admin }), result.headers);
    } catch (error) {
      if (error instanceof ConflictError) {
        return NextResponse.json({ error: error.publicMessage }, { status: 409 });
      }

      const message = error instanceof Error ? error.message : "unknown";
      if (isEmailUniqueViolation(error)) {
        return NextResponse.json(
          { error: "Un compte existe déjà avec cette adresse email." },
          { status: 409 },
        );
      }

      logServerEvent({
        category: "admin",
        action: "setup_failed",
        level: "error",
        meta: { error: message },
      });
      void captureServerException(error, {
        category: "admin",
        action: "setup_failed",
        route: "/api/setup",
      });

      return handleApiError(error, { fallbackMessage: "Configuration impossible." });
    }
  });
}
