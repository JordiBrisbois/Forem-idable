import { NextRequest, NextResponse } from "next/server";
import { runtimeConfig } from "@/config/runtime";
import { buildCalendarSubscriptionIcs } from "@/lib/server/calendarSubscriptions";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { logServerEvent, withRouteContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

export async function GET(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  return withRouteContext(request, "/api/calendar/subscriptions/[token]", () => handleGet(context));
}

async function handleGet(context: { params: Promise<{ token: string }> }) {
  try {
    const rateLimit = await checkRateLimit({
      scope: "calendar-subscriptions",
      limit: 120,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return new NextResponse("Too many requests", { status: 429 });
    }

    const { token } = await context.params;
    if (!token) {
      return new NextResponse("Not found", { status: 404 });
    }

    const feed = await buildCalendarSubscriptionIcs(token);
    if (!feed) {
      return new NextResponse("Not found", { status: 404 });
    }

    return new NextResponse(feed.content, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `inline; filename="${runtimeConfig.app.exportFilenamePrefix}-calendar.ics"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  } catch (error) {
    logServerEvent({
      category: "calendar",
      action: "subscription_feed_failed",
      level: "error",
      meta: { error: error instanceof Error ? error.message : "unknown" },
    });
    void captureServerException(error, {
      category: "calendar",
      action: "subscription_feed_failed",
      route: "/api/calendar/subscriptions/[token]",
    });
    return new NextResponse("Calendar unavailable", { status: 500 });
  }
}
