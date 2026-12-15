import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { getScoutJobOwnerId, getScoutJobProgress } from "@/lib/server/scoutJobs";
import { logServerEvent, withRouteContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

const encoder = new TextEncoder();

function sendEvent(controller: ReadableStreamDefaultController, event: unknown) {
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
}

export async function GET(request: NextRequest, context: { params: Promise<{ jobId: string }> }) {
  return withRouteContext(request, "/api/scout/jobs/[jobId]/stream", async () => {
    try {
      const user = await getCurrentUser();
      if (!user) {
        logServerEvent({
          category: "scout",
          action: "stream_rejected",
          level: "warn",
          meta: { reason: "unauthenticated" },
        });
        return new Response("Unauthorized", { status: 401 });
      }

      const { jobId: rawJobId } = await context.params;
      const jobId = Number(rawJobId);
      if (!Number.isInteger(jobId) || jobId <= 0) {
        logServerEvent({
          category: "scout",
          action: "stream_rejected",
          level: "warn",
          meta: { reason: "invalid_job_id" },
        });
        return new Response("Invalid job ID", { status: 400 });
      }

      const ownerId = await getScoutJobOwnerId(jobId);
      if (ownerId === null) {
        logServerEvent({
          category: "scout",
          action: "stream_rejected",
          level: "warn",
          meta: { reason: "job_not_found" },
        });
        return new Response("Job not found", { status: 404 });
      }
      if (ownerId !== user.id) {
        logServerEvent({
          category: "scout",
          action: "stream_rejected",
          level: "warn",
          meta: { reason: "forbidden" },
        });
        return new Response("Forbidden", { status: 403 });
      }

      const stream = new ReadableStream({
        async start(controller) {
          let lastCompletedSteps = -1;
          let lastResultCount = -1;

          try {
            const poll = async () => {
              const job = await getScoutJobProgress(jobId);
              if (!job) {
                sendEvent(controller, { type: "error", message: "Job introuvable." });
                controller.close();
                return false;
              }

              if (job.status === "queued") {
                sendEvent(controller, {
                  type: "progress",
                  step: 0,
                  total: job.total_steps || 1,
                  found: job.result_count ?? 0,
                  message: "En attente dans la file...",
                });
                return true;
              }

              if (job.status === "running") {
                if (
                  job.completed_steps !== lastCompletedSteps ||
                  job.result_count !== lastResultCount
                ) {
                  lastCompletedSteps = job.completed_steps;
                  lastResultCount = job.result_count;
                  sendEvent(controller, {
                    type: "progress",
                    step: job.completed_steps,
                    total: job.total_steps || 1,
                    found: job.result_count ?? 0,
                    message: `Recherche en cours...`,
                  });
                }
                return true;
              }

              if (job.status === "completed") {
                sendEvent(controller, {
                  type: "completed",
                  resultCount: job.result_count ?? 0,
                });
                controller.close();
                return false;
              }

              if (job.status === "failed") {
                sendEvent(controller, {
                  type: "error",
                  message: job.error_message || "Échec de la recherche.",
                });
                controller.close();
                return false;
              }

              return true;
            };

            // Initial poll
            let shouldContinue = await poll();
            if (!shouldContinue) return;

            while (shouldContinue) {
              await sleep(1500);
              if (request.signal.aborted) {
                controller.close();
                return;
              }
              shouldContinue = await poll();
            }
          } catch (error) {
            logServerEvent({
              category: "scout",
              action: "stream_failed",
              level: "error",
              meta: {
                jobId,
                error: error instanceof Error ? error.message : "unknown",
              },
            });
            void captureServerException(error, {
              category: "scout",
              action: "stream_failed",
              route: "/api/scout/jobs/[jobId]/stream",
            });
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    } catch (error) {
      logServerEvent({
        category: "scout",
        action: "stream_failed",
        level: "error",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "scout",
        action: "stream_failed",
        route: "/api/scout/jobs/[jobId]/stream",
      });
      return new Response("Service unavailable", { status: 503 });
    }
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
