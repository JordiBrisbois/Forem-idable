import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { searchPlaces } from "@/lib/server/scoutNominatim";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

export async function GET(request: NextRequest) {
  return withRequestContext(request, async () => {
    const user = await getCurrentUser({ touch: false });
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() ?? "";

    if (q.length < 3) {
      return NextResponse.json({ suggestions: [] });
    }

    const rateLimit = await checkRateLimit({
      scope: "scout-autocomplete",
      limit: 30,
      windowMs: 60 * 1000,
      identifier: String(user.id),
    });
    if (!rateLimit.allowed) {
      return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
    }

    try {
      const places = await searchPlaces(q, 6);
      const seen = new Set<string>();
      const suggestions = [];

      for (const place of places) {
        if (seen.has(place.name)) continue;
        seen.add(place.name);
        suggestions.push({
          name: place.name,
          full: place.full,
          lat: place.lat,
          lon: place.lon,
        });
      }

      return NextResponse.json({ suggestions });
    } catch (error) {
      logServerEvent({
        category: "scout",
        action: "autocomplete_failed",
        level: "error",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "scout",
        action: "autocomplete_failed",
        route: "/api/scout/autocomplete",
      });
      return NextResponse.json({ error: "Suggestions indisponibles." }, { status: 503 });
    }
  });
}
