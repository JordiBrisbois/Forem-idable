import { NextResponse } from "next/server";
import { isSetupRequired } from "@/lib/server/setup";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withRequestContext(request, () => handleGet());
}

async function handleGet() {
  try {
    const needsSetup = await isSetupRequired();
    return NextResponse.json({ needsSetup });
  } catch (error) {
    logServerEvent({
      category: "admin",
      action: "setup_status_failed",
      level: "error",
      meta: { error: error instanceof Error ? error.message : "unknown" },
    });
    void captureServerException(error, {
      category: "admin",
      action: "setup_status_failed",
      route: "/api/setup/status",
    });
    return NextResponse.json({ needsSetup: false });
  }
}
