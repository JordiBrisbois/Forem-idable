import { checkRateLimit } from "@/lib/server/rateLimit";
import { getCurrentUser } from "@/lib/server/auth";
import { subscribeMessageEvents } from "@/lib/server/messageEvents";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { MessageStreamEvent } from "@/types/messaging";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function encodeSseMessage(event: MessageStreamEvent) {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function GET(request: Request) {
  return withRequestContext(request, async () => {
    let user;
    try {
      user = await getCurrentUser();
    } catch (error) {
      logServerEvent({
        category: "messaging",
        action: "stream_failed",
        level: "error",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "messaging",
        action: "stream_failed",
        route: "/api/messages/stream",
      });
      return new Response("Service unavailable", { status: 503 });
    }
    if (!user) {
      logServerEvent({
        category: "messaging",
        action: "stream_rejected",
        level: "warn",
        meta: { reason: "unauthenticated" },
      });
      return new Response("Forbidden", { status: 403 });
    }

    // Keyed by user: several people behind one NAT (or the E2E suite) must not
    // exhaust each other's reconnection budget. 60/min leaves room for tab
    // restores and HMR reloads; the client also backs off on a 429.
    const rateLimit = await checkRateLimit({
      scope: "message-stream",
      limit: 60,
      windowMs: 60 * 1000,
      identifier: `user:${user.id}`,
    });
    if (!rateLimit.allowed) {
      return new Response("Too Many Requests", { status: 429 });
    }

    const encoder = new TextEncoder();

    // Shared teardown between the request-abort path and the reader-cancel path,
    // so a closed subscription can never leak a listener or a heartbeat timer.
    let closeStream: (() => void) | null = null;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;

        const send = (event: MessageStreamEvent) => {
          if (closed) {
            return;
          }

          controller.enqueue(encoder.encode(encodeSseMessage(event)));
        };

        const unsubscribe = subscribeMessageEvents(user.id, send);
        const heartbeatId = setInterval(() => {
          if (closed) {
            return;
          }

          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        }, 25000);

        const close = () => {
          if (closed) {
            return;
          }

          closed = true;
          clearInterval(heartbeatId);
          unsubscribe();
          try {
            controller.close();
          } catch {
            // The consumer already cancelled and closed the stream.
          }
        };

        controller.enqueue(
          encoder.encode(
            encodeSseMessage({
              type: "stream.connected",
              connectedAt: new Date().toISOString(),
            }),
          ),
        );

        closeStream = close;
        request.signal.addEventListener("abort", close);
      },
      cancel() {
        // Reader-initiated close: reuse the same teardown as request abort.
        closeStream?.();
      },
    });

    return new Response(stream, {
      headers: {
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "Content-Type": "text/event-stream; charset=utf-8",
        "X-Accel-Buffering": "no",
      },
    });
  });
}
