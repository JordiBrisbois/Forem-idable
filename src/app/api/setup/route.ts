import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { getAuth } from "@/lib/server/auth/betterAuth";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { withAuthCookies } from "@/lib/server/auth/http";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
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
          { status: 429 }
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
      if (error instanceof Error && error.message === "AlreadySetup") {
        return NextResponse.json(
          { error: "Cette instance est déjà configurée." },
          { status: 409 }
        );
      }

      const message = error instanceof Error ? error.message : "unknown";
      if (message.includes("duplicate") || message.includes("unique")) {
        return NextResponse.json(
          { error: "Un compte existe déjà avec cette adresse email." },
          { status: 409 }
        );
      }

      logServerEvent({
        category: "admin",
        action: "setup_failed",
        level: "error",
        meta: { error: message },
      });

      return NextResponse.json({ error: "Configuration impossible." }, { status: 500 });
    }
  });
}
